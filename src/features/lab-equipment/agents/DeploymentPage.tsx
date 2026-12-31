import { useEffect, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAppDispatch } from '@/app/store';
import { Button, Input, Tabs, Tooltip, type ColumnsType } from '@/components/ui/controls';
import { PageHeader } from '@/components/layout/PageHeader';
import tableStyles from '@/components/tables/AppTable.module.css';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { Table } from '@/components/tables/Table';
import type { BatchChangeRead, BatchComputerJobRead, BatchComputerRead, SoftwareBatchRead } from '@/shared/api/generated/api';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import {
  ArrowLeftOutlined, CheckCircleFilled, ClockCircleOutlined, CloseCircleFilled, DesktopOutlined, FileTextOutlined, LoadingOutlined, MinusCircleOutlined,
  PackageOutlined, ReloadOutlined, RocketOutlined, StopOutlined,
} from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import { countLabel } from '@/shared/utils/countLabel';
import { formatDateTime } from '@/shared/utils/formatDate';
import { userLabel } from '@/shared/utils/userRef';
import { agentApi, useGetAgentCommandQuery, useGetSoftwareBatchComputersQuery, useGetSoftwareBatchQuery } from './agentApi';
import { CommandResultDialog } from './AgentCommands';
import {
  DEPLOYMENT_STATES, byState, changeCounts, changeLabel, deploymentComputerStatus, deploymentName, deploymentProgress, deploymentStatus, findJob, isOver, jobMark, outputTail,
  type DeploymentState, type JobMark,
} from './deploymentModel';
import { jobCommand, softwareResult } from './softwareModel';
import { PackageName, Share, StateOverview } from './SoftwareParts';
import { scrollWidth } from './tableWidth';
import { COMMAND_POLL_MS, IDLE_POLL_MS } from './useAgentCommands';
import { shortTime, useDeploymentActions } from './useDeployments';
import styles from './Software.module.css';

/** More than an operator can choose at once, so one page nearly always holds all computers. */
const PAGE_SIZE = 100;
/** With more programs than this the names no longer fit above their symbols, so the symbols share one column. */
const MAX_COLUMNS = 5;

const MARK_ICON: Record<JobMark, ReactNode> = {
  succeeded: <CheckCircleFilled />, running: <LoadingOutlined />, waiting: <ClockCircleOutlined />, failed: <CloseCircleFilled />, cancelled: <MinusCircleOutlined />,
};

type Viewing = { row: BatchComputerRead; job: BatchComputerJobRead };

