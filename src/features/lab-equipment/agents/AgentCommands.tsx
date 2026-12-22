import { useMemo, useState, type ReactNode } from 'react';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { Button, Input, Modal, Tabs, Tooltip } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { confirmAction, notify } from '@/shared/notifications';
import {
  ApiOutlined,
  CheckOutlined,
  CloseOutlined,
  ConsoleOutlined,
  CopyOutlined,
  FileTextOutlined,
  LockOutlined,
  LogoutOutlined,
  PoweroffOutlined,
  ReloadOutlined,
  SafetyOutlined,
  UnorderedListOutlined,
} from '@/shared/icons';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { cn } from '@/shared/lib/utils';
import { userLabel } from '@/shared/utils/userRef';
import { agentApi, agentErrorMessage, useCancelAgentCommandMutation, useGetAgentCommandQuery, useGetAgentCommandsQuery } from './agentApi';
import { formatCountdown } from './agentModel';
import {
  ACTION_GROUPS,
  COMMAND_ACTIONS,
  SHELL_OPTIONS,
  commandLineSummary,
  commandOutput,
  commandStatus,
  commandSteps,
  dueAt,
  exitCodeOf,
  formatDelay,
  formatDuration,
  hasViewableResult,
  isCancellable,
  logResult,
  openCommand,
  processResult,
  restartErrorText,
  type AgentCommand,
  type CommandAction,
  type ProcessRow,
} from './commandModel';
import { CommandDialog } from './CommandDialog';
import { useCountdown } from './useCountdown';
import styles from './ComputingAgent.module.css';

dayjs.extend(relativeTime);

/** Commands have no WebSocket event yet, so the list polls while one is running. */
const COMMAND_POLL_MS = 3000;
const HISTORY_ROWS = 5;

const ICONS: Record<CommandAction, ReactNode> = {
  restart: <ReloadOutlined />,
  shutdown: <PoweroffOutlined />,
  logoff: <LogoutOutlined />,
  lock: <LockOutlined />,
  run_command: <ConsoleOutlined />,
  list_processes: <UnorderedListOutlined />,
  collect_logs: <FileTextOutlined />,
  restart_agent: <ApiOutlined />,
};

/**
 * The commands of one active agent. Reads the cached list first (no subscription) to decide whether
 * the subscription polls, so polling stops on its own once the last command finishes.
 */
function useAgentCommands(agentId: number) {
  const args = { agentId };
  const cached = agentApi.endpoints.getAgentCommands.useQueryState(args);
  const running = openCommand(cached.data?.data ?? []);
  const query = useGetAgentCommandsQuery(args, { pollingInterval: running ? COMMAND_POLL_MS : 0 });
  return { commands: query.data?.data ?? [], running: openCommand(query.data?.data ?? []), refetch: query.refetch };
}

const Ago = ({ value }: { value: string }) => (
  <Tooltip title={dayjs(value).format('DD MMM YYYY, HH:mm:ss')}><span>{dayjs(value).fromNow()}</span></Tooltip>
);

/** One line that says what a command did: its label, and the command line or the warning delay. */
function CommandSummary({ command }: { command: AgentCommand }) {
  if (command.action.value === 'run_command') {
    const shell = SHELL_OPTIONS.find((row) => row.value === command.params.shell)?.label ?? 'Command Prompt';
    return (
      <span className={styles.summary}>
        <span className={styles.summaryLabel}>{shell}</span>
        <code className={styles.summaryCode} title={command.params.command_line}>{commandLineSummary(command.params.command_line)}</code>
      </span>
    );
  }
  const delay = formatDelay(command.params.delay_seconds);
  return (
    <span className={styles.summary}>
      <span className={styles.summaryLabel}>{command.action.label}</span>
      {delay && <span className={styles.muted}>{delay} warning</span>}
      {command.params.lines !== undefined && <span className={styles.muted}>{command.params.lines} lines</span>}
    </span>
  );
}

/**
 * "Remote actions" in the agent dialog: the actions grouped by what they touch, the running command as a
 * step tracker, and recent commands. One command runs at a time (the backend allows one open per agent).
 */
