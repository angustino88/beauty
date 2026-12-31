import { useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button, Input, Segmented, type ColumnsType } from '@/components/ui/controls';
import tableStyles from '@/components/tables/AppTable.module.css';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { Table } from '@/components/tables/Table';
import type { ComparedPackageRead, SoftwareComputerRead } from '@/shared/api/generated/api';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { cn } from '@/shared/lib/utils';
import { notify } from '@/shared/notifications';
import { countLabel } from '@/shared/utils/countLabel';
import { useGetAgentSoftwareQuery, useGetSoftwarePackagesQuery } from './agentApi';
import { BATCH_LIMITS, installedText, type PackageOnComputer, type SoftwareChoice, type SoftwarePresence } from './softwareModel';
import styles from './Software.module.css';

const PAGE_SIZE = 20;
type Filter = 'all' | SoftwarePresence;

type Toggle = (choice: SoftwareChoice, on: boolean, found: PackageOnComputer[]) => void;

const install = (row: ComparedPackageRead): SoftwareChoice => ({
  name: row.name, title: row.title || row.name, packageId: row.id, action: 'install_software', version: row.latest_version,
});

/** The packages of the repository. Ticking one adds its newest version to the changes; "Remove" adds its removal. */
export function SoftwarePackages({ agentIds, single, choices, onToggle, onChooseComputers }: {
  /** The computers to compare with. Empty: the plain list. */
  agentIds: number[];
  /** Set when exactly one computer is chosen: then its other packages are listed too. */
  single: SoftwareComputerRead | null;
  choices: readonly SoftwareChoice[];
  onToggle: Toggle;
  onChooseComputers: () => void;
}) {
  const [text, setText] = useState('');
  const search = useDebouncedValue(text.trim(), 300);
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(1);
  const hasComputers = agentIds.length > 0;
  const shown = hasComputers ? filter : 'all';
  const { data, currentData, error, isFetching, refetch } = useGetSoftwarePackagesQuery(
    { agentIds, presence: shown === 'all' ? undefined : shown, search, page, pageSize: PAGE_SIZE },
    { refetchOnMountOrArgChange: true },
  );
  const rows = data?.data ?? [];
  const chosen = new Map(choices.map((row) => [row.name.toLowerCase(), row]));

  const select = (keys: readonly React.Key[]) => {
    let room = BATCH_LIMITS.packages - choices.length;
    for (const row of rows) {
      const isOn = keys.includes(row.id);
      const wasOn = chosen.has(row.name.toLowerCase());
      if (isOn === wasOn) continue;
      if (isOn && room-- <= 0) {
        notify.info(`At most ${BATCH_LIMITS.packages} packages at once`, { description: 'Apply these first, then choose more.' });
        break;
      }
      onToggle(install(row), isOn, row.computers);
    }
  };

  const columns = stackOnPhone([
    {
      title: 'Package',
      mobileLabel: '',
      key: 'name',
      render: (_: unknown, row: ComparedPackageRead) => <PackageName name={row.name} title={row.title} summary={row.summary} />,
    },
    ...(hasComputers ? [{
      title: 'Installed',
      key: 'installed',
      width: 170,
      render: (_: unknown, row: ComparedPackageRead) => (
        <span className={styles.installed}>
          {row.computers.length ? <span className={styles.mono}>{installedText(row.computers, agentIds.length)}</span> : <span className={styles.muted}>No</span>}
          {row.computers.some((item) => item.has_update) && <StatusBadge tone="info" label="Update" fit />}
        </span>
      ),
    }] : []),
    {
      title: 'Newest',
      key: 'latest',
      width: 110,
      render: (_: unknown, row: ComparedPackageRead) => <span className={styles.mono}>{row.latest_version}</span>,
    },
    {
      title: <span className="tw:sr-only">Actions</span>,
      mobileLabel: '',
      key: 'actions',
      width: 150,
      align: 'right' as const,
      render: (_: unknown, row: ComparedPackageRead) => (
        <RemoveButton
          choice={{ ...install(row), action: 'remove_software' }}
          current={chosen.get(row.name.toLowerCase())}
          found={row.computers}
          isFull={choices.length >= BATCH_LIMITS.packages}
          onToggle={onToggle}
        />
      ),
    },
  ] as ColumnsType<ComparedPackageRead>);

  const clear = () => { setText(''); setFilter('all'); setPage(1); };

  return (
    <section className={cn(styles.card, styles.packages)} aria-label="Packages">
      <div className={styles.toolbar}>
        <Input.Search
          allowClear
          aria-label="Search packages"
          placeholder="Search packages"
          className={styles.search}
          value={text}
          onChange={(event) => { setText(event.target.value); setPage(1); }}
        />
        <Segmented<Filter>
          aria-label="Show packages"
          value={shown}
          options={[
            { value: 'all', label: 'All' },
            { value: 'installed', label: 'Installed', disabled: !hasComputers },
            { value: 'not_installed', label: 'Not installed', disabled: !hasComputers },
            { value: 'update_available', label: 'Updates', disabled: !hasComputers },
          ]}
          onChange={(value) => { setFilter(value); setPage(1); }}
        />
      </div>
      {!hasComputers && (
        <p className={styles.toolbarNote}>
          To see what is installed, <Button type="link" size="small" className={styles.inlineLink} onClick={onChooseComputers}>choose computers</Button> first.
        </p>
      )}
      {Boolean(error) && !isFetching && rows.length > 0 && <StaleDataAlert what="the packages" onRetry={() => void refetch()} />}
      <Table<ComparedPackageRead>
        rowKey="id"
        aria-label="Packages"
        className={cn(styles.table, tableStyles.stackOnPhone)}
        loading={isFetching && !currentData && rows.length > 0}
        dataSource={rows}
        columns={columns}
        rowSelection={{
          columnWidth: 44,
          selectedRowKeys: rows.filter((row) => chosen.has(row.name.toLowerCase())).map((row) => row.id),
          onChange: select,
          getCheckboxProps: (row) => ({ 'aria-label': `Choose ${row.title || row.name}` }),
        }}
        pagination={{ current: page, pageSize: PAGE_SIZE, total: data?.meta.pagination.count ?? 0, onChange: setPage, showSizeChanger: false, hideOnSinglePage: true }}
        locale={{
          emptyText: isFetching && !data ? <TableSkeleton rows={8} columns={4} label="Loading packages" /> : error ? (
            <LoadError what="the packages" error={error} onRetry={() => void refetch()} />
          ) : shown === 'update_available' && !search ? (
            <TableEmpty title="Everything is up to date" description="No package on these computers has a newer version." action={<Button onClick={clear}>Show all packages</Button>} />
          ) : shown !== 'all' || search ? (
            <TableEmpty title="No matching packages" description="Try another name, or clear the filters." action={<Button onClick={clear}>Clear filters</Button>} />
          ) : (
            <TableEmpty title="No packages yet" description="The software repository has no packages, or the server has not read it yet." />
          ),
        }}
      />
      {single && shown === 'installed' && (
        <OtherPackages computer={single} search={search} chosen={chosen} isFull={choices.length >= BATCH_LIMITS.packages} onToggle={onToggle} />
      )}
    </section>
  );
}