/** One deployment: how far it is, and what happened to each program on each computer. */
export default function DeploymentPage() {
  const { batchId = '' } = useParams();
  const dispatch = useAppDispatch();
  const { retry, retryJob, cancel, isBusy } = useDeploymentActions();
  const [state, setState] = useState<DeploymentState | null>(null);
  const [tab, setTab] = useState('computers');
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<Viewing | null>(null);

  const cached = agentApi.endpoints.getSoftwareBatch.useQueryState({ batchId }).data?.data;
  const pollingInterval = !cached || isOver(cached) ? 0 : cached.state.value === 'running' ? COMMAND_POLL_MS : IDLE_POLL_MS;
  const options = { pollingInterval, refetchOnMountOrArgChange: true };
  const batchQuery = useGetSoftwareBatchQuery({ batchId }, options);
  const computersQuery = useGetSoftwareBatchComputersQuery({ batchId, page, pageSize: PAGE_SIZE }, options);
  const batch = batchQuery.currentData?.data;

  // What a computer has changes with every one that is done; the last one also ends the polling, so its row is read once more.
  const done = batch ? batch.computer_counts.succeeded + batch.computer_counts.failed : 0;
  const isEnded = batch ? isOver(batch) : false;
  useEffect(() => {
    if (done > 0) dispatch(agentApi.util.invalidateTags([{ type: 'SoftwarePackage', id: 'LIST' }, 'AgentSoftware', ...(isEnded ? ['SoftwareJob' as const] : [])]));
  }, [dispatch, done, isEnded]);

  if (!batch) {
    return (
      <div className={styles.page}>
        <BackLink />
        <PageHeader title="Deployment" />
        <section className={cn(styles.card, styles.loading)}>
          {batchQuery.error && !batchQuery.isFetching
            ? <LoadError what="this deployment" error={batchQuery.error} onRetry={() => void batchQuery.refetch()} />
            : <TableSkeleton rows={6} columns={5} label="Loading the deployment" />}
        </section>
      </div>
    );
  }

  const { title, more } = deploymentName(batch);
  const status = deploymentStatus(batch);
  const progress = deploymentProgress(batch);
  const computers = computersQuery.currentData?.data ?? [];
  const query = text.trim().toLowerCase();
  const rows = byState(computers).filter((row) => (!state || row.state.value === state) && row.equipment.name.toLowerCase().includes(query));
  const states = DEPLOYMENT_STATES
    .filter(({ value }) => value !== 'cancelled' || batch.computer_counts.cancelled > 0)
    .map((row) => ({ ...row, count: batch.computer_counts[row.value] }));

  return (
    <div className={styles.page}>
      <BackLink />
      <PageHeader
        title={<span className={styles.titleLine}>{[title, more].filter(Boolean).join(' ')}<StatusBadge tone={status.tone} label={status.label} title={status.hint || status.label} fit /></span>}
        description={startedText(batch)}
        wrapControls
        controls={(
          <>
            <Button icon={<ReloadOutlined />} disabled={!batch.can_retry || isBusy} onClick={() => void retry(batchId)}>Retry failed</Button>
            {!isEnded && <Button danger icon={<StopOutlined />} disabled={isBusy} onClick={() => cancel(batchId)}>Cancel the rest</Button>}
          </>
        )}
      />
      {(batchQuery.isError || computersQuery.isError) && computers.length > 0 && (
        <StaleDataAlert what="the deployment" onRetry={() => { void batchQuery.refetch(); void computersQuery.refetch(); }} />
      )}
      <section className={cn(styles.card, styles.summaryCard)} aria-label="Progress">
        <StateOverview
          states={states}
          percent={progress.percent}
          lead={`${progress.done} of ${countLabel(progress.total, 'computer')} done`}
          label="Computers"
          selected={state}
          onSelect={(value) => { setState(value); setTab('computers'); }}
        />
      </section>
      <section className={cn(styles.card, styles.packages)} aria-label="Details">
        <Tabs
          className={styles.tabs}
          activeKey={tab}
          onChange={setTab}
          tabBarExtraContent={tab === 'computers' && computers.length > 5 && (
            <Input.Search allowClear aria-label="Search computers" placeholder="Search computers" className={styles.tabSearch} value={text} onChange={(event) => setText(event.target.value)} />
          )}
          items={[
            {
              key: 'computers',
              label: <span className="lm-tab-label"><DesktopOutlined />Computers ({batch.computer_count})</span>,
              children: (
                <ComputerTable
                  batch={batch}
                  rows={rows}
                  isBusy={isBusy}
                  onView={setViewing}
                  onRetry={(row, job) => void retryJob(row.agent_id, {
                    name: job.package_name, title: job.package_name, packageId: null, action: job.action.value as 'install_software' | 'remove_software', version: job.version,
                  })}
                  pagination={{
                    current: page, pageSize: PAGE_SIZE, total: computersQuery.data?.meta.pagination.count ?? 0, onChange: setPage, showSizeChanger: false, hideOnSinglePage: true,
                  }}
                  empty={computersQuery.isFetching && computers.length === 0 ? <TableSkeleton rows={6} columns={5} label="Loading computers" /> : computersQuery.error ? (
                    <LoadError what="the computers" error={computersQuery.error} onRetry={() => void computersQuery.refetch()} />
                  ) : (
                    <TableEmpty
                      title="No matching computers"
                      description="Try another name, or clear the filters."
                      action={<Button onClick={() => { setState(null); setText(''); }}>Clear filters</Button>}
                    />
                  )}
                />
              ),
            },
            {
              key: 'packages',
              label: <span className="lm-tab-label"><PackageOutlined />Packages ({batch.changes.length})</span>,
              children: <ChangeTable changes={batch.changes} computers={computers} />,
            },
          ]}
        />
      </section>
      <CommandResultDialog
        agentId={viewing?.row.agent_id ?? 0}
        command={viewing && jobCommand(viewing.job)}
        computerLabel={viewing?.row.equipment.name ?? ''}
        onClose={() => setViewing(null)}
      />
    </div>
  );
}

