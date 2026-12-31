import { useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { useNavigate } from 'react-router-dom';
import { Button, Input, Segmented, Tag, type ColumnsType } from '@/components/ui/controls';
import { PageHeader } from '@/components/layout/PageHeader';
import tableStyles from '@/components/tables/AppTable.module.css';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { Table } from '@/components/tables/Table';
import type { SoftwareComputerRead } from '@/shared/api/generated/api';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { ReloadOutlined, RocketOutlined } from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import { notify } from '@/shared/notifications';
import { countLabel } from '@/shared/utils/countLabel';
import { useGetSoftwareComputersQuery, useGetSoftwareOverviewQuery, useGetSoftwarePackageQuery } from './agentApi';
import { Ago } from './AgentCommands';
import { ComputingAgentDialog, type AgentComputer } from './ComputingAgentDialog';
import { choiceEffect, installedVersion } from './deploymentModel';
import { BATCH_LIMITS, availabilityStatus, computerNote, installNewest, isReady } from './softwareModel';
import { RowMenu, VersionNow } from './SoftwareParts';
import { scrollWidth } from './tableWidth';
import { shortTime } from './useDeployments';
import { useListFilter } from './useListFilter';
import styles from './Software.module.css';

const PAGE_SIZE = 20;
type Filter = 'all' | 'outdated' | 'ready' | 'offline' | 'not_ready';
const FILTERS: readonly Filter[] = ['all', 'outdated', 'ready', 'offline', 'not_ready'];

/** The computers with an agent: how much of their software is up to date, and whether they can get more. `?package=<id>` shows one program on them. */
export default function SoftwareComputersPage() {
  const navigate = useNavigate();
  const { params, write, filter, setFilter, text, search, setText, page, setPage, clear } = useListFilter<Filter>(FILTERS, 'all');
  const packageId = Number(params.get('package')) || null;
  const [picked, setPicked] = useState<number[]>([]);
  const [computer, setComputer] = useState<AgentComputer | null>(null);

  const program = useGetSoftwarePackageQuery(packageId ? { packageId } : skipToken).currentData?.data;
  const { data, currentData, error, isFetching, refetch } = useGetSoftwareComputersQuery(
    {
      availability: filter === 'all' || filter === 'outdated' ? undefined : filter,
      isOutdated: filter === 'outdated' ? true : undefined,
      packageIds: packageId ? [packageId] : undefined,
      search,
      page,
      pageSize: PAGE_SIZE,
    },
    { refetchOnMountOrArgChange: true },
  );
  const overview = useGetSoftwareOverviewQuery(undefined, { refetchOnMountOrArgChange: true }).data?.data;
  const rows = data?.data ?? [];
  const deploy = (agentIds: number[]) => navigate(
    `/software/deployments/new?agents=${agentIds.join(',')}`,
    { state: { choices: program ? [installNewest(program)] : [] } },
  );
  const select = (keys: readonly React.Key[]) => {
    const others = picked.filter((id) => !rows.some((row) => row.agent_id === id));
    const next = [...others, ...rows.filter((row) => keys.includes(row.agent_id)).map((row) => row.agent_id)];
    if (next.length > BATCH_LIMITS.computers) notify.info(`At most ${BATCH_LIMITS.computers} computers in one deployment`);
    setPicked(next.slice(0, BATCH_LIMITS.computers));
  };

  const columns = stackOnPhone([
    {
      title: 'Computer',
      mobileLabel: '',
      key: 'computer',
      render: (_: unknown, row: SoftwareComputerRead) => (
        <span className={styles.twoLines}>
          <button type="button" className={cn(styles.name, styles.nameButton)} onClick={() => setComputer(row.equipment)}>{row.equipment.name}</button>
          <span className={styles.meta}>{row.sku}</span>
        </span>
      ),
    },
    ...(program ? [{
      title: `${program.title || program.name} now`,
      key: 'program',
      width: 220,
      render: (_: unknown, row: SoftwareComputerRead) => {
        const installed = installedVersion(row, program.id);
        const choice = installNewest(program);
        return <VersionNow installed={installed} target={choice.version} effect={choiceEffect(choice, installed)} />;
      },
    }] : []),
    {
      title: 'Software',
      key: 'software',
      width: 130,
      render: (_: unknown, row: SoftwareComputerRead) => (row.reported_at ? countLabel(row.installed_count, 'package') : <span className={styles.muted}>Not known yet</span>),
    },
    {
      title: 'Update status',
      key: 'updates',
      width: 140,
      render: (_: unknown, row: SoftwareComputerRead) => (row.installed_count === 0 ? <span className={styles.muted}>–</span>
        : row.outdated_count > 0 ? <StatusBadge tone="warning" label={`${row.outdated_count} outdated`} fit />
          : <StatusBadge tone="success" label="Up to date" fit />),
    },
    {
      title: 'Connection',
      key: 'connection',
      width: 280,
      render: (_: unknown, row: SoftwareComputerRead) => {
        const shown = availabilityStatus(row);
        const note = computerNote(row, shortTime);
        return (
          <span className={styles.stateCell}>
            <StatusBadge tone={shown.tone} label={shown.label} fit />
            {note && note !== `${shown.label}.` && <span className={styles.problem}>{note}</span>}
          </span>
        );
      },
    },
    {
      title: 'Last report',
      key: 'reported',
      width: 140,
      render: (_: unknown, row: SoftwareComputerRead) => <span className={styles.muted}>{row.reported_at ? <Ago value={row.reported_at} /> : 'Never'}</span>,
    },
    {
      title: <span className="tw:sr-only">Actions</span>,
      mobileLabel: '',
      key: 'actions',
      width: 132,
      align: 'right' as const,
      render: (_: unknown, row: SoftwareComputerRead) => {
        const { name } = row.equipment;
        return (
          <span className={styles.rowActions}>
            <Button size="small" aria-label={`Deploy to ${name}`} disabled={!isReady(row)} onClick={() => deploy([row.agent_id])}>Deploy</Button>
            <RowMenu
              label={`More actions for ${name}`}
              items={[
                { key: 'open', label: 'See its software', onClick: () => setComputer(row.equipment) },
                { key: 'deployments', label: 'See its deployments', onClick: () => navigate(`/software/deployments?q=${encodeURIComponent(name)}`) },
              ]}
            />
          </span>
        );
      },
    },
  ] as ColumnsType<SoftwareComputerRead>);

  const counts: Partial<Record<Filter, number>> = overview ? {
    all: overview.computers.ready + overview.computers.offline + overview.computers.not_ready,
    outdated: packageId ? undefined : overview.outdated_computer_count,
    ready: overview.computers.ready,
    offline: overview.computers.offline,
    not_ready: overview.computers.not_ready,
  } : {};
  const option = (value: Filter, label: string) => ({ value, label: counts[value] === undefined ? label : `${label} ${counts[value]}` });

  return (
    <div className={styles.page}>
      <PageHeader
        title="Software on computers"
        description="What each lab computer has, and whether it can get software now."
        controls={(
          <>
            <Button icon={<ReloadOutlined />} loading={isFetching && Boolean(currentData)} onClick={() => void refetch()}>Refresh</Button>
            <Button type="primary" icon={<RocketOutlined />} onClick={() => navigate('/software/deployments/new')}>New deployment</Button>
          </>
        )}
      />
      {Boolean(error) && !isFetching && rows.length > 0 && <StaleDataAlert what="the computers" onRetry={() => void refetch()} />}
      <section className={cn(styles.card, styles.packages)} aria-label="Computers">
        <div className={styles.toolbar}>
          <Segmented<Filter>
            aria-label="Show"
            className={styles.filter}
            value={filter}
            options={[option('all', 'All'), option('outdated', packageId ? 'Needs this' : 'Needs updates'), option('ready', 'Online'), option('offline', 'Offline'), option('not_ready', 'Not ready')]}
            onChange={setFilter}
          />
          {packageId && <Tag closable onClose={() => write({ package: null })}>{program ? program.title || program.name : 'One program'}</Tag>}
          <Input.Search allowClear aria-label="Search computers" placeholder="Name or SKU" className={styles.search} value={text} onChange={(event) => setText(event.target.value)} />
        </div>
        {picked.length > 0 && (
          <div className={styles.bulk} role="status">
            <strong>{picked.length} selected</strong>
            <Button type="primary" size="small" icon={<RocketOutlined />} onClick={() => deploy(picked)}>Deploy software</Button>
            <Button type="link" size="small" onClick={() => setPicked([])}>Clear</Button>
          </div>
        )}
        <Table<SoftwareComputerRead>
          rowKey="agent_id"
          aria-label="Computers"
          className={cn(styles.table, styles.selectable, tableStyles.stackOnPhone)}
          loading={isFetching && !currentData && rows.length > 0}
          dataSource={rows}
          columns={columns}
          scroll={scrollWidth(columns)}
          rowSelection={{
            columnWidth: 44,
            selectedRowKeys: picked,
            onChange: select,
            getCheckboxProps: (row) => ({ 'aria-label': `Choose ${row.equipment.name}`, disabled: !isReady(row) }),
          }}
          pagination={{ current: page, pageSize: PAGE_SIZE, total: data?.meta.pagination.count ?? 0, onChange: setPage, showSizeChanger: false, hideOnSinglePage: true }}
          locale={{
            emptyText: isFetching && !data ? <TableSkeleton rows={8} columns={6} label="Loading computers" /> : error ? (
              <LoadError what="the computers" error={error} onRetry={() => void refetch()} />
            ) : filter !== 'all' || search ? (
              <TableEmpty title="No matching computers" description="Try another name, or clear the filters." action={<Button onClick={() => clear()}>Clear filters</Button>} />
            ) : (
              <TableEmpty title="No computers yet" description="Only computers with an active Lab Mango agent are listed here." />
            ),
          }}
        />
      </section>
      <ComputingAgentDialog key={computer?.id} computer={computer} initialTab="software" onClose={() => setComputer(null)} />
    </div>
  );
}
