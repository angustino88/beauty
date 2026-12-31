import { useRef, useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button, Input, Radio, Select } from '@/components/ui/controls';
import type { SoftwareComputerRead } from '@/shared/api/generated/api';
import { CloseOutlined, DeleteOutlined, DownloadOutlined, ShoppingCartOutlined } from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import { InlineAlert, confirmAction } from '@/shared/notifications';
import { countLabel } from '@/shared/utils/countLabel';
import { formatDate } from '@/shared/utils/formatDate';
import { newIdempotencyKey } from '@/features/keys/idempotency';
import { agentErrorMessage, useCreateSoftwareBatchMutation, useGetSoftwarePackageQuery } from './agentApi';
import { RESTART_LIMITS, isRefused, replayKey } from './commandModel';
import { BATCH_LIMITS, batchRequest, choiceHint, isDowngrade, softwareErrorText, type PackageOnComputer, type SoftwareChoice } from './softwareModel';
import styles from './Software.module.css';

const REMOVE = '__remove__';

/** The chosen changes, on which computers, and the one button that starts them all. */
export function SoftwareCart({ choices, found, computers, onChange, onChooseComputers, onStarted }: {
  choices: SoftwareChoice[];
  /** By lowercase package name: which computers had it when it was chosen. */
  found: Record<string, PackageOnComputer[]>;
  /** The computers that can take software now. */
  computers: readonly SoftwareComputerRead[];
  onChange: (choices: SoftwareChoice[]) => void;
  onChooseComputers: () => void;
  onStarted: (batchId: string) => void;
}) {
  const [createBatch, state] = useCreateSoftwareBatchMutation();
  const [override, setOverride] = useState(false);
  const [reason, setReason] = useState('');
  const [isReasonMissing, setIsReasonMissing] = useState(false);
  const [problem, setProblem] = useState('');
  const replay = useRef<{ body: string; key: string } | null>(null);

  const agentIds = computers.map((row) => row.agent_id);
  const jobs = choices.length * computers.length;
  const offline = computers.filter((row) => row.health.value !== 'online');
  const removals = choices.filter((row) => row.action === 'remove_software');

  const apply = async () => {
    const body = batchRequest({ agentIds, choices, override, reason });
    replay.current = replayKey(replay.current, body, newIdempotencyKey);
    setProblem('');
    try {
      const { data } = await createBatch({ body, idempotencyKey: replay.current.key }).unwrap();
      onStarted(data.id);
    } catch (error) {
      if (isRefused(error)) replay.current = null;
      setProblem(softwareErrorText(error) ?? agentErrorMessage(error, 'Unable to start. Please try again.'));
    }
  };
  const submit = () => {
    if (override && !reason.trim()) {
      setIsReasonMissing(true);
      return;
    }
    if (removals.length === 0) {
      void apply();
      return;
    }
    confirmAction({
      title: `Remove ${removals.length === 1 ? removals[0].title : countLabel(removals.length, 'package')} from ${countLabel(computers.length, 'computer')}?`,
      description: 'Programs that need it stop working.',
      confirmText: 'Remove and apply',
      cancelText: 'Go back',
      variant: 'danger',
      onConfirm: apply,
    });
  };

  if (choices.length === 0) {
    return (
      <section className={cn(styles.card, styles.cart)} aria-label="Changes">
        <h2 className={styles.cartTitle}>Changes</h2>
        <div className={styles.cartEmpty}>
          <span className={styles.emptyIcon} aria-hidden="true"><ShoppingCartOutlined /></span>
          <span>Tick the packages you want to install or update.</span>
          <span className={styles.muted}>They are listed here first. Nothing starts until you press Apply.</span>
        </div>
      </section>
    );
  }

  return (
    <section className={cn(styles.card, styles.cart)} aria-label="Changes">
      <div className={styles.cartHead}>
        <h2 className={styles.cartTitle}>Changes <span className={styles.count}>{choices.length}</span></h2>
        <Button type="link" size="small" onClick={() => { onChange([]); setProblem(''); }}>Clear</Button>
      </div>
      <ul className={styles.cartList} aria-label="Chosen packages">
        {choices.map((choice) => (
          <CartItem
            key={choice.name}
            choice={choice}
            found={(found[choice.name.toLowerCase()] ?? []).filter((row) => agentIds.includes(row.agent_id))}
            computers={computers.length}
            onChange={(next) => { setProblem(''); onChange(choices.flatMap((row) => (row.name !== choice.name ? [row] : next ? [next] : []))); }}
          />
        ))}
      </ul>

      <fieldset className={styles.inUse}>
        <legend>If someone is using a computer</legend>
        <Radio.Group value={override} onChange={(event) => { setOverride(event.target.value === true); setIsReasonMissing(false); }}>
          <Radio value={false}>Skip that computer</Radio>
          <Radio value={true}>Install anyway</Radio>
        </Radio.Group>
        {override && (
          <>
            <Input.TextArea
              rows={2}
              aria-label="Reason"
              aria-invalid={isReasonMissing}
              maxLength={RESTART_LIMITS.reason}
              placeholder="Why it cannot wait"
              value={reason}
              onChange={(event) => { setReason(event.target.value); setIsReasonMissing(false); }}
            />
            {isReasonMissing && <span role="alert" className={styles.error}>Say why this cannot wait.</span>}
          </>
        )}
      </fieldset>

      {offline.length > 0 && (
        <p className={styles.note}>
          {offline.length === 1 ? `${offline[0].equipment.name} is not online.` : `${countLabel(offline.length, 'computer')} are not online.`}
          {' '}Without an answer within 30 minutes, nothing is changed there.
        </p>
      )}
      {jobs > BATCH_LIMITS.jobs && <InlineAlert variant="warning" title={`${jobs} jobs are too many at once`} description={`Choose fewer computers or packages, at most ${BATCH_LIMITS.jobs} jobs.`} />}
      {problem && <InlineAlert variant="error" title={problem} />}

      {computers.length === 0 ? (
        <Button type="primary" block onClick={onChooseComputers}>Choose computers</Button>
      ) : (
        <Button type="primary" block loading={state.isLoading} disabled={jobs > BATCH_LIMITS.jobs} onClick={submit}>
          Apply to {computers.length === 1 ? computers[0].equipment.name : countLabel(computers.length, 'computer')}
        </Button>
      )}
    </section>
  );
}

