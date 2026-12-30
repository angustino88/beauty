import { useRef, useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { Form, Modal, Select } from '@/components/ui/controls';
import type { InstalledPackageRead, SoftwarePackageSummaryRead } from '@/shared/api/generated/api';
import { usePagedOptions, type PagedOption } from '@/shared/hooks/usePagedOptions';
import { InlineAlert, notify } from '@/shared/notifications';
import { formatDate } from '@/shared/utils/formatDate';
import { agentErrorMessage, useGetSoftwarePackageQuery, useQueueAgentCommandMutation } from './agentApi';
import { BookingOverride } from './BookingOverride';
import { RESTART_LIMITS, TTL_OPTIONS, bookingConflict, isRefused, replayKey, type BookingConflict } from './commandModel';
import { isDowngrade, isSameVersion, softwareErrorText, softwareRequest, suggestedVersion, type SoftwareTask, type SoftwareVersion } from './softwareModel';
import styles from './ComputingAgent.module.css';

interface SoftwareValues {
  ttlSeconds: number;
  override?: boolean;
  reason?: string;
}

interface PackageOption extends PagedOption { name: string }

const toPackageOption = (row: SoftwarePackageSummaryRead): PackageOption => ({
  value: row.id,
  label: row.title && row.title.toLowerCase() !== row.name.toLowerCase() ? `${row.title} (${row.name})` : row.name,
  name: row.name,
});

function versionLabel(row: SoftwareVersion, installed: string | undefined): string {
  const notes = [
    row.published_at ? formatDate(row.published_at) : '',
    row.is_prerelease ? 'pre-release' : '',
    isSameVersion(row.version, installed) ? 'installed now' : '',
    row.is_installable ? '' : 'cannot be installed: no checksum or file address',
  ].filter(Boolean);
  return [row.version, ...notes].join(' · ');
}

/**
 * Installs, changes or removes one package through the agent. The package list and versions come from the server;
 * it signs the exact files, and refuses the job during a booking unless the operator gives a reason. Render it only
 * while there is a task: closing forgets everything typed.
 */
export function SoftwareDialog({ agentId, computerLabel, task, installed, onClose }: {
  agentId: number;
  computerLabel: string;
  task: SoftwareTask;
  /** What the computer has now, to name the current version of a package picked from the list. */
  installed: readonly InstalledPackageRead[];
  onClose: () => void;
}) {
  const [form] = Form.useForm<SoftwareValues>();
  const [queueCommand, queueState] = useQueueAgentCommandMutation();
  const [picked, setPicked] = useState<number | null>(null);
  const [chosen, setChosen] = useState<string | undefined>(task.kind === 'change' ? task.version : undefined);
  const [booking, setBooking] = useState<BookingConflict | null>(null);
  const [problem, setProblem] = useState('');
  const replay = useRef<{ body: string; key: string } | null>(null);
  const override = Form.useWatch('override', form);

  const packages = usePagedOptions<SoftwarePackageSummaryRead, PackageOption>({
    path: '/api/software-packages',
    noun: 'packages',
    enabled: task.kind === 'install',
    eager: true,
    toOption: toPackageOption,
  });
  const packageId = task.kind === 'install' ? picked : task.kind === 'change' ? task.packageId : null;
  const detail = useGetSoftwarePackageQuery(packageId === null ? skipToken : { packageId });
  const pack = detail.currentData?.data;
  const versions = pack?.versions ?? [];

  const name = task.kind === 'install' ? pack?.name ?? '' : task.name;
  const current = task.kind === 'install'
    ? installed.find((row) => row.name.toLowerCase() === name.toLowerCase())?.version
    : task.installed;
  const version = chosen ?? suggestedVersion(versions, current);
  const isRemoval = task.kind === 'remove';
  const isReady = isRemoval || Boolean(name && version && versions.some((row) => row.version === version && row.is_installable));

  const submit = async () => {
    let values: SoftwareValues;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const body = softwareRequest({
      action: isRemoval ? 'remove_software' : 'install_software',
      packageName: name,
      version,
      ...values,
    });
    replay.current = replayKey(replay.current, body, () => crypto.randomUUID());
    setProblem('');
    try {
      await queueCommand({ agentId, body, idempotencyKey: replay.current.key }).unwrap();
      notify.success(isRemoval ? `Removal of ${name} queued` : `${name} ${version} queued`, {
        description: `${computerLabel} starts after the agent picks it up.`,
      });
      onClose();
    } catch (error) {
      if (isRefused(error)) replay.current = null;
      const conflict = bookingConflict(error);
      if (conflict) {
        setBooking(conflict);
        return;
      }
      setProblem(softwareErrorText(error) ?? agentErrorMessage(error, 'Unable to queue the job. Please try again.'));
    }
  };

  const action = isRemoval ? 'Remove' : task.kind === 'change' ? 'Change version' : 'Install';
  const title = isRemoval
    ? `Remove ${name} from ${computerLabel}`
    : task.kind === 'change' ? `Change the version of ${name} on ${computerLabel}` : `Install software on ${computerLabel}`;

  return (
    <Modal
      open
      title={title}
      okText={override ? `${action} anyway` : action}
      okButtonProps={{ danger: isRemoval, disabled: !isReady || (Boolean(booking) && !override) }}
      onOk={() => void submit()}
      confirmLoading={queueState.isLoading}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" initialValues={{ ttlSeconds: RESTART_LIMITS.defaultTtl, override: false }}>
        <p className={styles.restartLead}>
          {isRemoval
            ? `The agent uninstalls ${name} ${current ?? ''} without a window. Programs that use it stop working.`
            : 'The agent downloads the package from the software repository, checks it and installs it without a window. An installer can close programs that are open.'}
        </p>
        {task.kind === 'install' && (
          <Form.Item label="Package" htmlFor="software-package" extra={pack?.summary || undefined}>
            <Select<number | null, PackageOption>
              {...packages.selectProps}
              id="software-package"
              aria-label="Package"
              placeholder="Choose, or type a name"
              value={picked}
              options={packages.options}
              onChange={(value) => { setPicked(value); setChosen(undefined); setProblem(''); }}
            />
          </Form.Item>
        )}
        {!isRemoval && packageId !== null && (
          detail.isError ? (
            <InlineAlert
              variant="error"
              title="Unable to load the versions"
              description={agentErrorMessage(detail.error, 'Please try again.')}
              onRetry={() => void detail.refetch()}
            />
          ) : (
            <Form.Item
              label="Version"
              htmlFor="software-version"
              extra={current ? `${current} is installed now.` : undefined}
            >
              <Select<string | undefined>
                id="software-version"
                aria-label="Version"
                loading={detail.isFetching}
                placeholder={detail.isFetching ? 'Loading versions…' : 'No version can be installed'}
                value={version}
                options={versions.map((row) => ({
                  value: row.version,
                  label: versionLabel(row, current),
                  disabled: !row.is_installable || isSameVersion(row.version, current),
                }))}
                onChange={(value) => { setChosen(value); setProblem(''); }}
              />
            </Form.Item>
          )
        )}
        {isDowngrade(versions, current, version) && (
          <InlineAlert
            variant="warning"
            title={`${version} is older than ${current}`}
            description="Files or settings saved with the newer version may not open."
            style={{ marginBottom: 16 }}
          />
        )}
        <Form.Item name="ttlSeconds" label="Give up after" extra="If the agent has not picked it up by then, it never runs.">
          <Select options={TTL_OPTIONS} />
        </Form.Item>
        {booking && (
          <BookingOverride
            booking={booking}
            okText={action}
            askReason={Boolean(override)}
            placeholder="The person at the computer asked for it."
          />
        )}
        {problem && <InlineAlert variant="error" title={problem} />}
      </Form>
    </Modal>
  );
}
