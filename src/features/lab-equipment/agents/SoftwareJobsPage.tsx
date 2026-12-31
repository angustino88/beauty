import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Segmented, Tag, type ColumnsType } from '@/components/ui/controls';
import { PageHeader } from '@/components/layout/PageHeader';
import tableStyles from '@/components/tables/AppTable.module.css';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { Table } from '@/components/tables/Table';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { DownloadOutlined, ReloadOutlined } from '@/shared/icons';
import { confirmAction, notify } from '@/shared/notifications';
import { formatDateTime } from '@/shared/utils/formatDate';
import { userLabel } from '@/shared/utils/userRef';
import type { SoftwareJobRead } from '@/shared/api/generated/api';
import { agentApi, agentErrorMessage, useCancelSoftwareJobMutation, useGetSoftwareJobsQuery } from './agentApi';
import { CommandResultDialog, CommandSummary, HistoryMeta } from './AgentCommands';
import { ComputingAgentDialog, type AgentComputer } from './ComputingAgentDialog';
import { isWaitingForComputers, jobCommand, jobStatus, jobWaitText, type SoftwareJobState } from './softwareModel';
import { COMMAND_POLL_MS, IDLE_POLL_MS } from './useAgentCommands';
import styles from './ComputingAgent.module.css';

const PAGE_SIZE = 20;

/**
 * Every software job, over all computers. `?agent=<id>&computer=<name>` narrows it to one computer and `?batch=<id>`
 * to one request.
 */
export default function SoftwareJobsPage() {
  const [params, setParams] = useSearchParams();
  const agentId = Number(params.get('agent')) || undefined;
  const batchId = params.get('batch') || undefined;
  const [state, setState] = useState<'all' | SoftwareJobState>('all');
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<SoftwareJobRead | null>(null);
  const [computer, setComputer] = useState<AgentComputer | null>(null);

  const args = { state: state === 'all' ? undefined : state, agentId, batchId, page, pageSize: PAGE_SIZE };
  // Polls only while a job on this page has not ended; read from the cache first, without a subscription.
  const cached = agentApi.endpoints.getSoftwareJobs.useQueryState(args);
  const isMoving = cached.data?.data.some((job) => job.state.value === 'waiting' || job.state.value === 'running');
  const { data, currentData, error, isFetching, refetch } = useGetSoftwareJobsQuery(args, {
    pollingInterval: !isMoving ? 0 : isWaitingForComputers(cached.data?.data ?? []) ? IDLE_POLL_MS : COMMAND_POLL_MS,
    refetchOnMountOrArgChange: true,
  });
  const cancel = useCancelJob(() => void refetch());

  const jobs = data?.data ?? [];
  const isFiltered = state !== 'all' || agentId !== undefined || batchId !== undefined;
  const clearParams = () => { setParams({}, { replace: true }); setPage(1); };

  const columns = stackOnPhone([
    {
      title: 'Status',
      key: 'status',
      width: 150,
      render: (_: unknown, job: SoftwareJobRead) => {
        const shown = jobStatus(job);
        return <StatusBadge tone={shown.tone} label={shown.label} title={shown.hint || shown.label} fit />;
      },
    },
    {
      title: 'Job',
      key: 'job',
      render: (_: unknown, job: SoftwareJobRead) => (
        <div className={styles.historyCommand}>
          <JobSummary job={job} />
        </div>
      ),
    },
    {
      title: 'Computer',
      key: 'computer',
      width: 220,
      render: (_: unknown, job: SoftwareJobRead) => (
        <Button type="link" size="small" className={styles.inlineAction} onClick={() => setComputer(job.equipment)}>{job.equipment.name}</Button>
      ),
    },
    {
      title: 'Requested',
      key: 'requested',
      width: 170,
      render: (_: unknown, job: SoftwareJobRead) => formatDateTime(job.created_at),
    },
    {
      title: 'Finished',
      key: 'finished',
      width: 170,
      render: (_: unknown, job: SoftwareJobRead) => formatDateTime(job.command ? job.command.completed_at : job.completed_at),
    },
    {
      title: <span className="tw:sr-only">Actions</span>,
      mobileLabel: '',
      key: 'actions',
      width: 90,
      align: 'right' as const,
      render: (_: unknown, job: SoftwareJobRead) =>
        job.can_cancel ? (
          <Button type="link" size="small" danger className={styles.inlineAction} aria-label={`Cancel job on ${job.equipment.name}`} onClick={() => cancel(job)}>Cancel</Button>
        ) : job.has_result ? (
          <Button type="link" size="small" className={styles.inlineAction} aria-label={`View result on ${job.equipment.name}`} onClick={() => setViewing(job)}>View</Button>
        ) : null,
    },
  ] as ColumnsType<SoftwareJobRead>);

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      <PageHeader
        title="Software jobs"
        description="Software that Lab Mango installed on or removed from the lab computers."
        controls={(
          <>
            <Button icon={<ReloadOutlined />} loading={isFetching && Boolean(currentData)} onClick={() => void refetch()}>Refresh</Button>
            <Link to="/software"><Button type="primary" icon={<DownloadOutlined />}>Install software</Button></Link>
          </>
        )}
      />
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-3">
        <Segmented<'all' | SoftwareJobState>
          value={state}
          options={[
            { value: 'all', label: 'All' },
            { value: 'waiting', label: 'Waiting' },
            { value: 'running', label: 'Running' },
            { value: 'succeeded', label: 'Succeeded' },
            { value: 'not_completed', label: 'Not completed' },
          ]}
          onChange={(value) => { setState(value); setPage(1); }}
        />
        {batchId !== undefined && <Tag closable onClose={clearParams}>One request</Tag>}
        {agentId !== undefined && <Tag closable onClose={clearParams}>{params.get('computer') || `Agent ${agentId}`}</Tag>}
      </div>
      {Boolean(error) && !isFetching && jobs.length > 0 && <StaleDataAlert what="the software jobs" onRetry={() => void refetch()} />}
      <Table<SoftwareJobRead>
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
              action={<Button onClick={() => { setState('all'); clearParams(); }}>Clear filters</Button>}
            />
          ) : (
            <TableEmpty
              title="No software jobs yet"
              description="Choose computers and packages on the Software page."
              action={<Link to="/software"><Button>Open Software</Button></Link>}
            />
          ),
        }}
      />
      <CommandResultDialog
        agentId={viewing?.agent_id ?? 0}
        command={viewing && jobCommand(viewing)}
        computerLabel={viewing?.equipment.name ?? ''}
        onClose={() => setViewing(null)}
      />
      <ComputingAgentDialog key={computer?.id} computer={computer} initialTab="software" onClose={() => setComputer(null)} />
    </div>
  );
}

