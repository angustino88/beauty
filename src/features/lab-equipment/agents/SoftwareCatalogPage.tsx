import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Input, Segmented, type ColumnsType } from '@/components/ui/controls';
import { PageHeader } from '@/components/layout/PageHeader';
import tableStyles from '@/components/tables/AppTable.module.css';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { Table } from '@/components/tables/Table';
import { newIdempotencyKey } from '@/features/keys/idempotency';
import type { ComparedPackageRead } from '@/shared/api/generated/api';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { HandOutlined, PauseOutlined, PushpinOutlined, RocketOutlined, SyncOutlined } from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import { InlineAlert, confirmAction, notify } from '@/shared/notifications';
import { countLabel } from '@/shared/utils/countLabel';
import { agentErrorMessage, useCreateSoftwareRuleMutation, useGetSoftwareCatalogQuery, useGetSoftwareOverviewQuery, useGetSoftwarePackagesQuery } from './agentApi';
import { Ago } from './AgentCommands';
import { listNames, packageManager } from './deploymentModel';
import { BATCH_LIMITS, catalogProblem, installNewest, ruleErrorText, type SoftwareChoice, type SoftwarePresence } from './softwareModel';
import { PackageName, RowMenu, Share } from './SoftwareParts';
import { scrollWidth } from './tableWidth';
import { SoftwareRuleDialog } from './SoftwareRuleDialog';
import { useListFilter } from './useListFilter';
import styles from './Software.module.css';

const PAGE_SIZE = 20;
type Filter = 'all' | SoftwarePresence;
const FILTERS: readonly Filter[] = ['all', 'installed', 'update_available', 'not_installed'];

const MANAGER_ICON = {
  newest: <SyncOutlined aria-hidden="true" />, fixed: <PushpinOutlined aria-hidden="true" />, paused: <PauseOutlined aria-hidden="true" />, hand: <HandOutlined aria-hidden="true" />,
};

