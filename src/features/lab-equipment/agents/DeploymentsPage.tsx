import { useNavigate } from 'react-router-dom';
import { Button, Input, Segmented, Select } from '@/components/ui/controls';
import { PageHeader } from '@/components/layout/PageHeader';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { ReloadOutlined, RocketOutlined } from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import { agentApi, useGetSoftwareBatchesQuery } from './agentApi';
import { DEPLOYMENT_FILTERS, type DeploymentFilterKey, type DeploymentOrigin } from './deploymentModel';
import { DeploymentTable } from './DeploymentTable';
import { COMMAND_POLL_MS, IDLE_POLL_MS } from './useAgentCommands';
import { useListFilter } from './useListFilter';
import styles from './Software.module.css';

const PAGE_SIZE = 20;
const FILTERS: readonly DeploymentFilterKey[] = ['all', 'active', 'failed', 'completed'];
const ORIGINS: { value: '' | DeploymentOrigin; label: string }[] = [
  { value: '', label: 'Started by anyone' },
  { value: 'operator', label: 'Started by people' },
  { value: 'rule', label: 'Automatic updates' },
];

/** Every request to install, update or remove software, the newest first. */
export default function DeploymentsPage() {
  const navigate = useNavigate();
  const { params, write, filter, setFilter, text, search, setText, page, setPage, clear } = useListFilter<DeploymentFilterKey>(FILTERS, 'all');
  const origin = ORIGINS.find((row) => row.value === params.get('by'))?.value || undefined;

  const args = { states: filter === 'all' ? undefined : DEPLOYMENT_FILTERS[filter], origin, search, page, pageSize: PAGE_SIZE };
  const cached = agentApi.endpoints.getSoftwareBatches.useQueryState(args).data?.data;
  const pollingInterval = cached?.some((row) => row.state.value === 'running') ? COMMAND_POLL_MS * 3 : IDLE_POLL_MS;
  const { data, currentData, error, isFetching, refetch } = useGetSoftwareBatchesQuery(args, { pollingInterval, refetchOnMountOrArgChange: true });
  const active = useCount('active', pollingInterval);
  const failed = useCount('failed', pollingInterval);
  const rows = data?.data ?? [];
  const isFiltered = filter !== 'all' || Boolean(search) || origin !== undefined;
  const add = () => navigate('/software/deployments/new');

  return (
    <div className={styles.page}>
      <PageHeader
        title="Deployments"
        description="Every installation, update and removal, one row for each request."
        controls={(
          <>
            <Button icon={<ReloadOutlined />} loading={isFetching && Boolean(currentData)} onClick={() => void refetch()}>Refresh</Button>
            <Button type="primary" icon={<RocketOutlined />} onClick={add}>New deployment</Button>
          </>
        )}
      />
      {Boolean(error) && !isFetching && rows.length > 0 && <StaleDataAlert what="the deployments" onRetry={() => void refetch()} />}
      <section className={cn(styles.card, styles.packages)} aria-label="Deployments">
        <div className={styles.toolbar}>
          <Segmented<DeploymentFilterKey>
            aria-label="Show"
            className={styles.filter}
            value={filter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'active', label: active ? `Active ${active}` : 'Active' },
              { value: 'failed', label: failed ? `Failed ${failed}` : 'Failed' },
              { value: 'completed', label: 'Completed' },
            ]}
            onChange={setFilter}
          />
          <Select<string> aria-label="Started by" className={styles.origin} value={origin ?? ''} options={ORIGINS} onChange={(value) => write({ by: value || null })} />
          <Input.Search allowClear aria-label="Search deployments" placeholder="Software or computer" className={styles.search} value={text} onChange={(event) => setText(event.target.value)} />
        </div>
        <DeploymentTable
          rows={rows}
          isLoading={isFetching && !currentData && rows.length > 0}
          pagination={{ page, pageSize: PAGE_SIZE, total: data?.meta.pagination.count ?? 0, onChange: setPage }}
          empty={isFetching && !data ? <TableSkeleton rows={6} columns={5} label="Loading deployments" /> : error ? (
            <LoadError what="the deployments" error={error} onRetry={() => void refetch()} />
          ) : isFiltered ? (
            <TableEmpty title="No matching deployments" description="Try another name, or clear the filters." action={<Button onClick={() => clear('by')}>Clear filters</Button>} />
          ) : (
            <TableEmpty title="No deployments yet" description="Choose software and computers, and Lab Mango does the rest." action={<Button onClick={add}>New deployment</Button>} />
          )}
        />
      </section>
    </div>
  );
}

function useCount(key: 'active' | 'failed', pollingInterval: number): number {
  const { data } = useGetSoftwareBatchesQuery(
    { states: DEPLOYMENT_FILTERS[key], page: 1, pageSize: 1 },
    { pollingInterval, refetchOnMountOrArgChange: true },
  );
  return data?.meta.pagination.count ?? 0;
}
