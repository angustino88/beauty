import { useRef, useState, type ReactNode } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button, Checkbox, Modal, Radio, Select } from '@/components/ui/controls';
import { ContentLoader } from '@/shared/components/ContentLoader';
import { LoadError } from '@/shared/components/LoadError';
import { DesktopOutlined, InfoCircleOutlined } from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { InlineAlert, notify } from '@/shared/notifications';
import { countLabel } from '@/shared/utils/countLabel';
import { formatDate } from '@/shared/utils/formatDate';
import { newIdempotencyKey } from '@/features/keys/idempotency';
import type { SoftwareRuleDetailRead } from '@/shared/api/generated/api';
import {
  agentErrorMessage,
  useCreateSoftwareRuleMutation,
  useGetSoftwareComputersQuery,
  useGetSoftwarePackageQuery,
  useGetSoftwarePackagesQuery,
  useGetSoftwareRuleQuery,
} from './agentApi';
import { isRefused, replayKey } from './commandModel';
import { listNames } from './deploymentModel';
import { ComputerPicker } from './ComputerPicker';
import { OptionText, PackageName } from './SoftwareParts';
import { RULE_LIMITS, ruleErrorText, ruleErrors, ruleRequest, type RuleDraft } from './softwareModel';
import styles from './Software.module.css';

const NEW_RULE: RuleDraft = { package: null, isFixed: false, version: '', isSelected: false, agentIds: [], hasTest: false, testIds: [] };

/** Adds a rule, or changes the one with `ruleId`: that ends the old one and starts the new one in one step. */
export function SoftwareRuleDialog({ ruleId, choice, onClose }: {
  ruleId: string | null;
  /** The package of a new rule, when it is chosen already. */
  choice?: RuleDraft['package'];
  onClose: () => void;
}) {
  // Read once, fresh: what somebody else changed in the meantime must not replace what is being typed.
  const { currentData, error, isFetching, refetch } = useGetSoftwareRuleQuery(ruleId ? { ruleId } : skipToken, { refetchOnMountOrArgChange: true });
  const [rule, setRule] = useState<SoftwareRuleDetailRead | null>(null);
  if (ruleId && !rule && currentData && !isFetching) setRule(currentData.data);

  if (!ruleId || rule) {
    return <RuleForm key={rule?.id ?? 'new'} rule={rule} choice={choice} onClose={onClose} />;
  }
  return (
    <Modal open title="Change automatic updates" width={680} footer={null} onCancel={onClose} destroyOnHidden>
      {error && !isFetching
        ? <LoadError what="this rule" error={error} onRetry={() => void refetch()} />
        : <ContentLoader label="Loading the rule" />}
    </Modal>
  );
}

