import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, Segmented, Tag, type ColumnsType } from '@/components/ui/controls';
import { PageHeader } from '@/components/layout/PageHeader';
import tableStyles from '@/components/tables/AppTable.module.css';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { Table } from '@/components/tables/Table';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { ReloadOutlined } from '@/shared/icons';
import { formatDateTime } from '@/shared/utils/formatDate';
import { agentApi, useGetAllAgentCommandsQuery } from './agentApi';
import { CommandResultDialog, CommandSummary, HistoryMeta } from './AgentCommands';
import { commandStatus, hasViewableResult, isCancellable, isOpenCommand, type AgentCommandOverview } from './commandModel';
import { ComputingAgentDialog, type AgentComputer } from './ComputingAgentDialog';
import { JOB_STATUSES, SOFTWARE_ACTION_FILTER, type JobState } from './softwareModel';
import { COMMAND_POLL_MS, useCancelCommand } from './useAgentCommands';
import styles from './ComputingAgent.module.css';

const PAGE_SIZE = 20;

/** Every software installation and removal, over all computers. `?agent=<id>&computer=<name>` narrows it to one. */
export default function SoftwareJobsPage() {
  const [params, setParams] = useSearchParams();
  const agentId = Number(params.get('agent')) || undefined;
  const [state, setState] = useState<JobState>('all');
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<AgentCommandOverview | null>(null);
  const [computer, setComputer] = useState<AgentComputer | null>(null);

  const args = { action: SOFTWARE_ACTION_FILTER, status: JOB_STATUSES[state], agentId, page, pageSize: PAGE_SIZE };
  // Polls only while a job on this page is running; read from the cache first, without a subscription.
  const cached = agentApi.endpoints.getAllAgentCommands.useQueryState(args);
  const { data, currentData, error, isFetching, refetch } = useGetAllAgentCommandsQuery(args, {
    pollingInterval: cached.data?.data.some(isOpenCommand) ? COMMAND_POLL_MS : 0,
    refetchOnMountOrArgChange: true,
  });
  const { cancel } = useCancelCommand(() => void refetch());

  const jobs = data?.data ?? [];
  const isFiltered = state !== 'all' || agentId !== undefined;
  const clearComputer = () => { setParams({}, { replace: true }); setPage(1); };

  const columns = stackOnPhone([
    {
      title: 'Status',
      key: 'status',
      width: 150,
      render: (_: unknown, job: AgentCommandOverview) => {
        const shown = commandStatus(job);
        return <StatusBadge tone={shown.tone} label={shown.label} title={shown.hint || shown.label} fit />;
      },
    },
    {
      title: 'Job',
      key: 'job',
      render: (_: unknown, job: AgentCommandOverview) => (
        <div className={styles.historyCommand}>
          <CommandSummary command={job} />
          <HistoryMeta command={job} />
        </div>
      ),
    },
    {
      title: 'Computer',
      key: 'computer',
      width: 220,
      render: (_: unknown, job: AgentCommandOverview) => (
        <Button type="link" size="small" className={styles.inlineAction} onClick={() => setComputer(job.equipment)}>{job.equipment.name}</Button>
      ),
    },
    {
      title: 'Requested',
      key: 'requested',
      width: 170,
      render: (_: unknown, job: AgentCommandOverview) => formatDateTime(job.created_at),
    },
    {
      title: 'Finished',
      key: 'finished',
      width: 170,
      render: (_: unknown, job: AgentCommandOverview) => formatDateTime(job.completed_at),
    },
    {
      title: <span className="tw:sr-only">Actions</span>,
      mobileLabel: '',
      key: 'actions',
      width: 90,
      align: 'right' as const,
      render: (_: unknown, job: AgentCommandOverview) =>
        isCancellable(job) ? (
          <Button type="link" size="small" danger className={styles.inlineAction} aria-label={`Cancel job on ${job.equipment.name}`} onClick={() => cancel(job.agent_id, job)}>Cancel</Button>
        ) : hasViewableResult(job) ? (
          <Button type="link" size="small" className={styles.inlineAction} aria-label={`View result on ${job.equipment.name}`} onClick={() => setViewing(job)}>View</Button>
        ) : null,
    },
  ] as ColumnsType<AgentCommandOverview>);

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      <PageHeader
        title="Software jobs"
        description="Software that Lab Mango installed on or removed from the lab computers. Open a computer to start a new job."
        controls={<Button icon={<ReloadOutlined />} loading={isFetching && Boolean(currentData)} onClick={() => void refetch()}>Refresh</Button>}
      />
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-3">
        <Segmented<JobState>
          value={state}
          options={[
            { value: 'all', label: 'All' },
            { value: 'running', label: 'Running' },
            { value: 'succeeded', label: 'Succeeded' },
            { value: 'failed', label: 'Not completed' },
          ]}
          onChange={(value) => { setState(value); setPage(1); }}
        />
        {agentId !== undefined && <Tag closable onClose={clearComputer}>{params.get('computer') || `Agent ${agentId}`}</Tag>}
      </div>
      {Boolean(error) && !isFetching && jobs.length > 0 && <StaleDataAlert what="the software jobs" onRetry={() => void refetch()} />}
      <Table<AgentCommandOverview>
        rowKey="id"
        aria-label="Software jobs"
        className={`${tableStyles.table} ${tableStyles.stackOnPhone}`}
        loading={isFetching && !currentData && jobs.length > 0}
        dataSource={jobs}
        columns={columns}
        pagination={{ current: page, pageSize: PAGE_SIZE, total: data?.meta.pagination.count ?? 0, onChange: setPage, showSizeChanger: false }}
        locale={{
          emptyText: isFetching && !data ? <TableSkeleton rows={6} columns={5} label="Loading software jobs" /> : error ? (
            <LoadError what="the software jobs" error={error} onRetry={() => void refetch()} />
          ) : isFiltered ? (
            <TableEmpty
              title="No matching jobs"
              description="Clear the filters to see every software job."
              action={<Button onClick={() => { setState('all'); clearComputer(); }}>Clear filters</Button>}
            />
          ) : (
            <TableEmpty
              title="No software jobs yet"
              description="Open Computing, choose the agent of a computer, then its Software tab."
            />
          ),
        }}
      />
      <CommandResultDialog
        agentId={viewing?.agent_id ?? 0}
        command={viewing}
        computerLabel={viewing?.equipment.name ?? ''}
        onClose={() => setViewing(null)}
      />
      <ComputingAgentDialog key={computer?.id} computer={computer} initialTab="software" onClose={() => setComputer(null)} />
    </div>
  );
}