/** What the job does and how it went. A job without a command has not started, so it only has its own reason. */
function JobSummary({ job }: { job: SoftwareJobRead }) {
  const command = jobCommand(job);
  const by = userLabel(job.created_by);
  if (command) return <><CommandSummary command={command} /><HistoryMeta command={command} /></>;
  const cancelledBy = userLabel(job.cancelled_by);
  return (
    <>
      <span className={styles.summary}>
        <span className={styles.summaryLabel}>{job.action.value === 'install_software' ? 'Install' : 'Remove'}</span>
        <span className={styles.mono}>{[job.package_name, job.version].filter(Boolean).join(' ')}</span>
      </span>
      <span className={styles.historyMeta}>
        {[by && `by ${by}`, cancelledBy && `cancelled by ${cancelledBy}`, job.result_detail || jobWaitText(job)].filter(Boolean).join(' · ')}
      </span>
    </>
  );
}

/** Asks, then cancels a job its computer has not begun. `onFailed` reloads the list: it was out of date. */
function useCancelJob(onFailed: () => void) {
  const [cancelJob] = useCancelSoftwareJobMutation();
  return (job: SoftwareJobRead) => confirmAction({
    title: `Cancel ${job.package_name} on ${job.equipment.name}?`,
    description: 'The computer has not begun, so nothing changes there. Its other jobs go on.',
    confirmText: 'Cancel job',
    cancelText: 'Keep it',
    variant: 'danger',
    onConfirm: async () => {
      try {
        await cancelJob({ jobId: job.id }).unwrap();
        notify.success('Job cancelled');
      } catch (error) {
        notify.error('Unable to cancel the job', { description: agentErrorMessage(error, 'Please try again.') });
        onFailed();
      }
    },
  });
}