/** Every package of the repository: where it is, how current it is, and who looks after it. */
export default function SoftwareCatalogPage() {
  const navigate = useNavigate();
  const { filter, setFilter, text, search, setText, page, setPage, clear } = useListFilter<Filter>(FILTERS, 'all');
  /** Kept while the list shows another page. */
  const [picked, setPicked] = useState<ComparedPackageRead[]>([]);
  const [updating, setUpdating] = useState<{ ruleId: string | null; choice: SoftwareChoice } | null>(null);

  const { data, currentData, error, isFetching, refetch } = useGetSoftwarePackagesQuery(
    { presence: filter === 'all' ? undefined : filter, search, page, pageSize: PAGE_SIZE },
    { refetchOnMountOrArgChange: true },
  );
  const status = useGetSoftwareCatalogQuery().data?.data;
  const overview = useGetSoftwareOverviewQuery(undefined, { refetchOnMountOrArgChange: true }).data?.data;
  const computers = overview ? overview.computers.ready + overview.computers.offline + overview.computers.not_ready : null;
  const problem = status ? catalogProblem(status) : null;
  const rows = data?.data ?? [];

  const deploy = (choices: SoftwareChoice[]) => navigate('/software/deployments/new', { state: { choices } });
  const automate = (row: ComparedPackageRead) => setUpdating({ ruleId: ruleForAll(row), choice: installNewest(row) });
  const [createRule, { isLoading: isSaving }] = useCreateSoftwareRuleMutation();
  /** Several packages get the plain rule: the newest version, on every computer that has them. */
  const automateAll = (packages: ComparedPackageRead[]) => {
    const open = packages.filter((row) => !ruleForAll(row));
    if (open.length === 0) return void notify.info('They are updated automatically already');
    confirmAction({
      title: `Keep ${countLabel(open.length, 'package')} at the newest version?`,
      description: `${listNames(open.map((row) => row.title || row.name))}: every computer that has them gets new versions by itself, never during a booking.`,
      confirmText: 'Update automatically',
      cancelText: 'Go back',
      onConfirm: async () => {
        const failed: ComparedPackageRead[] = [];
        let reason = '';
        for (const row of open) {
          try {
            await createRule({ body: { package_name: row.name, scope: 'installed' }, idempotencyKey: newIdempotencyKey() }).unwrap();
          } catch (failure) {
            failed.push(row);
            reason ||= ruleErrorText(failure) ?? agentErrorMessage(failure, 'Please try again.');
          }
        }
        setPicked(failed);
        if (failed.length) notify.error(`Not saved: ${listNames(failed.map((row) => row.title || row.name))}`, { description: reason });
        else notify.success(`${countLabel(open.length, 'package')} are updated automatically now`);
      },
    });
  };
  const select = (keys: readonly React.Key[]) => {
    const others = picked.filter((row) => !rows.some((item) => item.id === row.id));
    const next = [...others, ...rows.filter((row) => keys.includes(row.id))];
    if (next.length > BATCH_LIMITS.packages) notify.info(`At most ${BATCH_LIMITS.packages} packages in one deployment`);
    setPicked(next.slice(0, BATCH_LIMITS.packages));
  };

  const columns = stackOnPhone([
    {
      title: 'Software',
      mobileLabel: '',
      key: 'name',
      render: (_: unknown, row: ComparedPackageRead) => <PackageName name={row.name} title={row.title} detail={row.summary} />,
    },
    {
      title: 'Newest version',
      key: 'latest',
      width: 140,
      render: (_: unknown, row: ComparedPackageRead) => <span className={styles.version}>{row.latest_version}</span>,
    },
    {
      title: 'Installed on',
      key: 'installed',
      width: 170,
      render: (_: unknown, row: ComparedPackageRead) => (row.installed_count === 0 ? <span className={styles.muted}>No computer</span> : (
        <Share
          text={computers ? `${row.installed_count} of ${computers}` : countLabel(row.installed_count, 'computer')}
          label="Installed on"
          states={[
            { value: 'brand', label: 'with it', count: row.installed_count },
            { value: 'rest', label: 'without it', count: Math.max((computers ?? row.installed_count) - row.installed_count, 0) },
          ]}
        />
      )),
    },
    {
      title: 'Update status',
      key: 'status',
      width: 140,
      render: (_: unknown, row: ComparedPackageRead) => (row.installed_count === 0 ? <span className={styles.muted}>–</span>
        : row.outdated_count > 0 ? <StatusBadge tone="warning" label={`${row.outdated_count} outdated`} title={`An older version is on ${countLabel(row.outdated_count, 'computer')}`} fit />
          : <StatusBadge tone="success" label="Up to date" fit />),
    },
    {
      title: 'Managed by',
      key: 'managed',
      width: 180,
      render: (_: unknown, row: ComparedPackageRead) => {
        if (row.installed_count === 0 && row.rules.length === 0) return <span className={styles.muted}>–</span>;
        const manager = packageManager(row.rules);
        return <span className={styles.manager}>{MANAGER_ICON[manager.kind]}{manager.text}</span>;
      },
    },
    {
      title: <span className="tw:sr-only">Actions</span>,
      mobileLabel: '',
      key: 'actions',
      width: 132,
      align: 'right' as const,
      render: (_: unknown, row: ComparedPackageRead) => {
        const name = row.title || row.name;
        return (
          <span className={styles.rowActions}>
            <Button size="small" aria-label={`Deploy ${name}`} onClick={() => deploy([installNewest(row)])}>Deploy</Button>
            <RowMenu
              label={`More actions for ${name}`}
              items={[
                { key: 'update', label: ruleForAll(row) ? 'Change automatic updates' : 'Update automatically', onClick: () => automate(row) },
                { key: 'computers', label: 'Show computers', onClick: () => navigate(`/software/computers?package=${row.id}`) },
                {
                  key: 'remove',
                  label: 'Remove from computers',
                  danger: true,
                  disabled: row.installed_count === 0,
                  onClick: () => deploy([{ ...installNewest(row), action: 'remove_software' }]),
                },
              ]}
            />
          </span>
        );
      },
    },
  ] as ColumnsType<ComparedPackageRead>);

  const counts: Record<Filter, number | undefined> = {
    all: overview?.packages.total,
    installed: overview?.packages.installed,
    update_available: overview?.packages.outdated,
    not_installed: overview && overview.packages.total - overview.packages.installed,
  };
  const option = (value: Filter, label: string) => ({ value, label: counts[value] === undefined ? label : `${label} ${counts[value]}` });

  return (
    <div className={styles.page}>
      <PageHeader
        title="Software catalog"
        description={status?.synced_at
          ? <>{overview ? `${countLabel(overview.packages.total, 'package')} from Artifactory. ` : 'The packages from Artifactory. '}Last read <Ago value={status.synced_at} />.</>
          : 'The packages from Artifactory that can be installed on the lab computers.'}
        controls={<Button type="primary" icon={<RocketOutlined />} onClick={() => navigate('/software/deployments/new')}>New deployment</Button>}
      />
      {problem && <InlineAlert variant={status?.is_configured ? 'warning' : 'info'} title={problem.title} description={problem.description} />}
      {Boolean(error) && !isFetching && rows.length > 0 && <StaleDataAlert what="the software" onRetry={() => void refetch()} />}
      <section className={cn(styles.card, styles.packages)} aria-label="Software">
        <div className={styles.toolbar}>
          <Segmented<Filter>
            aria-label="Show"
            className={styles.filter}
            value={filter}
            options={[option('all', 'All'), option('installed', 'Installed'), option('update_available', 'Updates'), option('not_installed', 'Not installed')]}
            onChange={setFilter}
          />
          <Input.Search allowClear aria-label="Search software" placeholder="Search software" className={styles.search} value={text} onChange={(event) => setText(event.target.value)} />
        </div>
        {picked.length > 0 && (
          <div className={styles.bulk} role="status">
            <strong>{picked.length} selected</strong>
            <Button type="primary" size="small" icon={<RocketOutlined />} onClick={() => deploy(picked.map(installNewest))}>Deploy</Button>
            <Button size="small" icon={<SyncOutlined />} loading={isSaving} onClick={() => (picked.length === 1 ? automate(picked[0]) : automateAll(picked))}>Update automatically</Button>
            <Button type="link" size="small" onClick={() => setPicked([])}>Clear</Button>
          </div>
        )}
        <Table<ComparedPackageRead>
          rowKey="id"
          aria-label="Software"
          className={cn(styles.table, styles.selectable, tableStyles.stackOnPhone)}
          loading={isFetching && !currentData && rows.length > 0}
          dataSource={rows}
          columns={columns}
          scroll={scrollWidth(columns)}
          rowSelection={{
            columnWidth: 44,
            selectedRowKeys: picked.map((row) => row.id),
            onChange: select,
            getCheckboxProps: (row) => ({ 'aria-label': `Choose ${row.title || row.name}` }),
          }}
          pagination={{ current: page, pageSize: PAGE_SIZE, total: data?.meta.pagination.count ?? 0, onChange: setPage, showSizeChanger: false, hideOnSinglePage: true }}
          locale={{
            emptyText: isFetching && !data ? <TableSkeleton rows={8} columns={6} label="Loading software" /> : error ? (
              <LoadError what="the software" error={error} onRetry={() => void refetch()} />
            ) : filter === 'update_available' && !search ? (
              <TableEmpty title="Everything is up to date" description="No lab computer has an older version than it should." action={<Button onClick={() => clear()}>Show all software</Button>} />
            ) : filter !== 'all' || search ? (
              <TableEmpty title="No matching software" description="Try another name, or clear the filters." action={<Button onClick={() => clear()}>Clear filters</Button>} />
            ) : (
              <TableEmpty title="No software yet" description="The software repository has no packages, or the server has not read it yet." />
            ),
          }}
        />
      </section>
      {updating && <SoftwareRuleDialog ruleId={updating.ruleId} choice={updating.choice} onClose={() => { setUpdating(null); setPicked([]); }} />}
    </div>
  );
}

/** The rule that keeps the package up to date on every computer that has it, if there is one. */
const ruleForAll = (row: ComparedPackageRead) => row.rules.find((rule) => rule.scope.value === 'installed')?.id ?? null;
