import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch } from '@/app/store';
import { Button, Pagination } from '@/components/ui/controls';
import type { SoftwareJobRead } from '@/shared/api/generated/api';
import { ContentLoader } from '@/shared/components/ContentLoader';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { CheckCircleFilled, ExclamationCircleFilled, LoadingOutlined } from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import { notify, confirmAction } from '@/shared/notifications';
import { countLabel } from '@/shared/utils/countLabel';
import { agentApi, agentErrorMessage, useCancelSoftwareBatchMutation, useGetSoftwareBatchQuery, useGetSoftwareJobsQuery } from './agentApi';
import { batchProgress, isWaitingForComputers, jobProblem, jobStatus, jobWaitText } from './softwareModel';
import { COMMAND_POLL_MS, IDLE_POLL_MS } from './useAgentCommands';
import styles from './Software.module.css';

const PAGE_SIZE = 10;

/** Follows one request until every computer is done. The server does the work, so leaving the page changes nothing. */
export function SoftwareBatchProgress({ batchId, onDone }: { batchId: string; onDone: () => void }) {
  const dispatch = useAppDispatch();
  const [page, setPage] = useState(1);
  const cached = agentApi.endpoints.getSoftwareBatch.useQueryState({ batchId });
  const isOver = cached.data ? batchProgress(cached.data.data.job_counts).isOver : false;
  const cachedJobs = agentApi.endpoints.getSoftwareJobs.useQueryState({ batchId, page, pageSize: PAGE_SIZE });
  const isIdle = isWaitingForComputers(cachedJobs.data?.data ?? []) && !cached.data?.data.job_counts.running;
  const pollingInterval = isOver ? 0 : isIdle ? IDLE_POLL_MS : COMMAND_POLL_MS;
  const batchQuery = useGetSoftwareBatchQuery({ batchId }, { pollingInterval, refetchOnMountOrArgChange: true });
  const jobsQuery = useGetSoftwareJobsQuery({ batchId, page, pageSize: PAGE_SIZE }, { pollingInterval, refetchOnMountOrArgChange: true });
  const [cancelBatch, cancelState] = useCancelSoftwareBatchMutation();
  const counts = batchQuery.data?.data.job_counts;
  const done = counts ? batchProgress(counts).done : 0;

  // Every finished job changes what a computer has; the last one also ends the polling, so read its row once more.
  useEffect(() => {
    if (done > 0) dispatch(agentApi.util.invalidateTags([{ type: 'SoftwarePackage', id: 'LIST' }, 'AgentSoftware', ...(isOver ? ['SoftwareJob' as const] : [])]));
  }, [dispatch, done, isOver]);

  if (!counts) {
    return (
      <section className={cn(styles.card, styles.cart)} aria-label="Progress">
        {batchQuery.isError
          ? <LoadError what="this request" error={batchQuery.error} onRetry={() => void batchQuery.refetch()} />
          : <ContentLoader label="Loading progress" />}
        {batchQuery.isError && <Button block onClick={onDone}>Choose software</Button>}
      </section>
    );
  }

  const progress = batchProgress(counts);
  const jobs = jobsQuery.data?.data ?? [];
  const failed = counts.not_completed;
  const cancel = () => confirmAction({
    title: 'Cancel what has not started?',
    description: 'Computers that are installing now finish their current package.',
    confirmText: 'Cancel the rest',
    cancelText: 'Keep going',
    variant: 'danger',
    onConfirm: async () => {
      try {
        await cancelBatch({ batchId }).unwrap();
        notify.success('The rest is cancelled');
      } catch (error) {
        notify.error('Unable to cancel', { description: agentErrorMessage(error, 'Please try again.') });
      }
    },
  });

  return (
    <section className={cn(styles.card, styles.cart)} aria-label="Progress">
      <div className={styles.progressHead} role="status">
        <span className={cn(styles.progressIcon, progress.isOver && (failed ? styles.progressWarning : styles.progressDone))} aria-hidden="true">
          {!progress.isOver ? <LoadingOutlined /> : failed ? <ExclamationCircleFilled /> : <CheckCircleFilled />}
        </span>
        <div className={styles.cartItemText}>
          <h2 className={styles.cartTitle}>
            {!progress.isOver ? (isIdle ? 'Waiting for computers' : 'Working on it') : failed ? `Finished, ${failed} not completed` : 'All done'}
          </h2>
          <span className={styles.meta}>
            {progress.isOver
              ? `${counts.succeeded} of ${countLabel(progress.total, 'job')} succeeded.`
              : `${progress.done} of ${countLabel(progress.total, 'job')} done. You can close this page, the work goes on.`}
          </span>
        </div>
      </div>
      <div className={styles.bar} role="progressbar" aria-label="Jobs done" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100}>
        <span className={cn(progress.isOver && !failed && styles.barDone)} style={{ width: `${progress.percent}%` }} />
      </div>
      {(batchQuery.isError || jobsQuery.isError) && <StaleDataAlert what="the progress" onRetry={() => { void batchQuery.refetch(); void jobsQuery.refetch(); }} />}

      <ul className={styles.jobList} aria-label="Jobs">
        {jobs.map((job) => <JobLine key={job.id} job={job} />)}
      </ul>
      {progress.total > PAGE_SIZE && (
        <Pagination size="small" current={page} pageSize={PAGE_SIZE} total={progress.total} showSizeChanger={false} onChange={setPage} />
      )}

      <div className={styles.progressActions}>
        {progress.isOver
          ? <Button type="primary" onClick={onDone}>Choose more software</Button>
          : <Button danger loading={cancelState.isLoading} disabled={counts.waiting === 0 && !jobs.some((job) => job.can_cancel)} onClick={cancel}>Cancel the rest</Button>}
        <Link to={`/software-jobs?batch=${batchId}`}>Details</Link>
      </div>
    </section>
  );
}

function JobLine({ job }: { job: SoftwareJobRead }) {
  const status = jobStatus(job);
  const problem = jobProblem(job) || jobWaitText(job);
  return (
    <li>
      <div className={styles.jobText}>
        <span className={styles.name}>{job.equipment.name}</span>
        <span className={styles.meta}>
          {job.action.value === 'install_software' ? 'Install' : 'Remove'} <span className={styles.version}>{[job.package_name, job.version].filter(Boolean).join(' ')}</span>
        </span>
        {problem && <span className={styles.problem}>{problem}</span>}
      </div>
      <StatusBadge tone={status.tone} label={status.label} title={status.hint || status.label} fit />
    </li>
  );
}