function RuleForm({ rule, choice, onClose }: { rule: SoftwareRuleDetailRead | null; choice?: RuleDraft['package']; onClose: () => void }) {
  const [draft, setDraft] = useState<RuleDraft>(() => (rule ? {
    package: { name: rule.package_name, title: rule.title || rule.package_name, packageId: null },
    isFixed: Boolean(rule.version),
    version: rule.version ?? '',
    isSelected: rule.scope.value === 'selected',
    agentIds: rule.agent_ids,
    hasTest: rule.test_agent_ids.length > 0,
    testIds: rule.test_agent_ids,
  } : { ...NEW_RULE, package: choice ?? null }));
  const [isChecked, setIsChecked] = useState(false);
  const [picking, setPicking] = useState<'agentIds' | 'testIds' | null>(null);
  const [problem, setProblem] = useState('');
  const [save, state] = useCreateSoftwareRuleMutation();
  const replay = useRef<{ body: string; key: string } | null>(null);
  const errors = isChecked ? ruleErrors(draft) : {};

  const lost = rule?.without_agent ?? [];
  const update = (values: Partial<RuleDraft>) => { setProblem(''); setDraft((current) => ({ ...current, ...values })); };
  const submit = async () => {
    setIsChecked(true);
    if (Object.keys(ruleErrors(draft)).length > 0) return;
    const body = ruleRequest(draft, rule?.id ?? null);
    replay.current = replayKey(replay.current, body, newIdempotencyKey);
    setProblem('');
    try {
      await save({ body, idempotencyKey: replay.current.key }).unwrap();
      notify.success(rule ? 'Changes saved' : `${draft.package?.title} is updated automatically now`);
      onClose();
    } catch (failure) {
      if (isRefused(failure)) replay.current = null;
      setProblem(ruleErrorText(failure) ?? agentErrorMessage(failure, 'Unable to save. Please try again.'));
    }
  };

  return (
    <>
      <Modal
        open
        title={rule ? `Change updates of ${draft.package?.title}` : 'Update software automatically'}
        width={680}
        okText={rule ? 'Save changes' : 'Start updating'}
        confirmLoading={state.isLoading}
        onOk={() => void submit()}
        onCancel={onClose}
        destroyOnHidden
      >
        <div className={styles.ruleForm}>
          <Section title="Software" error={errors.package}>
            {rule ? (
              <div className={styles.ruleSubject}>
                <PackageName name={rule.package_name} title={rule.title} detail={rule.target_version ? `Now ${rule.target_version}` : undefined} />
              </div>
            ) : (
              <PackageSelect draft={draft} hasError={Boolean(errors.package)} onChange={(chosen) => update({ package: chosen, version: '' })} />
            )}
          </Section>
          <Section title="Version" error={errors.version}>
            <Radio.Group className={styles.options} value={draft.isFixed} onChange={(event) => update({ isFixed: event.target.value === true })}>
              <Radio value={false} className={styles.option}><OptionText title="Always the newest" detail="New versions are installed by themselves." /></Radio>
              <Radio value={true} className={styles.option}><OptionText title="Stay on one version" detail="Computers with a newer version go back to this one." /></Radio>
            </Radio.Group>
            {draft.isFixed && <VersionSelect draft={draft} hasError={Boolean(errors.version)} onChange={(version) => update({ version })} />}
          </Section>
          <Section title="Computers" error={errors.agentIds}>
            <Radio.Group className={styles.options} value={draft.isSelected} onChange={(event) => update({ isSelected: event.target.value === true })}>
              <Radio value={false} className={styles.option}><OptionText title="Every computer that has it" detail="Also those that get it later." /></Radio>
              <Radio value={true} className={styles.option}><OptionText title="Only the computers I choose" detail="They get it even when they do not have it yet." /></Radio>
            </Radio.Group>
            {lost.length > 0 && (
              <InlineAlert
                variant="info"
                title={`${listNames(lost.map((row) => row.equipment.name))} ${lost.length === 1 ? 'has' : 'have'} no agent any more`}
                description={rule?.problem?.value === 'not_saved_here'
                  ? 'Lab Mango cannot confirm that they belong to this rule. Saving takes them out.'
                  : 'They stay in this rule and get the software when their agent is back.'}
              />
            )}
            {draft.isSelected && <Chosen ids={draft.agentIds} what="computers" onChoose={() => setPicking('agentIds')} />}
          </Section>
          {!draft.isFixed && (
            <Section title="Test first" error={errors.testIds}>
              <div className={cn(styles.option, styles.optionWide, draft.hasTest && styles.optionOn)}>
                <Checkbox checked={draft.hasTest} onChange={(event) => update({ hasTest: event.target.checked })}>
                  <OptionText title="Try them on test computers first" detail="The other computers follow when it has worked there for a day." />
                </Checkbox>
              </div>
              {draft.hasTest && <Chosen ids={draft.testIds} what="test computers" onChoose={() => setPicking('testIds')} />}
            </Section>
          )}
          <p className={styles.hintBar}><InfoCircleOutlined aria-hidden="true" /><span>Computers that are off get it when they are back. Computers in use get it after the booking.</span></p>
          {problem && <InlineAlert variant="error" title={problem} />}
        </div>
      </Modal>
      {picking && (
        <ComputerPicker
          title={picking === 'testIds' ? 'Choose test computers' : 'Choose computers'}
          limit={RULE_LIMITS.computers}
          allowNotReady
          chosen={draft[picking]}
          onClose={() => setPicking(null)}
          onChoose={(ids) => { update({ [picking]: ids }); setPicking(null); }}
        />
      )}
    </>
  );
}

