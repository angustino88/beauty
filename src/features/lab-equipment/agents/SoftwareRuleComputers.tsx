import { useState } from 'react';
import { Button, Drawer, Tag, type ColumnsType } from '@/components/ui/controls';
import tableStyles from '@/components/tables/AppTable.module.css';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { Table } from '@/components/tables/Table';
import { DetailSection, PropertyList } from '@/shared/components/detail/DetailPrimitives';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { ArrowRightOutlined, DesktopOutlined, EditOutlined, PauseOutlined, PlayOutlined, SettingOutlined } from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import { InlineAlert } from '@/shared/notifications';
import { countLabel } from '@/shared/utils/countLabel';
import { formatDateTime } from '@/shared/utils/formatDate';
import { userLabel } from '@/shared/utils/userRef';
import type { SoftwareRuleComputerRead, SoftwareRuleRead } from '@/shared/api/generated/api';
import { useGetSoftwareRuleComputersQuery, useGetSoftwareRuleQuery } from './agentApi';
import { StateOverview } from './SoftwareParts';
import { isSameVersion, ruleComputerStatus, ruleProblemText, ruleProgress, ruleStateCounts, type RuleComputerState } from './softwareModel';
import { COMMAND_POLL_MS, IDLE_POLL_MS } from './useAgentCommands';
import styles from './Software.module.css';

const PAGE_SIZE = 20;

/** One rule in full: how far it is, what it does, and why a computer does not have the wanted version yet. */
export function SoftwareRuleComputers({ rule, isBusy, onEdit, onPause, onResume, onClose }: {
  rule: SoftwareRuleRead;
  isBusy: boolean;
  onEdit: () => void;
  onPause: (rule: SoftwareRuleRead) => unknown;
  onResume: (rule: SoftwareRuleRead) => unknown;
  onClose: () => void;
}) {
  const [state, setState] = useState<RuleComputerState | null>(null);
  const [page, setPage] = useState(1);
  const { data, currentData, error, isFetching, refetch } = useGetSoftwareRuleComputersQuery(
    { ruleId: rule.id, state: state ?? undefined, page, pageSize: PAGE_SIZE },
    { pollingInterval: rule.computer_counts.updating > 0 ? COMMAND_POLL_MS * 3 : IDLE_POLL_MS, refetchOnMountOrArgChange: true },
  );
  const detail = useGetSoftwareRuleQuery({ ruleId: rule.id }, { refetchOnMountOrArgChange: true }).currentData?.data;
  const tests = detail?.test_agent_ids.length ?? 0;
  const by = userLabel(rule.updated_by);
  const progress = ruleProgress(rule.computer_counts);

  const columns = stackOnPhone([
    {
      title: 'Computer',
      mobileLabel: '',
      key: 'computer',
      render: (_: unknown, row: SoftwareRuleComputerRead) => (
        <span className={styles.name}>{row.equipment.name}{row.is_test && <Tag className={styles.testTag}>Test</Tag>}</span>
      ),
    },
    {
      title: 'Version',
      key: 'version',
      width: 170,
      render: (_: unknown, row: SoftwareRuleComputerRead) => {
        const isBehind = rule.target_version && row.state.value !== 'current' && !isSameVersion(row.installed_version ?? undefined, rule.target_version);
        return (
          <span className={styles.versionStep}>
            {row.installed_version ? <span>{row.installed_version}</span> : <span className={styles.muted}>Not installed</span>}
            {isBehind && <><ArrowRightOutlined aria-label="to" /><strong>{rule.target_version}</strong></>}
          </span>
        );
      },
    },
    {
      title: 'Status',
      key: 'status',
      width: 260,
      render: (_: unknown, row: SoftwareRuleComputerRead) => {
        const shown = ruleComputerStatus(row);
        return (
          <div className={styles.stateCell}>
            <StatusBadge tone={shown.tone} label={shown.label} title={shown.text || shown.label} fit />
            {shown.text && <span className={styles.problem}>{shown.text}</span>}
          </div>
        );
      },
    },
  ] as ColumnsType<SoftwareRuleComputerRead>);

  return (
    <Drawer
      open
      width={760}
      title={rule.title || rule.package_name}
      extra={(
        <div className={styles.rowActions}>
          {rule.is_paused
            ? <Button icon={<PlayOutlined />} disabled={isBusy} onClick={() => void onResume(rule)}>Resume</Button>
            : <Button icon={<PauseOutlined />} disabled={isBusy} onClick={() => void onPause(rule)}>Pause</Button>}
          <Button icon={<EditOutlined />} disabled={isBusy} onClick={onEdit}>Edit</Button>
        </div>
      )}
      onClose={onClose}
    >
      <div className={styles.details}>
        {rule.is_paused && <InlineAlert variant="info" title={by ? `Paused by ${by}` : 'Paused'} description="Nothing is updated until you resume it." />}
        {rule.problem && !rule.is_paused && <InlineAlert variant="warning" title="Nothing is updated at the moment" description={ruleProblemText(rule.problem)} />}
        <StateOverview
          states={ruleStateCounts(rule.computer_counts)}
          percent={progress.total ? progress.percent : null}
          lead={progress.total ? `${rule.computer_counts.current} of ${countLabel(progress.total, 'computer')} up to date` : 'No computers yet'}
          label="Computers"
          selected={state}
          onSelect={(value) => { setState(value); setPage(1); }}
        />
        <DetailSection title="Settings" icon={<SettingOutlined />}>
          <PropertyList items={[
            ['Version', rule.version ? `Stays on ${rule.version}` : `Always the newest${rule.target_version ? `, now ${rule.target_version}` : ''}`],
            ['Computers', rule.scope.value === 'selected' ? 'Chosen computers' : 'Every computer that has it'],
            detail && !rule.version && ['New versions', tests ? `First on ${countLabel(tests, 'test computer')}, a day later on the others` : 'On all computers at once'],
            ['Last changed', [formatDateTime(rule.updated_at), by && `by ${by}`].filter(Boolean).join(' ')],
          ]} />
        </DetailSection>
        <DetailSection
          title="Computers"
          icon={<DesktopOutlined />}
          action={state && <Button type="link" size="small" className={styles.inlineLink} onClick={() => { setState(null); setPage(1); }}>Show all</Button>}
        >
          {Boolean(error) && currentData && <StaleDataAlert what="the computers" onRetry={() => void refetch()} />}
          <Table<SoftwareRuleComputerRead>
            rowKey="agent_id"
            aria-label="Computers"
            className={cn(tableStyles.table, tableStyles.stackOnPhone)}
            loading={isFetching && !currentData && Boolean(data)}
            dataSource={(currentData ?? data)?.data ?? []}
            columns={columns}
            pagination={{ current: page, pageSize: PAGE_SIZE, total: data?.meta.pagination.count ?? 0, onChange: setPage, showSizeChanger: false, hideOnSinglePage: true }}
            locale={{
              emptyText: isFetching && !data ? <TableSkeleton rows={5} columns={3} label="Loading computers" /> : error ? (
                <LoadError what="the computers" error={error} onRetry={() => void refetch()} />
              ) : (
                <TableEmpty
                  title={state ? 'No computers in this state' : 'No computer has this software'}
                  description={state ? 'Choose Show all to see every computer.' : 'A computer that gets it later is added by itself.'}
                />
              ),
            }}
          />
        </DetailSection>
      </div>
    </Drawer>
  );
}