function PackageName({ name, title, summary }: { name: string; title: string; summary?: string }) {
  const shown = title || name;
  return (
    <span className={styles.package}>
      <span className={styles.letter} aria-hidden="true">{shown.replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase() || '?'}</span>
      <span className={styles.packageText}>
        <span className={styles.name}>{shown}{shown.toLowerCase() !== name.toLowerCase() && <span className={styles.id}>{name}</span>}</span>
        {summary && <span className={styles.meta} title={summary}>{summary}</span>}
      </span>
    </span>
  );
}

/** Adds the removal of a package to the changes, or takes it out again. Nothing for a package that is nowhere. */
function RemoveButton({ choice, current, found, isFull, onToggle }: {
  choice: SoftwareChoice;
  current: SoftwareChoice | undefined;
  found: PackageOnComputer[];
  isFull: boolean;
  onToggle: Toggle;
}) {
  if (current?.action === 'remove_software') return <StatusBadge tone="danger" label="To remove" fit />;
  if (found.length === 0) return null;
  return (
    <Button type="link" size="small" danger disabled={isFull && !current} aria-label={`Remove ${choice.title}`} onClick={() => onToggle(choice, true, found)}>
      Remove
    </Button>
  );
}

/** What one computer has that is not in the repository: it can only be removed. */
function OtherPackages({ computer, search, chosen, isFull, onToggle }: {
  computer: SoftwareComputerRead;
  search: string;
  chosen: ReadonlyMap<string, SoftwareChoice>;
  isFull: boolean;
  onToggle: Toggle;
}) {
  const { currentData } = useGetAgentSoftwareQuery(computer ? { agentId: computer.agent_id } : skipToken, { refetchOnMountOrArgChange: true });
  const query = search.toLowerCase();
  const rows = (currentData?.data.packages ?? []).filter((row) => row.package_id === null && `${row.name} ${row.title}`.toLowerCase().includes(query));
  if (rows.length === 0) return null;
  return (
    <div className={styles.others}>
      <h2 className={styles.othersTitle}>{countLabel(rows.length, 'other package')} on {computer.equipment.name}</h2>
      <ul aria-label="Other packages">
        {rows.map((row) => {
          const found = [{ agent_id: computer.agent_id, version: row.version, has_update: false }];
          return (
            <li key={row.name}>
              <PackageName name={row.name} title={row.title} summary={row.is_protected ? 'Needed by Lab Mango, cannot be changed here' : 'Not in the software repository'} />
              <span className={styles.mono}>{row.version}</span>
              {!row.is_protected && (
                <RemoveButton
                  choice={{ name: row.name, title: row.title || row.name, packageId: null, action: 'remove_software', version: '' }}
                  current={chosen.get(row.name.toLowerCase())}
                  found={found}
                  isFull={isFull}
                  onToggle={onToggle}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