export function BackLink() {
  return <Link to="/software/deployments" className={styles.back}><ArrowLeftOutlined aria-hidden="true" />Deployments</Link>;
}

function startedText(batch: SoftwareBatchRead): string {
  const by = userLabel(batch.created_by);
  const who = batch.rule_id ? 'Started by automatic updates' : by ? `Started by ${by}` : 'Started';
  const rule = batch.is_booking_override ? `Also on computers in use${batch.reason ? `: ${batch.reason}` : ''}` : 'If a computer is in use, it waits';
  return `${who}, ${formatDateTime(batch.created_at)}. ${rule.replace(/\.$/, '')}.`;
}

function ComputerTable({ batch, rows, isBusy, onView, onRetry, pagination, empty }: {
  batch: SoftwareBatchRead;
  rows: BatchComputerRead[];
  isBusy: boolean;
  onView: (viewing: Viewing) => void;
  onRetry: (row: BatchComputerRead, job: BatchComputerJobRead) => void;
  pagination: { current: number; pageSize: number; total: number; onChange: (page: number) => void; showSizeChanger: boolean; hideOnSinglePage: boolean };
  empty: ReactNode;
}) {
  /** Rows that failed are open until somebody closes them. */
  const [closed, setClosed] = useState<React.Key[]>([]);
  const { changes } = batch;
  const failedJobs = (row: BatchComputerRead) => row.jobs.filter((job) => jobMark(job).mark === 'failed');
  const mark = (row: BatchComputerRead, change: BatchChangeRead) => {
    const job = findJob(change, row);
    return job ? <Mark key={job.id} job={job} label={`${changeLabel(change)} on ${row.equipment.name}`} onView={() => onView({ row, job })} /> : null;
  };

  const columns = stackOnPhone([
    {
      title: 'Computer',
      mobileLabel: '',
      key: 'computer',
      render: (_: unknown, row: BatchComputerRead) => {
        const { text } = deploymentComputerStatus(row, shortTime);
        return (
          <span className={styles.twoLines}>
            <span className={styles.name}>{row.equipment.name}</span>
            {text && <span className={styles.problem}>{text}</span>}
          </span>
        );
      },
    },
    ...(changes.length <= MAX_COLUMNS ? changes.map((change, index) => ({
      title: change.title || change.package_name,
      key: `change-${index}`,
      width: 132,
      render: (_: unknown, row: BatchComputerRead) => mark(row, change),
    })) : [{
      title: 'Software',
      key: 'changes',
      width: 340,
      render: (_: unknown, row: BatchComputerRead) => <span className={styles.marks}>{changes.map((change) => mark(row, change))}</span>,
    }]),
    {
      title: 'Status',
      key: 'status',
      width: 140,
      render: (_: unknown, row: BatchComputerRead) => {
        const shown = deploymentComputerStatus(row, shortTime);
        return <StatusBadge tone={shown.tone} label={shown.label} title={shown.text || shown.label} fit />;
      },
    },
    {
      title: 'Finished',
      key: 'finished',
      width: 130,
      render: (_: unknown, row: BatchComputerRead) => <span className={styles.muted}>{row.completed_at ? shortTime(row.completed_at) : '–'}</span>,
    },
  ] as ColumnsType<BatchComputerRead>);

  return (
    <Table<BatchComputerRead>
      rowKey="agent_id"
      aria-label="Computers"
      className={cn(styles.table, tableStyles.stackOnPhone)}
      dataSource={rows}
      columns={columns}
      scroll={scrollWidth(columns)}
      expandable={rows.every((row) => failedJobs(row).length === 0) ? undefined : {
        rowExpandable: (row) => failedJobs(row).length > 0,
        expandedRowKeys: rows.filter((row) => failedJobs(row).length > 0 && !closed.includes(row.agent_id)).map((row) => row.agent_id),
        onExpand: (isOpen, row) => setClosed((keys) => (isOpen ? keys.filter((key) => key !== row.agent_id) : [...keys, row.agent_id])),
        expandedRowRender: (row) => (
          <div className={styles.failures}>
            {failedJobs(row).map((job) => (
              <Failure
                key={job.id}
                job={job}
                agentId={row.agent_id}
                name={changeLabel(changes.find((change) => findJob(change, { jobs: [job] })) ?? { ...job, title: '' })}
                computer={row.equipment.name}
                isOnly={row.jobs.length === 1}
                isBusy={isBusy}
                onView={() => onView({ row, job })}
                onRetry={() => onRetry(row, job)}
              />
            ))}
          </div>
        ),
      }}
      pagination={pagination}
      locale={{ emptyText: empty }}
    />
  );
}