function Section({ title, error, children }: { title: string; error?: string; children: ReactNode }) {
  return (
    <fieldset className={styles.formSection}>
      <legend>{title}</legend>
      {children}
      {error && <span role="alert" className={styles.error}>{error}</span>}
    </fieldset>
  );
}

/** Searches the repository while typing. */
function PackageSelect({ draft, hasError, onChange }: { draft: RuleDraft; hasError: boolean; onChange: (chosen: RuleDraft['package']) => void }) {
  const [text, setText] = useState('');
  const search = useDebouncedValue(text.trim(), 300);
  const { data, isFetching, isError } = useGetSoftwarePackagesQuery({ search, page: 1, pageSize: 20 });
  const packages = data?.data ?? [];
  return (
    <Select<string>
      showSearch
      filterOption={false}
      onSearch={setText}
      loading={isFetching}
      aria-label="Software"
      aria-invalid={hasError}
      status={hasError ? 'error' : undefined}
      placeholder="Search by name"
      notFoundContent={isError ? 'Unable to load the packages' : isFetching ? 'Searching…' : 'No package matches'}
      value={draft.package?.name}
      labelRender={() => draft.package?.title}
      options={packages.map((row) => ({ value: row.name, label: `${row.title || row.name} · ${row.latest_version}` }))}
      onChange={(name) => {
        const chosen = packages.find((row) => row.name === name);
        if (chosen) onChange({ name: chosen.name, title: chosen.title || chosen.name, packageId: chosen.id });
      }}
    />
  );
}

/** The versions of the chosen package. A rule only knows the package by name, so its id is looked up first. */
function VersionSelect({ draft, hasError, onChange }: { draft: RuleDraft; hasError: boolean; onChange: (version: string) => void }) {
  const chosen = draft.package;
  const needsId = chosen !== null && chosen.packageId === null;
  const lookup = useGetSoftwarePackagesQuery(needsId ? { search: chosen.name, page: 1, pageSize: 100 } : skipToken);
  const packageId = chosen?.packageId ?? lookup.currentData?.data.find((row) => row.name.toLowerCase() === chosen?.name.toLowerCase())?.id ?? null;
  const detail = useGetSoftwarePackageQuery(packageId !== null ? { packageId } : skipToken);
  const versions = detail.currentData?.data.versions ?? [];
  const isLoading = lookup.isFetching || detail.isFetching;
  return (
    <Select<string>
      aria-label="Version"
      aria-invalid={hasError}
      status={hasError ? 'error' : undefined}
      disabled={!chosen}
      loading={isLoading}
      placeholder={chosen ? 'Choose a version' : 'Choose the software first'}
      notFoundContent={isLoading ? 'Loading…' : 'Unable to load the versions'}
      value={draft.version || undefined}
      options={versions.map((row) => ({
        value: row.version,
        label: [row.version, row.published_at ? formatDate(row.published_at) : '', row.is_prerelease ? 'pre-release' : '', row.is_installable ? '' : 'cannot be installed'].filter(Boolean).join(' · '),
        disabled: !row.is_installable,
      }))}
      onChange={onChange}
    />
  );
}

/** "PC-ADAS-01, PC-ADAS-02 and 4 more" with a button to choose again. */
function Chosen({ ids, what, onChoose }: { ids: readonly number[]; what: string; onChoose: () => void }) {
  const first = ids.slice(0, 3);
  const { currentData } = useGetSoftwareComputersQuery(first.length ? { agentIds: first, pageSize: 3 } : skipToken);
  const names = currentData?.data.map((row) => row.equipment.name) ?? [];
  const more = ids.length - names.length;
  return (
    <div className={styles.chosen}>
      <DesktopOutlined aria-hidden="true" />
      {ids.length === 0 ? <span className={styles.muted}>None chosen yet</span> : (
        <span>{names.length === 0 ? countLabel(ids.length, 'computer') : `${names.join(', ')}${more > 0 ? ` and ${more} more` : ''}`}</span>
      )}
      <Button size="small" aria-label={`Choose ${what}`} onClick={onChoose}>{ids.length ? 'Change' : `Choose ${what}`}</Button>
    </div>
  );
}
