import { useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { useSearchParams } from 'react-router-dom';
import { Button, Input, Segmented, type ColumnsType } from '@/components/ui/controls';
import { PageHeader } from '@/components/layout/PageHeader';
import tableStyles from '@/components/tables/AppTable.module.css';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { Table } from '@/components/tables/Table';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { DeleteOutlined, EditOutlined, PauseOutlined, PlayOutlined, PlusOutlined, PushpinOutlined, ReloadOutlined, SyncOutlined } from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import { InlineAlert, confirmAction, notify } from '@/shared/notifications';
import { countLabel } from '@/shared/utils/countLabel';
import type { SoftwareRuleRead } from '@/shared/api/generated/api';
import { agentApi, agentErrorMessage, useActOnSoftwareRuleMutation, useGetSoftwareCatalogQuery, useGetSoftwareRuleQuery, useGetSoftwareRulesQuery } from './agentApi';
import { catalogProblem, ruleErrorText, ruleGroup, ruleProgress, ruleStateCounts, ruleStatus, sumCounts, type RuleGroup } from './softwareModel';
import { PackageName, RowAction, StateBar, StateOverview } from './SoftwareParts';
import { scrollWidth } from './tableWidth';
import { SoftwareRuleComputers } from './SoftwareRuleComputers';
import { SoftwareRuleDialog } from './SoftwareRuleDialog';
import { COMMAND_POLL_MS, IDLE_POLL_MS } from './useAgentCommands';
import styles from './Software.module.css';

/** The most the server returns at once. A lab has one rule per program, so one page nearly always holds them all. */
const PAGE_SIZE = 100;
const GROUPS: { value: RuleGroup; label: string }[] = [
  { value: 'attention', label: 'Needs attention' },
  { value: 'moving', label: 'In progress' },
  { value: 'current', label: 'Up to date' },
  { value: 'paused', label: 'Paused' },
];

/** Software that Lab Mango keeps up to date by itself: one rule per package, and how far the computers are. */
export default function SoftwareRulesPage() {
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const [group, setGroup] = useState<'all' | RuleGroup>('all');
  const [editing, setEditing] = useState<{ ruleId: string | null } | null>(null);
  /** `?rule=<id>` opens a rule, so other pages can link to it. */
  const [params, setParams] = useSearchParams();
  const viewingId = params.get('rule');
  const setViewing = (rule: SoftwareRuleRead | null) => setParams(rule ? { rule: rule.id } : {}, { replace: true });

  const args = { page, pageSize: PAGE_SIZE };
  const cached = agentApi.endpoints.getSoftwareRules.useQueryState(args);
  const isUpdating = cached.data?.data.some((rule) => rule.computer_counts.updating > 0);
  const { data, error, isFetching, refetch } = useGetSoftwareRulesQuery(args, {
    pollingInterval: isUpdating ? COMMAND_POLL_MS * 3 : IDLE_POLL_MS,
    refetchOnMountOrArgChange: true,
  });
  const catalogQuery = useGetSoftwareCatalogQuery();
  const catalog = catalogQuery.data ? catalogProblem(catalogQuery.data.data) : null;
  const { pause, resume, end, busyId } = useRuleActions();

  const rules = data?.data ?? [];
  const linked = useGetSoftwareRuleQuery(viewingId ? { ruleId: viewingId } : skipToken).currentData?.data;
  const viewing = viewingId ? rules.find((rule) => rule.id === viewingId) ?? linked : undefined;
  const total = data?.meta.pagination.count ?? 0;
  const query = text.trim().toLowerCase();
  const rows = rules.filter((rule) => (group === 'all' || ruleGroup(rule) === group) && `${rule.title ?? ''} ${rule.package_name}`.toLowerCase().includes(query));
  const counts = sumCounts(rules);
  const progress = ruleProgress(counts);
  const clear = () => { setText(''); setGroup('all'); };
  const add = () => setEditing({ ruleId: null });

  const columns = stackOnPhone([
    {
      title: 'Software',
      mobileLabel: '',
      key: 'software',
      render: (_: unknown, rule: SoftwareRuleRead) => <PackageName name={rule.package_name} title={rule.title} onOpen={() => setViewing(rule)} />,
    },
    {
      title: 'Version',
      key: 'version',
      width: 180,
      render: (_: unknown, rule: SoftwareRuleRead) => (
        <span className={styles.policy}>
          <span className={styles.version}>{rule.version || rule.target_version || 'Unknown'}</span>
          <span className={styles.meta}>
            {rule.version ? <><PushpinOutlined aria-hidden="true" /> Stays on this version</> : <><SyncOutlined aria-hidden="true" /> Always the newest</>}
          </span>
        </span>
      ),
    },
    {
      title: 'Computers',
      key: 'computers',
      width: 230,
      render: (_: unknown, rule: SoftwareRuleRead) => {
        const progress = ruleProgress(rule.computer_counts);
        return (
          <div className={styles.ruleProgress}>
            <span className={styles.version}>{progress.text}</span>
            {progress.total > 0 && <StateBar states={ruleStateCounts(rule.computer_counts)} label={rule.title || rule.package_name} />}
            <span className={styles.meta}>{rule.scope.value === 'selected' ? 'Chosen computers' : 'Every computer that has it'}</span>
          </div>
        );
      },
    },
    {
      title: 'Status',
      key: 'status',
      width: 230,
      render: (_: unknown, rule: SoftwareRuleRead) => {
        const shown = ruleStatus(rule);
        return (
          <div className={styles.stateCell}>
            <StatusBadge tone={shown.tone} label={shown.label} title={shown.hint || shown.label} fit />
            {ruleGroup(rule) === 'attention' && shown.hint && <span className={styles.problem}>{shown.hint}</span>}
          </div>
        );
      },
    },
    {
      title: <span className="tw:sr-only">Actions</span>,
      mobileLabel: '',
      key: 'actions',
      width: 124,
      align: 'right' as const,
      render: (_: unknown, rule: SoftwareRuleRead) => {
        const name = rule.title || rule.package_name;
        const isBusy = busyId === rule.id;
        return (
          <div className={styles.rowActions}>
            <RowAction label={`Edit ${name}`} hint="Edit" icon={<EditOutlined />} disabled={isBusy} onClick={() => setEditing({ ruleId: rule.id })} />
            {rule.is_paused
              ? <RowAction label={`Resume ${name}`} hint="Resume updates" icon={<PlayOutlined />} disabled={isBusy} onClick={() => void resume(rule)} />
              : <RowAction label={`Pause ${name}`} hint="Pause updates" icon={<PauseOutlined />} disabled={isBusy} onClick={() => void pause(rule)} />}
            <RowAction label={`Stop updating ${name}`} hint="Stop updating" icon={<DeleteOutlined />} danger disabled={isBusy} onClick={() => end(rule)} />
          </div>
        );
      },
    },
  ] as ColumnsType<SoftwareRuleRead>);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Automatic updates"
        description="Software that Lab Mango keeps up to date on the lab computers. Never during a booking."
        controls={(
          <>
            <Button icon={<ReloadOutlined />} loading={isFetching && Boolean(data)} onClick={() => void refetch()}>Refresh</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={add}>Add software</Button>
          </>
        )}
      />
      {catalog && (
        <InlineAlert variant={catalogQuery.data?.data.is_configured ? 'warning' : 'info'} title={catalog.title} description={catalog.description} />
      )}
      {rules.length > 0 && total <= rules.length && (
        <section className={cn(styles.card, styles.summaryCard)} aria-label="Overview">
          <StateOverview
            states={ruleStateCounts(counts)}
            percent={progress.total ? progress.percent : null}
            lead={progress.total ? `${counts.current} of ${countLabel(progress.total, 'installation')} up to date` : 'No computers yet'}
            label="Installations"
          />
        </section>
      )}
      {Boolean(error) && !isFetching && rules.length > 0 && <StaleDataAlert what="the automatic updates" onRetry={() => void refetch()} />}
      <section className={cn(styles.card, styles.packages)} aria-label="Managed software">
        {rules.length > 0 && (
          <div className={styles.toolbar}>
            <h2 className={styles.cardTitle}>Managed software <span className={styles.count}>{total}</span></h2>
            <Segmented<'all' | RuleGroup>
              aria-label="Show"
              className={styles.filter}
              value={group}
              options={[
                { value: 'all', label: 'All' },
                ...GROUPS.map((option) => ({ ...option, label: groupLabel(option.label, rules.filter((rule) => ruleGroup(rule) === option.value).length) })),
              ]}
              onChange={setGroup}
            />
            <Input.Search allowClear aria-label="Search software" placeholder="Search software" className={styles.search} value={text} onChange={(event) => setText(event.target.value)} />
          </div>
        )}
        <Table<SoftwareRuleRead>
          rowKey="id"
          aria-label="Automatic updates"
          className={cn(styles.table, tableStyles.stackOnPhone, rules.length > 0 && styles.clickable)}
          dataSource={rows}
          columns={columns}
          scroll={scrollWidth(columns)}
          onRow={(rule) => ({ onClick: () => setViewing(rule) })}
          pagination={{ current: page, pageSize: PAGE_SIZE, total, onChange: setPage, showSizeChanger: false, hideOnSinglePage: true }}
          locale={{
            emptyText: isFetching && !data ? <TableSkeleton rows={5} columns={5} label="Loading automatic updates" /> : error && rules.length === 0 ? (
              <LoadError what="the automatic updates" error={error} onRetry={() => void refetch()} />
            ) : rules.length > 0 ? (
              <TableEmpty title="No matching software" description="Try another name, or clear the filters." action={<Button onClick={clear}>Clear filters</Button>} />
            ) : (
              <TableEmpty
                title="Nothing is updated automatically yet"
                description="Add a program, and Lab Mango keeps it at the newest or at one version. Computers that are off or in use get it later."
                action={<Button onClick={add}>Add software</Button>}
              />
            ),
          }}
        />
      </section>
      {viewing && !editing && (
        <SoftwareRuleComputers
          key={viewing.id}
          rule={viewing}
          isBusy={busyId === viewing.id}
          onEdit={() => { setViewing(null); setEditing({ ruleId: viewing.id }); }}
          onPause={pause}
          onResume={resume}
          onClose={() => setViewing(null)}
        />
      )}
      {editing && <SoftwareRuleDialog ruleId={editing.ruleId} onClose={() => setEditing(null)} />}
    </div>
  );
}

const groupLabel = (label: string, count: number) => (count ? `${label} ${count}` : label);

function useRuleActions() {
  const [act, state] = useActOnSoftwareRuleMutation();
  const run = async (rule: SoftwareRuleRead, action: 'pause' | 'resume' | 'end', done: string) => {
    try {
      await act({ ruleId: rule.id, action }).unwrap();
      notify.success(done);
    } catch (error) {
      notify.error('Unable to change the rule', { description: ruleErrorText(error) ?? agentErrorMessage(error, 'Please try again.') });
    }
  };
  return {
    busyId: state.isLoading ? state.originalArgs?.ruleId ?? null : null,
    pause: (rule: SoftwareRuleRead) => run(rule, 'pause', 'Updates paused'),
    resume: (rule: SoftwareRuleRead) => run(rule, 'resume', 'Updates resumed'),
    end: (rule: SoftwareRuleRead) => confirmAction({
      title: `Stop updating ${rule.title || rule.package_name}?`,
      description: 'The computers keep the version they have. You can add it again later.',
      confirmText: 'Stop updating',
      cancelText: 'Keep it',
      variant: 'danger',
      onConfirm: () => run(rule, 'end', 'It is no longer updated automatically'),
    }),
  };
}