/** One program on one computer. A click opens what the installer wrote, when there is something. */
function Mark({ job, label, onView }: { job: BatchComputerJobRead; label: string; onView: () => void }) {
  const { mark, label: status, text } = jobMark(job);
  const hint = `${label}: ${status}${text ? `. ${text}` : ''}`;
  return (
    <Tooltip title={hint}>
      {job.has_result
        ? <button type="button" className={cn(styles.mark, styles[mark])} aria-label={hint} onClick={onView}>{MARK_ICON[mark]}</button>
        : <span role="img" className={cn(styles.mark, styles[mark])} aria-label={hint}>{MARK_ICON[mark]}</span>}
    </Tooltip>
  );
}

/** Why one program did not work, with the end of what the installer wrote. */
function Failure({ job, agentId, name, computer, isOnly, isBusy, onView, onRetry }: {
  job: BatchComputerJobRead;
  agentId: number;
  name: string;
  computer: string;
  /** The computer has no other package in this deployment. */
  isOnly: boolean;
  isBusy: boolean;
  onView: () => void;
  onRetry: () => void;
}) {
  const command = job.has_result ? job.command : null;
  const { currentData } = useGetAgentCommandQuery({ agentId, commandId: command?.id ?? '' }, { skip: !command });
  const output = outputTail(softwareResult(currentData?.data.result)?.output ?? '');
  const { label, text } = jobMark(job);
  const ended = job.command?.completed_at ?? job.completed_at;
  return (
    <div className={styles.failure}>
      <span className={cn(styles.sign, styles.failed)} aria-hidden="true"><CloseCircleFilled /></span>
      <div className={styles.failureText}>
        <span className={styles.name}>{name}: {text || label}</span>
        <span className={styles.meta}>{[ended && formatDateTime(ended), !isOnly && 'The other packages on this computer go on'].filter(Boolean).map((part) => `${part}.`).join(' ')}</span>
        {output && <pre aria-label="End of the installer output">{output}</pre>}
      </div>
      <div className={styles.failureActions}>
        <Button size="small" icon={<ReloadOutlined />} disabled={isBusy} aria-label={`Try ${name} on ${computer} again`} onClick={onRetry}>Try again</Button>
        {command && <Button size="small" icon={<FileTextOutlined />} aria-label={`Full output of ${name} on ${computer}`} onClick={onView}>Full output</Button>}
      </div>
    </div>
  );
}

function ChangeTable({ changes, computers }: { changes: BatchChangeRead[]; computers: BatchComputerRead[] }) {
  const columns = stackOnPhone([
    {
      title: 'Software',
      mobileLabel: '',
      key: 'software',
      render: (_: unknown, change: BatchChangeRead) => <PackageName name={change.package_name} title={change.title} />,
    },
    {
      title: 'Change',
      key: 'change',
      width: 200,
      render: (_: unknown, change: BatchChangeRead) => (change.action.value === 'remove_software' ? 'Remove' : `Install ${change.version}`),
    },
    {
      title: 'Computers',
      key: 'computers',
      width: 260,
      render: (_: unknown, change: BatchChangeRead) => {
        const counts = changeCounts(change, computers);
        const states = DEPLOYMENT_STATES.map((row) => ({ ...row, count: counts[row.value] }));
        return <Share text={`${counts.succeeded} of ${states.reduce((sum, row) => sum + row.count, 0)} done${counts.failed ? `, ${counts.failed} failed` : ''}`} states={states} label="Computers" />;
      },
    },
  ] as ColumnsType<BatchChangeRead>);
  return (
    <Table<BatchChangeRead>
      rowKey={(change) => `${change.action.value} ${change.package_name}`}
      aria-label="Packages"
      className={cn(styles.table, tableStyles.stackOnPhone)}
      dataSource={changes}
      columns={columns}
      scroll={scrollWidth(columns)}
      pagination={false}
      locale={{ emptyText: <TableEmpty image={<RocketOutlined />} title="No packages" /> }}
    />
  );
}
