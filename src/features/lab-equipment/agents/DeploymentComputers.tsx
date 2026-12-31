import { useState } from 'react';
import { Button, Input, Segmented, type ColumnsType } from '@/components/ui/controls';
import tableStyles from '@/components/tables/AppTable.module.css';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { Table } from '@/components/tables/Table';
import type { SoftwareComputerRead } from '@/shared/api/generated/api';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { cn } from '@/shared/lib/utils';
import { notify } from '@/shared/notifications';
import { useGetSoftwareComputersQuery } from './agentApi';
import { choiceEffect, installedVersion } from './deploymentModel';
import { BATCH_LIMITS, availabilityStatus, computerNote, isReady, type SoftwareChoice } from './softwareModel';
import { VersionNow } from './SoftwareParts';
import { scrollWidth } from './tableWidth';
import { shortTime } from './useDeployments';
import styles from './Software.module.css';

const PAGE_SIZE = 20;
/** Programs with a column of their own; the rest is counted together. */
const MAX_COLUMNS = 3;
type Filter = 'all' | 'needed' | 'ready';

/** The second step: tick computers. Each one shows what it has of the chosen packages and what it would get. */
export function DeploymentComputers({ choices, picked, onChange }: {
  choices: readonly SoftwareChoice[];
  picked: readonly SoftwareComputerRead[];
  onChange: (computers: SoftwareComputerRead[]) => void;
}) {
  const [text, setText] = useState('');
  const search = useDebouncedValue(text.trim(), 300);
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(1);
  const packageIds = choices.flatMap((row) => (row.packageId === null ? [] : [row.packageId]));
  // The server compares with the newest versions, so "Needs this" only answers a request for those.
  const canCompare = packageIds.length > 0 && choices.every((row) => row.action === 'install_software');
  const shown = filter === 'needed' && !canCompare ? 'all' : filter;
  const { data, currentData, error, isFetching, refetch } = useGetSoftwareComputersQuery(
    { packageIds, availability: shown === 'ready' ? 'ready' : undefined, isOutdated: shown === 'needed' ? true : undefined, search, page, pageSize: PAGE_SIZE },
    { refetchOnMountOrArgChange: true },
  );
  const rows = data?.data ?? [];
  const pickedIds = picked.map((row) => row.agent_id);

  const select = (keys: readonly React.Key[]) => {
    const others = picked.filter((item) => !rows.some((row) => row.agent_id === item.agent_id));
    const next = [...others, ...rows.filter((row) => keys.includes(row.agent_id) && isReady(row))];
    if (next.length > BATCH_LIMITS.computers) notify.info(`At most ${BATCH_LIMITS.computers} computers in one deployment`);
    onChange(next.slice(0, BATCH_LIMITS.computers));
  };
  const clear = () => { setText(''); setFilter('all'); setPage(1); };
  const others = choices.slice(MAX_COLUMNS);

  const columns = stackOnPhone([
    {
      title: 'Computer',
      mobileLabel: '',
      key: 'computer',
      render: (_: unknown, row: SoftwareComputerRead) => {
        const note = computerNote(row, shortTime);
        return (
          <span className={styles.twoLines}>
            <span className={styles.name}>{row.equipment.name}</span>
            <span className={styles.meta}>{note && note !== 'Offline.' ? note : row.sku}</span>
          </span>
        );
      },
    },
    ...choices.slice(0, MAX_COLUMNS).map((choice) => ({
      title: `${choice.title} now`,
      key: `now-${choice.name}`,
      width: 170,
      render: (_: unknown, row: SoftwareComputerRead) => {
        if (choice.packageId === null) return <span className={styles.muted}>Not known</span>;
        const installed = installedVersion(row, choice.packageId);
        return <VersionNow installed={installed} target={choice.version} effect={choiceEffect(choice, installed)} />;
      },
    })),
    ...(others.length ? [{
      title: `${others.length} more`,
      key: 'others',
      width: 130,
      render: (_: unknown, row: SoftwareComputerRead) => {
        const open = others.filter((choice) => choiceEffect(choice, installedVersion(row, choice.packageId)) !== 'none').length;
        return open ? `${open} to change` : <span className={styles.versionCurrent}>Nothing to do</span>;
      },
    }] : []),
    {
      title: 'Connection',
      key: 'connection',
      width: 130,
      render: (_: unknown, row: SoftwareComputerRead) => {
        const status = availabilityStatus(row);
        return <StatusBadge tone={status.tone} label={status.label} fit />;
      },
    },
  ] as ColumnsType<SoftwareComputerRead>);

  return (
    <section className={cn(styles.card, styles.packages)} aria-label="Choose computers">
      <div className={styles.toolbar}>
        <h2 className={styles.cardTitle}>Choose computers</h2>
        <Segmented<Filter>
          aria-label="Show"
          className={styles.filter}
          value={shown}
          options={[{ value: 'all', label: 'All' }, { value: 'needed', label: 'Needs this', disabled: !canCompare }, { value: 'ready', label: 'Online' }]}
          onChange={(value) => { setFilter(value); setPage(1); }}
        />
        <Input.Search allowClear aria-label="Search computers" placeholder="Name or SKU" className={styles.search} value={text} onChange={(event) => { setText(event.target.value); setPage(1); }} />
      </div>
      {Boolean(error) && !isFetching && rows.length > 0 && <StaleDataAlert what="the computers" onRetry={() => void refetch()} />}
      <Table<SoftwareComputerRead>
        rowKey="agent_id"
        aria-label="Computers"
        className={cn(styles.table, styles.selectable, tableStyles.stackOnPhone)}
        loading={isFetching && !currentData && rows.length > 0}
        dataSource={rows}
        columns={columns}
        scroll={scrollWidth(columns)}
        rowClassName={(row) => (isReady(row) ? '' : styles.rowOff)}
        rowSelection={{
          columnWidth: 44,
          selectedRowKeys: pickedIds,
          onChange: select,
          getCheckboxProps: (row) => ({ 'aria-label': `Choose ${row.equipment.name}`, disabled: !isReady(row) }),
        }}
        pagination={{ current: page, pageSize: PAGE_SIZE, total: data?.meta.pagination.count ?? 0, onChange: setPage, showSizeChanger: false, hideOnSinglePage: true }}
        locale={{
          emptyText: isFetching && !data ? <TableSkeleton rows={8} columns={4} label="Loading computers" /> : error ? (
            <LoadError what="the computers" error={error} onRetry={() => void refetch()} />
          ) : shown === 'needed' && !search ? (
            <TableEmpty title="No computer needs this" description="Every computer has the newest version already." action={<Button onClick={clear}>Show all computers</Button>} />
          ) : shown !== 'all' || search ? (
            <TableEmpty title="No matching computers" description="Try another name, or clear the filters." action={<Button onClick={clear}>Clear filters</Button>} />
          ) : (
            <TableEmpty title="No computers yet" description="Only computers with an active Lab Mango agent are listed here." />
          ),
        }}
      />
    </section>
  );
}
