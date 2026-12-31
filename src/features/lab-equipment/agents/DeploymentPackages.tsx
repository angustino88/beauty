import { useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button, Input, Segmented, Select, type ColumnsType } from '@/components/ui/controls';
import tableStyles from '@/components/tables/AppTable.module.css';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { Table } from '@/components/tables/Table';
import type { ComparedPackageRead, SoftwareComputerRead } from '@/shared/api/generated/api';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { CloseOutlined } from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import { notify } from '@/shared/notifications';
import { countLabel } from '@/shared/utils/countLabel';
import { formatDate } from '@/shared/utils/formatDate';
import { agentErrorMessage, useGetAgentSoftwareQuery, useGetSoftwarePackageQuery, useGetSoftwarePackagesQuery } from './agentApi';
import { BATCH_LIMITS, installNewest, type SoftwareChoice, type SoftwarePresence } from './softwareModel';
import { PackageLetter, PackageName } from './SoftwareParts';
import { scrollWidth } from './tableWidth';
import styles from './Software.module.css';

const PAGE_SIZE = 10;
const REMOVE = '__remove__';
type Filter = 'all' | SoftwarePresence;

/** The first step: tick packages. A ticked one gets its newest version, which the summary can change. */
export function DeploymentPackages({ choices, single, onChange }: {
  choices: readonly SoftwareChoice[];
  /** Set when exactly one computer is chosen: then what it has beside the repository can be removed too. */
  single: SoftwareComputerRead | null;
  onChange: (choices: SoftwareChoice[]) => void;
}) {
  const [text, setText] = useState('');
  const search = useDebouncedValue(text.trim(), 300);
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(1);
  const agentIds = single ? [single.agent_id] : undefined;
  const { data, currentData, error, isFetching, refetch } = useGetSoftwarePackagesQuery(
    { agentIds, presence: filter === 'all' ? undefined : filter, search, page, pageSize: PAGE_SIZE },
    { refetchOnMountOrArgChange: true },
  );
  const rows = data?.data ?? [];
  const has = (name: string) => choices.some((row) => row.name.toLowerCase() === name.toLowerCase());

  const select = (keys: readonly React.Key[]) => {
    const kept = choices.filter((choice) => !rows.some((row) => row.name.toLowerCase() === choice.name.toLowerCase() && !keys.includes(row.id)));
    const next = [...kept, ...rows.filter((row) => keys.includes(row.id) && !has(row.name)).map(installNewest)];
    if (next.length > BATCH_LIMITS.packages) notify.info(`At most ${BATCH_LIMITS.packages} packages in one deployment`);
    onChange(next.slice(0, BATCH_LIMITS.packages));
  };
  const clear = () => { setText(''); setFilter('all'); setPage(1); };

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
    single ? {
      title: `On ${single.equipment.name}`,
      key: 'now',
      width: 170,
      render: (_: unknown, row: ComparedPackageRead) => (row.computers[0] ? <span className={styles.version}>{row.computers[0].version}</span> : <span className={styles.muted}>Not installed</span>),
    } : {
      title: 'Installed on',
      key: 'installed',
      width: 190,
      render: (_: unknown, row: ComparedPackageRead) => (
        <span className={styles.installed}>
          {row.installed_count ? countLabel(row.installed_count, 'computer') : <span className={styles.muted}>No computer</span>}
          {row.outdated_count > 0 && <StatusBadge tone="warning" label={`${row.outdated_count} outdated`} fit />}
        </span>
      ),
    },
  ] as ColumnsType<ComparedPackageRead>);

  return (
    <section className={cn(styles.card, styles.packages)} aria-label="Choose software">
      <div className={styles.toolbar}>
        <h2 className={styles.cardTitle}>Choose software</h2>
        <Segmented<Filter>
          aria-label="Show"
          className={styles.filter}
          value={filter}
          options={[
            { value: 'all', label: 'All' }, { value: 'installed', label: 'Installed' }, { value: 'update_available', label: 'Updates' }, { value: 'not_installed', label: 'Not installed' },
          ]}
          onChange={(value) => { setFilter(value); setPage(1); }}
        />
        <Input.Search allowClear aria-label="Search software" placeholder="Search software" className={styles.search} value={text} onChange={(event) => { setText(event.target.value); setPage(1); }} />
      </div>
      {Boolean(error) && !isFetching && rows.length > 0 && <StaleDataAlert what="the software" onRetry={() => void refetch()} />}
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
          selectedRowKeys: rows.filter((row) => has(row.name)).map((row) => row.id),
          onChange: select,
          getCheckboxProps: (row) => ({ 'aria-label': `Choose ${row.title || row.name}` }),
        }}
        pagination={{ current: page, pageSize: PAGE_SIZE, total: data?.meta.pagination.count ?? 0, onChange: setPage, showSizeChanger: false, hideOnSinglePage: true }}
        locale={{
          emptyText: isFetching && !data ? <TableSkeleton rows={8} columns={4} label="Loading software" /> : error ? (
            <LoadError what="the software" error={error} onRetry={() => void refetch()} />
          ) : filter !== 'all' || search ? (
            <TableEmpty title="No matching software" description="Try another name, or clear the filters." action={<Button onClick={clear}>Clear filters</Button>} />
          ) : (
            <TableEmpty title="No software yet" description="The software repository has no packages, or the server has not read it yet." />
          ),
        }}
      />
      {single && <OtherPackages computer={single} search={search} choices={choices} onChange={onChange} />}
    </section>
  );
}

