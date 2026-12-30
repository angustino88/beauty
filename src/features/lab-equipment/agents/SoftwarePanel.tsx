import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Input, Tooltip, type ColumnsType } from '@/components/ui/controls';
import tableStyles from '@/components/tables/AppTable.module.css';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { Table } from '@/components/tables/Table';
import type { InstalledPackageRead } from '@/shared/api/generated/api';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { DownloadOutlined } from '@/shared/icons';
import { InlineAlert } from '@/shared/notifications';
import { cn } from '@/shared/lib/utils';
import { countLabel } from '@/shared/utils/countLabel';
import { agentApi, useGetAgentSoftwareQuery } from './agentApi';
import { Ago, CommandHistoryTable, CommandResultDialog, CommandTracker } from './AgentCommands';
import { isSoftwareAction, type AgentCommand } from './commandModel';
import { SoftwareDialog } from './SoftwareDialog';
import { catalogProblem, isListBehind, notReadyText, type SoftwareTask } from './softwareModel';
import { COMMAND_POLL_MS, useAgentCommands, useCancelCommand } from './useAgentCommands';
import styles from './ComputingAgent.module.css';

const PAGE_ROWS = 10;
const HISTORY_ROWS = 3;

/** The installed list of one agent, asked for again after a job until the agent has sent the new one. */
function useInstalledSoftware(agentId: number, commands: readonly AgentCommand[]) {
  const cached = agentApi.endpoints.getAgentSoftware.useQueryState({ agentId });
  const behind = isListBehind(commands, cached.data?.data.reported_at, cached.fulfilledTimeStamp ?? 0);
  const query = useGetAgentSoftwareQuery({ agentId }, { pollingInterval: behind ? COMMAND_POLL_MS : 0, refetchOnMountOrArgChange: true });
  return { ...query, behind };
}

/**
 * The Software tab of one computer: what is installed, what has an update, and install, change version and remove.
 * One job runs at a time, because the backend allows one open command per agent.
 */