/** One package with what happens to it: a version to install, or its removal. Versions load when the list is opened. */
function CartItem({ choice, found, computers, onChange }: {
  choice: SoftwareChoice;
  found: readonly PackageOnComputer[];
  computers: number;
  onChange: (choice: SoftwareChoice | null) => void;
}) {
  const [isOpened, setIsOpened] = useState(false);
  const detail = useGetSoftwarePackageQuery(isOpened && choice.packageId !== null ? { packageId: choice.packageId } : skipToken);
  const versions = detail.currentData?.data.versions;
  const isRemoval = choice.action === 'remove_software';
  const isOlder = !isRemoval && versions !== undefined && found.some((row) => isDowngrade(versions, row.version, choice.version));
  const hint = choiceHint(choice, found, computers);

  const options = [
    ...(versions ?? (choice.version ? [{ version: choice.version, published_at: null, is_prerelease: false, is_installable: true }] : [])).map((row) => ({
      value: row.version,
      label: [`Install ${row.version}`, row.published_at ? formatDate(row.published_at) : '', row.is_prerelease ? 'pre-release' : '', row.is_installable ? '' : 'cannot be installed']
        .filter(Boolean).join(' · '),
      disabled: !row.is_installable,
    })),
    ...(found.length > 0 || isRemoval ? [{ value: REMOVE, label: 'Remove', disabled: false }] : []),
  ];

  return (
    <li className={styles.cartItem}>
      <span className={cn(styles.cartIcon, isRemoval && styles.cartIconRemove)} aria-hidden="true">
        {isRemoval ? <DeleteOutlined /> : <DownloadOutlined />}
      </span>
      <div className={styles.cartItemText}>
        <span className={styles.name}>{choice.title}</span>
        {choice.packageId === null ? (
          <span className={styles.meta}>Remove</span>
        ) : (
          <Select<string>
            size="small"
            aria-label={`What to do with ${choice.title}`}
            className={styles.versionSelect}
            popupMatchSelectWidth={false}
            loading={detail.isFetching}
            labelRender={() => (isRemoval ? 'Remove' : `Install ${choice.version}`)}
            value={isRemoval ? REMOVE : choice.version}
            options={options}
            onOpenChange={(open) => { if (open) setIsOpened(true); }}
            onChange={(value) => onChange(value === REMOVE ? { ...choice, action: 'remove_software' } : { ...choice, action: 'install_software', version: value })}
          />
        )}
        {detail.isError && <span className={styles.error}>{agentErrorMessage(detail.error, 'Unable to load the versions.')}</span>}
        {isOlder && <span className={styles.warning}>Older than what is installed. Files saved with the newer version may not open.</span>}
        {hint && <span className={styles.meta}>{hint}</span>}
      </div>
      <button type="button" className={styles.chipRemove} aria-label={`Take ${choice.title} out`} onClick={() => onChange(null)}><CloseOutlined /></button>
    </li>
  );
}