/** What one computer has that is not in the repository: it can only be removed. */
function OtherPackages({ computer, search, choices, onChange }: {
  computer: SoftwareComputerRead;
  search: string;
  choices: readonly SoftwareChoice[];
  onChange: (choices: SoftwareChoice[]) => void;
}) {
  const { currentData } = useGetAgentSoftwareQuery({ agentId: computer.agent_id }, { refetchOnMountOrArgChange: true });
  const query = search.toLowerCase();
  const rows = (currentData?.data.packages ?? []).filter((row) => row.package_id === null && !row.is_protected && `${row.name} ${row.title}`.toLowerCase().includes(query));
  if (rows.length === 0) return null;
  return (
    <div className={styles.others}>
      <h2 className={styles.othersTitle}>{countLabel(rows.length, 'other package')} on {computer.equipment.name}</h2>
      <ul aria-label="Other packages">
        {rows.map((row) => {
          const title = row.title || row.name;
          const isChosen = choices.some((choice) => choice.name.toLowerCase() === row.name.toLowerCase());
          return (
            <li key={row.name}>
              <PackageName name={row.name} title={row.title} detail="Not in the software repository" />
              <span className={styles.version}>{row.version}</span>
              <Button
                size="small"
                danger={!isChosen}
                aria-label={isChosen ? `Keep ${title}` : `Remove ${title}`}
                disabled={!isChosen && choices.length >= BATCH_LIMITS.packages}
                onClick={() => onChange(isChosen
                  ? choices.filter((choice) => choice.name.toLowerCase() !== row.name.toLowerCase())
                  : [...choices, { name: row.name, title, packageId: null, action: 'remove_software', version: '' }])}
              >
                {isChosen ? 'Keep' : 'Remove'}
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** One chosen package with what happens to it. Its versions load when the list is opened. */
export function ChosenPackage({ choice, onChange }: { choice: SoftwareChoice; onChange: (choice: SoftwareChoice | null) => void }) {
  const [isOpened, setIsOpened] = useState(false);
  const detail = useGetSoftwarePackageQuery(isOpened && choice.packageId !== null ? { packageId: choice.packageId } : skipToken);
  const isRemoval = choice.action === 'remove_software';
  const versions = detail.currentData?.data.versions
    ?? (choice.version ? [{ version: choice.version, published_at: null, is_prerelease: false, is_installable: true }] : []);
  const options = [
    ...versions.map((row) => ({
      value: row.version,
      label: [`Install ${row.version}`, row.published_at ? formatDate(row.published_at) : '', row.is_prerelease ? 'pre-release' : '', row.is_installable ? '' : 'cannot be installed']
        .filter(Boolean).join(' · '),
      disabled: !row.is_installable,
    })),
    { value: REMOVE, label: 'Remove', disabled: false },
  ];
  return (
    <div className={styles.chosenPackage}>
      <PackageLetter title={choice.title} />
      <div className={styles.packageText}>
        <span className={styles.name}>{choice.title}</span>
        {choice.packageId === null ? <span className={styles.meta}>Remove</span> : (
          <Select<string>
            size="small"
            aria-label={`What to do with ${choice.title}`}
            popupMatchSelectWidth={false}
            loading={detail.isFetching}
            labelRender={() => (isRemoval ? 'Remove' : `Install ${choice.version}`)}
            value={isRemoval ? REMOVE : choice.version}
            options={options}
            onOpenChange={(open) => { if (open) setIsOpened(true); }}
            onChange={(value) => onChange(value === REMOVE ? { ...choice, action: 'remove_software' } : { ...choice, action: 'install_software', version: value })}
          />
        )}
        {detail.isError && <span className={styles.error}>{agentErrorMessage(detail.error, 'Unable to load the versions.')}</span>}
      </div>
      <button type="button" className={styles.takeOut} aria-label={`Take ${choice.title} out`} onClick={() => onChange(null)}><CloseOutlined /></button>
    </div>
  );
}