export function SoftwarePanel({ agentId, computerLabel, onLeave }: {
  agentId: number;
  computerLabel: string;
  /** The person goes to the job list: close the dialog, which stays open when it was opened from that page. */
  onLeave: () => void;
}) {
  const { commands, running, refetch: refetchCommands } = useAgentCommands(agentId);
  const { cancel, isCancelling } = useCancelCommand(refetchCommands);
  const software = useInstalledSoftware(agentId, commands);
  const [task, setTask] = useState<SoftwareTask | null>(null);
  const [viewing, setViewing] = useState<AgentCommand | null>(null);
  const [filter, setFilter] = useState('');

  const data = software.data?.data;
  if (!data) {
    return software.isError
      ? <LoadError what="the software of this computer" error={software.error} onRetry={() => void software.refetch()} />
      : <TableSkeleton rows={5} columns={4} label="Loading software" />;
  }

  const catalog = catalogProblem(data.catalog);
  const notReady = data.not_ready_reason ? notReadyText(data.not_ready_reason) : null;
  const blocked = running
    ? 'A command is still running on this computer.'
    : !data.reported_at || notReady ? 'This computer cannot install software yet.' : '';
  const installBlocked = blocked || (data.catalog.is_configured ? '' : 'The software repository is not connected yet.');
  const query = filter.trim().toLowerCase();
  const rows = data.packages.filter((row) => !query || row.name.toLowerCase().includes(query) || row.title.toLowerCase().includes(query));
  const updates = data.packages.filter((row) => row.has_update && !row.is_protected).length;
  const jobs = commands.filter((row) => isSoftwareAction(row.action.value) && row.id !== running?.id).slice(0, HISTORY_ROWS);

  return (
    <section aria-label="Software" className={styles.remote}>
      <div className={styles.softwareHead}>
        <span className={styles.muted} role="status">
          {data.reported_at && (
            <>
              {countLabel(data.packages.length, 'package')}
              {updates > 0 && ` · ${countLabel(updates, 'update')} available`}
              {' · '}
              {software.behind ? 'updating the list…' : <>reported <Ago value={data.reported_at} /></>}
            </>
          )}
        </span>
        <Tooltip title={installBlocked || undefined}>
          <span>
            <Button type="primary" icon={<DownloadOutlined />} disabled={Boolean(installBlocked)} onClick={() => setTask({ kind: 'install' })}>
              Install software
            </Button>
          </span>
        </Tooltip>
      </div>

      {software.isError && <StaleDataAlert what="the software of this computer" onRetry={() => void software.refetch()} />}
      {!data.reported_at && (
        <InlineAlert
          variant="info"
          title="This computer has not reported its software yet"
          description="The agent sends the list when it starts. If nothing appears, the agent needs a newer version."
        />
      )}
      {notReady && <InlineAlert variant="warning" title={notReady.title} description={notReady.description} />}
      {catalog && <InlineAlert variant={data.catalog.is_configured ? 'warning' : 'info'} title={catalog.title} description={catalog.description} />}

      {running && <CommandTracker command={running} cancelling={isCancelling} onCancel={() => cancel(agentId, running)} />}

      {data.reported_at && (
        <>
          {data.packages.length > PAGE_ROWS && (
            <Input.Search
              allowClear
              aria-label="Filter installed software"
              placeholder="Filter by name"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              className={styles.resultFilter}
            />
          )}
          <Table<InstalledPackageRead>
            size="small"
            rowKey="name"
            aria-label="Installed software"
            className={cn(styles.historyTable, tableStyles.stackOnPhone)}
            dataSource={rows}
            pagination={rows.length > PAGE_ROWS ? { pageSize: PAGE_ROWS, size: 'small', showSizeChanger: false } : false}
            locale={{
              emptyText: query ? (
                <TableEmpty
                  title="No matching software"
                  description="Try another name, or clear the filter."
                  action={<Button onClick={() => setFilter('')}>Clear filter</Button>}
                />
              ) : (
                <TableEmpty title="No packages yet" description="Software installed by hand is not listed here, only packages." />
              ),
            }}
            columns={stackOnPhone([
              {
                title: 'Package',
                key: 'name',
                render: (_: unknown, row: InstalledPackageRead) => (
                  <div className={styles.historyCommand}>
                    <span className={styles.summaryLabel}>{row.title || row.name}</span>
                    {row.title && row.title !== row.name && <span className={styles.historyMeta}>{row.name}</span>}
                  </div>
                ),
              },
              {
                title: 'Installed',
                key: 'version',
                width: 120,
                render: (_: unknown, row: InstalledPackageRead) => <span className={styles.mono}>{row.version}</span>,
              },
              {
                title: 'Available',
                key: 'latest',
                width: 170,
                render: (_: unknown, row: InstalledPackageRead) =>
                  row.is_protected ? <span className={styles.muted}>Cannot be changed here</span>
                    : !row.latest_version ? <span className={styles.muted}>Not in the repository</span>
                      : row.has_update ? <StatusBadge tone="info" label={`${row.latest_version} available`} fit />
                        : <span className={styles.muted}>Up to date</span>,
              },
              {
                title: <span className="tw:sr-only">Actions</span>,
                mobileLabel: '',
                key: 'actions',
                width: 190,
                align: 'right' as const,
                render: (_: unknown, row: InstalledPackageRead) =>
                  row.is_protected ? null : <PackageActions row={row} installBlocked={installBlocked} blocked={blocked} onTask={setTask} />,
              },
            ] as ColumnsType<InstalledPackageRead>)}
          />
        </>
      )}

      {jobs.length > 0 && (
        <div className={styles.history}>
          <div className={styles.historyHead}>
            <span>Recent software jobs</span>
            <Link to={`/software-jobs?${new URLSearchParams({ agent: String(agentId), computer: computerLabel })}`} onClick={onLeave}>
              All jobs of this computer
            </Link>
          </div>
          <CommandHistoryTable label="Recent software jobs" commands={jobs} onView={setViewing} />
        </div>
      )}

      {task && (
        <SoftwareDialog agentId={agentId} computerLabel={computerLabel} task={task} installed={data.packages} onClose={() => setTask(null)} />
      )}
      <CommandResultDialog agentId={agentId} command={viewing} computerLabel={computerLabel} onClose={() => setViewing(null)} />
    </section>
  );
}

function PackageActions({ row, installBlocked, blocked, onTask }: {
  row: InstalledPackageRead;
  installBlocked: string;
  blocked: string;
  onTask: (task: SoftwareTask) => void;
}) {
  const { package_id: packageId, name, version: installed, latest_version: latest } = row;
  return (
    <span className={styles.packageActions}>
      {packageId !== null && (
        <Button
          type="link"
          size="small"
          className={styles.inlineAction}
          disabled={Boolean(installBlocked)}
          title={installBlocked || undefined}
          aria-label={row.has_update ? `Update ${name}` : `Change version of ${name}`}
          onClick={() => onTask({ kind: 'change', name, installed, packageId, version: row.has_update && latest ? latest : undefined })}
        >
          {row.has_update ? 'Update' : 'Change version'}
        </Button>
      )}
      <Button
        type="link"
        size="small"
        danger
        className={styles.inlineAction}
        disabled={Boolean(blocked)}
        title={blocked || undefined}
        aria-label={`Remove ${name}`}
        onClick={() => onTask({ kind: 'remove', name, installed })}
      >
        Remove
      </Button>
    </span>
  );
}