export function RemoteActions({ agentId, computerLabel }: { agentId: number; computerLabel: string }) {
  const { commands, running, refetch } = useAgentCommands(agentId);
  const [cancelCommand, cancelState] = useCancelAgentCommandMutation();
  const [action, setAction] = useState<CommandAction | null>(null);
  const [viewing, setViewing] = useState<AgentCommand | null>(null);
  const [showAll, setShowAll] = useState(false);

  const cancel = (command: AgentCommand) => {
    confirmAction({
      title: `Cancel this ${command.action.label.toLowerCase()}?`,
      description: 'The agent has not accepted it yet, so nothing happens on the computer.',
      confirmText: 'Cancel command',
      cancelText: 'Keep it',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await cancelCommand({ agentId, commandId: command.id }).unwrap();
          notify.success('Command cancelled');
        } catch (error) {
          notify.error('Unable to cancel the command', {
            description: restartErrorText(error) ?? agentErrorMessage(error, 'Please try again.'),
          });
          refetch();
        }
      },
    });
  };

  const finished = commands.filter((command) => command.id !== running?.id);
  const rows = showAll ? finished : finished.slice(0, HISTORY_ROWS);

  return (
    <section aria-label="Remote actions" className={styles.remote}>
      <div className={styles.remoteHead}>
        <h4 className={styles.sectionTitle}>Remote actions</h4>
        <Tooltip title="Every command is signed by the server, checked by the agent and kept with who sent it.">
          <span className={styles.remoteNote}><SafetyOutlined /> Signed and logged</span>
        </Tooltip>
      </div>

      {running && <CommandTracker command={running} cancelling={cancelState.isLoading} onCancel={() => cancel(running)} />}

      <div className={styles.actionGroups}>
        {ACTION_GROUPS.map((group) => (
          <div key={group.value} role="group" aria-label={group.label} className={styles.actionGroup}>
            <div className={styles.actionGroupHead}>
              <span>{group.label}</span>
              <span className={styles.actionGroupHint}>{group.hint}</span>
            </div>
            {COMMAND_ACTIONS.filter((info) => info.group === group.value).map((info) => (
              <button
                key={info.value}
                type="button"
                aria-label={info.label}
                title={running ? 'A command is still running on this computer.' : undefined}
                className={cn(styles.actionTile, info.value === 'shutdown' && styles.actionTileDanger)}
                disabled={Boolean(running)}
                onClick={() => setAction(info.value)}
              >
                <span className={styles.actionIcon} aria-hidden="true">{ICONS[info.value]}</span>
                <span className={styles.actionText}>
                  <span className={styles.actionLabel}>{info.label}</span>
                  <span className={styles.actionHint}>{info.hint}</span>
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>

      {finished.length > 0 && (
        <div className={styles.history}>
          <div className={styles.historyHead}>
            <span>Recent commands</span>
            {finished.length > HISTORY_ROWS && (
              <Button type="link" size="small" className={styles.inlineAction} onClick={() => setShowAll((value) => !value)}>
                {showAll ? 'Show less' : `Show all ${finished.length}`}
              </Button>
            )}
          </div>
          <Table<AgentCommand>
            size="small"
            rowKey="id"
            aria-label="Recent commands"
            className={styles.historyTable}
            dataSource={rows}
            pagination={false}
            columns={[
              {
                title: 'Status',
                key: 'status',
                width: 132,
                render: (_: unknown, command: AgentCommand) => {
                  const shown = commandStatus(command);
                  return <StatusBadge tone={shown.tone} label={shown.label} title={shown.hint || shown.label} fit className={styles.commandBadge} />;
                },
              },
              {
                title: 'Command',
                key: 'command',
                render: (_: unknown, command: AgentCommand) => (
                  <div className={styles.historyCommand}>
                    <CommandSummary command={command} />
                    <HistoryMeta command={command} />
                  </div>
                ),
              },
              {
                title: 'When',
                key: 'when',
                width: 112,
                render: (_: unknown, command: AgentCommand) => <span className={styles.muted}><Ago value={command.completed_at ?? command.created_at} /></span>,
              },
              {
                title: <span className="tw:sr-only">Actions</span>,
                key: 'actions',
                width: 64,
                align: 'right' as const,
                render: (_: unknown, command: AgentCommand) =>
                  hasViewableResult(command) ? (
                    <Button type="link" size="small" className={styles.inlineAction} onClick={() => setViewing(command)} aria-label={`View result of ${command.action.label}`}>
                      View
                    </Button>
                  ) : null,
              },
            ]}
          />
        </div>
      )}

      <CommandDialog agentId={agentId} computerLabel={computerLabel} action={action} onClose={() => setAction(null)} />
      <CommandResultDialog agentId={agentId} command={viewing} computerLabel={computerLabel} onClose={() => setViewing(null)} />
    </section>
  );
}

function HistoryMeta({ command }: { command: AgentCommand }) {
  const by = userLabel(command.created_by);
  const cancelledBy = userLabel(command.cancelled_by);
  const exitCode = exitCodeOf(command);
  const isTimedOut = command.result_code === 'command_timed_out';
  const problem = command.status.value !== 'succeeded' ? command.result_detail || command.result_code : '';
  const parts: ReactNode[] = [];
  if (by) parts.push(<span key="by">by {by}</span>);
  if (cancelledBy) parts.push(<span key="cancelled">cancelled by {cancelledBy}</span>);
  if (exitCode !== null) parts.push(<span key="exit">exit code {exitCode}</span>);
  if (command.is_booking_override) {
    parts.push(<Tooltip key="booking" title={command.reason}><span className={styles.metaLink}>during a booking</span></Tooltip>);
  } else if (command.reason) {
    parts.push(<Tooltip key="reason" title={command.reason}><span className={styles.metaLink}>reason given</span></Tooltip>);
  }
  if (problem && !isTimedOut) parts.push(<span key="problem">{problem}</span>);
  if (isTimedOut) parts.push(<span key="timeout">stopped at the time limit</span>);
  return <span className={styles.historyMeta}>{parts.flatMap((part, index) => (index ? [<span key={`dot${index}`} aria-hidden="true"> · </span>, part] : [part]))}</span>;
}

/** The running command as steps: Queued, Picked up, the action, the outcome. Cancel until the agent accepts it. */
function CommandTracker({ command, cancelling, onCancel }: { command: AgentCommand; cancelling: boolean; onCancel: () => void }) {
  const steps = commandSteps(command);
  const due = dueAt(command);
  const remaining = useCountdown(due ?? undefined);
  const by = userLabel(command.created_by);
  return (
    <div className={styles.tracker} role="status" aria-live="polite" aria-label="Running command">
      <div className={styles.trackerHead}>
        <span className={styles.trackerIcon} aria-hidden="true">{ICONS[command.action.value as CommandAction]}</span>
        <div className={styles.trackerText}>
          <CommandSummary command={command} />
          <span className={styles.historyMeta}>
            {by && <>by {by} · </>}queued <Ago value={command.created_at} />
          </span>
        </div>
        {isCancellable(command) && (
          <Button size="small" danger loading={cancelling} onClick={onCancel}>Cancel</Button>
        )}
      </div>
      <ol className={styles.steps}>
        {steps.map((step) => (
          <li key={step.key} className={cn(styles.step, styles[`step-${step.state}`])} aria-current={step.state === 'current' ? 'step' : undefined}>
            <span className={styles.stepDot} aria-hidden="true">
              {step.state === 'done' ? <CheckOutlined /> : step.state === 'error' ? <CloseOutlined /> : null}
            </span>
            <span className={styles.stepLabel}>
              {step.label}
              {step.key === 'acked' && step.state === 'current' && due && remaining > 0 && (
                <span className={styles.countdown}> {formatCountdown(remaining)}</span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * The log tail, the process list or the command output a command returned, fetched when opened.
 * Agent data: shown as text only.
 */
function CommandResultDialog({ agentId, command, computerLabel, onClose }: {
  agentId: number;
  command: AgentCommand | null;
  computerLabel: string;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState('');
  const detail = useGetAgentCommandQuery({ agentId, commandId: command?.id ?? '' }, { skip: !command });
  const result = detail.currentData?.data.result;
  const action = command?.action.value;
  const log = useMemo(() => (action === 'collect_logs' ? logResult(result) : null), [action, result]);
  const processes = useMemo(() => (action === 'list_processes' ? processResult(result) : null), [action, result]);
  const output = useMemo(() => (action === 'run_command' ? commandOutput(result) : null), [action, result]);
  const query = filter.trim().toLowerCase();
  const rows = useMemo(
    () => (processes?.processes ?? []).filter((row) => !query || row.name.toLowerCase().includes(query) || row.user.toLowerCase().includes(query)),
    [processes, query],
  );
  const lines = useMemo(
    () => (log?.lines ?? []).filter((line) => !query || line.toLowerCase().includes(query)),
    [log, query],
  );
  const collected = command?.completed_at ? dayjs(command.completed_at).format('DD MMM YYYY, HH:mm') : '';
  const close = () => { setFilter(''); onClose(); };

  return (
    <Modal
      open={Boolean(command)}
      title={command ? `${command.action.value === 'run_command' ? 'Command output' : command.action.label}: ${computerLabel}` : ''}
      width={action === 'run_command' ? 860 : action === 'list_processes' ? 820 : 900}
      footer={null}
      onCancel={close}
      destroyOnHidden
    >
      {command && output && <CommandOutputView command={command} output={output} />}
      {!log && !processes && !output && (
        <ResultState
          loading={detail.isFetching}
          error={detail.isError ? agentErrorMessage(detail.error, 'Unable to load the result.') : null}
          onRetry={() => void detail.refetch()}
        />
      )}
      {(log || processes) && (
        <div className={styles.resultBar}>
          <Input.Search
            allowClear
            placeholder={processes ? 'Filter by name or user' : 'Filter lines'}
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            className={styles.resultFilter}
          />
          <span className={styles.muted}>
            {processes ? `${rows.length} of ${processes.processes.length} processes` : `${lines.length} of ${log?.lines.length ?? 0} lines`}
            {collected && ` · collected ${collected}`}
            {(processes?.isTruncated || log?.isTruncated) && ' · shortened by the agent'}
          </span>
        </div>
      )}
      {log && (
        <pre className={styles.logView} aria-label="Agent log">{lines.join('\n') || 'No lines.'}</pre>
      )}
      {processes && (
        <Table<ProcessRow>
          size="small"
          rowKey="pid"
          dataSource={rows}
          pagination={{ pageSize: 15, size: 'small', showSizeChanger: false }}
          columns={[
            { title: 'Name', dataIndex: 'name', sorter: (a, b) => a.name.localeCompare(b.name) },
            { title: 'PID', dataIndex: 'pid', align: 'right', sorter: (a, b) => a.pid - b.pid },
            { title: 'User', dataIndex: 'user', render: (value: string) => value || '—' },
            { title: 'CPU %', dataIndex: 'cpuPercent', align: 'right', sorter: (a, b) => a.cpuPercent - b.cpuPercent, render: (value: number) => value.toFixed(1) },
            { title: 'Memory (MB)', dataIndex: 'memoryMb', align: 'right', sorter: (a, b) => a.memoryMb - b.memoryMb, render: (value: number) => value.toFixed(1) },
            { title: 'Started', dataIndex: 'startedAt', render: (value: string | null) => (value ? dayjs(value).format('DD MMM, HH:mm') : '—') },
          ]}
        />
      )}
    </Modal>
  );
}

/** Before a result is shown: loading, failed to load, or cleared by the server since the list was read. */
function ResultState({ loading, error, onRetry }: { loading: boolean; error: string | null; onRetry: () => void }) {
  if (loading) return <p role="status" className={styles.muted}>Loading the result…</p>;
  if (!error) return <p className={styles.muted}>This result is no longer kept.</p>;
  return (
    <div role="alert" className={styles.resultBar}>
      <span>{error}</span>
      <Button size="small" onClick={onRetry}>Try again</Button>
    </div>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      notify.success('Copied');
    } catch {
      notify.error('Unable to copy');
    }
  };
  return <Button size="small" type="text" icon={<CopyOutlined />} onClick={() => void copy()} aria-label={label}>Copy</Button>;
}

function CommandOutputView({ command, output }: { command: AgentCommand; output: NonNullable<ReturnType<typeof commandOutput>> }) {
  const shell = SHELL_OPTIONS.find((row) => row.value === command.params.shell)?.label ?? 'Command Prompt';
  const prompt = command.params.shell === 'powershell' ? 'PS>' : '>';
  const exit = output.isTimedOut
    ? { tone: 'danger' as const, label: 'Stopped at time limit' }
    : output.exitCode === 0
      ? { tone: 'success' as const, label: 'Exit code 0' }
      : { tone: 'danger' as const, label: `Exit code ${output.exitCode ?? '?'}` };
  const terminal = (text: string, name: string, empty: string) => (
    <div className={styles.terminalWrap}>
      <div className={styles.terminalBar}><CopyButton text={text} label={`Copy ${name}`} /></div>
      <pre className={styles.terminal} aria-label={name}>{text || empty}</pre>
    </div>
  );
  return (
    <div className={styles.output}>
      <div className={styles.outputMeta}>
        <StatusBadge tone={exit.tone} label={exit.label} fit />
        <span className={styles.muted}>{shell} · as SYSTEM · {formatDuration(output.durationMs)}</span>
        {command.completed_at && <span className={styles.muted}>· {dayjs(command.completed_at).format('DD MMM YYYY, HH:mm:ss')}</span>}
        {output.isTruncated && <span className={styles.muted}>· shortened by the agent</span>}
      </div>
      <div className={styles.outputCommand}>
        <span className={styles.prompt} aria-hidden="true">{prompt}</span>
        <code aria-label="Command line">{command.params.command_line}</code>
      </div>
      {command.reason && <p className={styles.outputReason}><span className={styles.muted}>Reason:</span> {command.reason}{userLabel(command.created_by) && <span className={styles.muted}> · {userLabel(command.created_by)}</span>}</p>}
      <Tabs
        size="small"
        items={[
          { key: 'stdout', label: 'Output', children: terminal(output.stdout, 'Output', 'No output.') },
          {
            key: 'stderr',
            label: output.stderr ? <span>Errors <span className={styles.errorCount}>{output.stderr.split(/\r?\n/).filter(Boolean).length}</span></span> : 'Errors',
            children: terminal(output.stderr, 'Errors', 'No errors.'),
          },
        ]}
      />
    </div>
  );
}
