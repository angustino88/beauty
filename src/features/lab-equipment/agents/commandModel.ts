/**
 * Pure helpers for remote agent commands (`/api/agents/{id}/commands`, backend
 * `core/agents/features/commands/docs/spec.md`). No React or API imports, so it runs under `node --test`.
 * Actions are typed: the agent runs built-in code, chosen by name, with the parameters checked here and on
 * the server. The one exception is `run_command` (owner decision D13): a cmd or PowerShell command line run
 * once as SYSTEM, with a reason always.
 */

import type { AgentTone } from './agentModel.ts';

interface Choice { value: string; label: string }
interface UserReference { id: number; username: string; display_name: string }

/**
 * One command as the command list returns it. The envelope and signature are never sent to the web app.
 * What the command returned can be 256 KB, so the list only says whether there is something to fetch.
 */
export interface AgentCommand {
  id: string;
  action: Choice;
  status: Choice;
  params: CommandParams;
  is_booking_override: boolean;
  reason: string;
  created_by: UserReference | null;
  cancelled_by: UserReference | null;
  created_at: string;
  expires_at: string;
  dispatched_at: string | null;
  acked_at: string | null;
  completed_at: string | null;
  result_code: string;
  result_detail: string;
  has_result: boolean;
}

/** One command with what it returned. Written by the agent: parse `result` with the helpers below. */
export interface AgentCommandDetail extends AgentCommand { result: unknown }

export type CommandShell = 'cmd' | 'powershell';

export interface CommandParams {
  delay_seconds?: number;
  notify_message?: string;
  lines?: number;
  shell?: CommandShell;
  command_line?: string;
  timeout_seconds?: number;
  package_name?: string;
  version?: string;
}

export interface AgentCommandListResponse { data: AgentCommand[] }
export interface AgentCommandResponse { data: AgentCommandDetail }

/** One command as the list over all computers returns it (`GET /api/agent-commands`). */
export interface AgentCommandOverview extends AgentCommand {
  agent_id: number;
  equipment: { id: number; name: string };
}

/** The actions offered as tiles under Remote actions. */
export type RemoteAction =
  | 'restart'
  | 'shutdown'
  | 'logoff'
  | 'lock'
  | 'restart_agent'
  | 'collect_logs'
  | 'list_processes'
  | 'run_command';

/** Sent from the Software tab; see `softwareModel.ts`. */
export type SoftwareAction = 'install_software' | 'remove_software';

export type CommandAction = RemoteAction | SoftwareAction;

export type ActionGroup = 'power' | 'session' | 'diagnostics';

export const ACTION_GROUPS: readonly { value: ActionGroup; label: string; hint: string }[] = [
  { value: 'power', label: 'Power', hint: 'Warns the user first' },
  { value: 'session', label: 'Session', hint: 'Acts on the signed-in user' },
  { value: 'diagnostics', label: 'Diagnostics', hint: 'Leaves the user alone' },
];

export interface ActionInfo {
  value: CommandAction;
  label: string;
  /** Shown in the menu under the label. */
  hint: string;
  /** Refused during an in-progress booking unless overridden with a reason. */
  affectsUser: boolean;
  reasonRequired: boolean;
  /** Takes a warning delay and a message to the signed-in user. */
  warns: boolean;
  returnsResult: boolean;
  /** "Restarting", "Shutting down": the reboot_pending status for this action. */
  runningLabel?: string;
}

/** Same rules as the backend's `ACTION_RULES`. */
export const COMMAND_ACTIONS: readonly (ActionInfo & { value: RemoteAction; group: ActionGroup })[] = [
  { value: 'restart', group: 'power', label: 'Restart', hint: 'Warning, then restart', affectsUser: true, reasonRequired: false, warns: true, returnsResult: false, runningLabel: 'Restarting' },
  { value: 'shutdown', group: 'power', label: 'Shut down', hint: 'No remote power-on', affectsUser: true, reasonRequired: true, warns: true, returnsResult: false, runningLabel: 'Shutting down' },
  { value: 'logoff', group: 'session', label: 'Log off user', hint: 'Warning, then sign out', affectsUser: true, reasonRequired: false, warns: true, returnsResult: false },
  { value: 'lock', group: 'session', label: 'Lock screen', hint: 'Programs keep running', affectsUser: true, reasonRequired: false, warns: false, returnsResult: false },
  { value: 'run_command', group: 'diagnostics', label: 'Command prompt', hint: 'Runs as SYSTEM', affectsUser: false, reasonRequired: true, warns: false, returnsResult: true },
  { value: 'list_processes', group: 'diagnostics', label: 'List processes', hint: 'Like Task Manager', affectsUser: false, reasonRequired: false, warns: false, returnsResult: true },
  { value: 'collect_logs', group: 'diagnostics', label: 'Get agent log', hint: 'Last lines of its log', affectsUser: false, reasonRequired: false, warns: false, returnsResult: true },
  { value: 'restart_agent', group: 'diagnostics', label: 'Restart agent', hint: 'Only the LabMango service', affectsUser: false, reasonRequired: false, warns: false, returnsResult: false },
];

/** Same rules as the backend's `ACTION_RULES`. An installer can restart or close programs, so both affect the user. */
export const SOFTWARE_ACTIONS: readonly (ActionInfo & { value: SoftwareAction })[] = [
  { value: 'install_software', label: 'Install software', hint: 'From the software repository', affectsUser: true, reasonRequired: false, warns: false, returnsResult: true },
  { value: 'remove_software', label: 'Remove software', hint: 'Uninstalls one package', affectsUser: true, reasonRequired: false, warns: false, returnsResult: true },
];

export function actionInfo(action: string): ActionInfo | undefined {
  return [...COMMAND_ACTIONS, ...SOFTWARE_ACTIONS].find((row) => row.value === action);
}

export function isSoftwareAction(action: string): action is SoftwareAction {
  return SOFTWARE_ACTIONS.some((row) => row.value === action);
}

export interface CommandRequest {
  action: CommandAction;
  params?: CommandParams;
  ttl_seconds: number;
  is_booking_override?: boolean;
  reason?: string;
}


/** Same limits as the backend's `contracts.py`. */
export const RESTART_LIMITS = {
  defaultDelay: 30,
  defaultTtl: 300,
  notifyMessage: 200,
  reason: 500,
  defaultLines: 500,
  maxLines: 5000,
  commandLine: 8000,
  defaultTimeout: 60,
} as const;

export const SHELL_OPTIONS: readonly { value: CommandShell; label: string }[] = [
  { value: 'cmd', label: 'Command Prompt' },
  { value: 'powershell', label: 'PowerShell' },
];

export const TIMEOUT_OPTIONS = [
  { value: 15, label: '15 seconds' },
  { value: 60, label: '1 minute' },
  { value: 180, label: '3 minutes' },
  { value: 600, label: '10 minutes' },
];

export const LINE_OPTIONS = [
  { value: 100, label: '100 lines' },
  { value: 500, label: '500 lines' },
  { value: 2000, label: '2,000 lines' },
  { value: 5000, label: '5,000 lines' },
];

export const DELAY_OPTIONS = [
  { value: 10, label: '10 seconds' },
  { value: 30, label: '30 seconds' },
  { value: 60, label: '1 minute' },
  { value: 120, label: '2 minutes' },
  { value: 300, label: '5 minutes' },
  { value: 600, label: '10 minutes' },
];

export const TTL_OPTIONS = [
  { value: 60, label: '1 minute' },
  { value: 300, label: '5 minutes' },
  { value: 900, label: '15 minutes' },
  { value: 1800, label: '30 minutes' },
];

const OPEN = new Set(['queued', 'dispatched', 'acked', 'reboot_pending']);
const CANCELLABLE = new Set(['queued', 'dispatched']);

const STATUS: Record<string, { tone: AgentTone; hint: string }> = {
  queued: { tone: 'info', hint: 'Waiting for the agent to pick it up at its next heartbeat.' },
  dispatched: { tone: 'info', hint: 'The agent picked it up and is checking the signature.' },
  acked: { tone: 'warning', hint: 'The agent accepted it and is carrying it out.' },
  reboot_pending: { tone: 'warning', hint: 'The computer is restarting.' },
  succeeded: { tone: 'success', hint: 'The agent carried it out and reported back.' },
  failed: { tone: 'danger', hint: 'The agent tried, and it did not work.' },
  timed_out: { tone: 'danger', hint: 'The agent did not report back in time.' },
  expired: { tone: 'neutral', hint: 'No agent picked it up in time, so it never ran.' },
  cancelled: { tone: 'neutral', hint: 'Cancelled before the agent accepted it.' },
  rejected_by_agent: { tone: 'danger', hint: 'The agent refused the command.' },
};

/** Still running: blocks a new command on the same agent (the backend allows one open command per agent). */
export function isOpenCommand(command: Pick<AgentCommand, 'status'>): boolean {
  return OPEN.has(command.status.value);
}

/** Cancel is offered only before the agent has accepted the command; after that it cannot be stopped. */
export function isCancellable(command: Pick<AgentCommand, 'status'>): boolean {
  return CANCELLABLE.has(command.status.value);
}

export function commandStatus(
  command: Pick<AgentCommand, 'status'> & Partial<Pick<AgentCommand, 'action' | 'result_code'>>,
): { label: string; tone: AgentTone; hint: string } {
  const known = STATUS[command.status.value];
  const info = command.action ? actionInfo(command.action.value) : undefined;
  if (command.status.value === 'reboot_pending' && info?.runningLabel) {
    return { label: info.runningLabel, tone: 'warning', hint: info.value === 'shutdown' ? 'The computer is shutting down.' : known?.hint ?? '' };
  }
  if (command.status.value === 'succeeded' && command.result_code === 'went_offline') {
    return { label: command.status.label, tone: 'success', hint: 'The agent stopped sending heartbeats after the warning: the computer is off.' };
  }
  return { label: command.status.label, tone: known?.tone ?? 'neutral', hint: known?.hint ?? '' };
}

/** The newest command still running, if any. */
export function openCommand<T extends Pick<AgentCommand, 'status' | 'created_at'>>(commands: readonly T[]): T | undefined {
  return [...commands].filter(isOpenCommand).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
}

export function formatDelay(seconds: number | undefined): string {
  if (seconds === undefined) return '';
  if (seconds < 60) return `${seconds} s`;
  return seconds % 60 === 0 ? `${seconds / 60} min` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}

/**
 * The request body for one action, trimmed: only the parameters the action takes, and `reason` when the
 * action needs one or the operator overrides a booking.
 */
export function commandRequest(values: {
  action: CommandAction;
  delaySeconds?: number;
  ttlSeconds: number;
  notifyMessage?: string;
  lines?: number;
  shell?: CommandShell;
  commandLine?: string;
  timeoutSeconds?: number;
  override?: boolean;
  reason?: string;
}): CommandRequest {
  const info = actionInfo(values.action);
  const body: CommandRequest = { action: values.action, ttl_seconds: values.ttlSeconds };
  if (info?.warns) {
    const message = values.notifyMessage?.trim() ?? '';
    body.params = {
      delay_seconds: values.delaySeconds ?? RESTART_LIMITS.defaultDelay,
      ...(message ? { notify_message: message } : {}),
    };
  }
  if (values.action === 'collect_logs') body.params = { lines: values.lines ?? RESTART_LIMITS.defaultLines };
  if (values.action === 'run_command') {
    // Sent exactly as typed: whitespace can matter to cmd and PowerShell.
    body.params = {
      shell: values.shell ?? 'cmd',
      command_line: values.commandLine ?? '',
      timeout_seconds: values.timeoutSeconds ?? RESTART_LIMITS.defaultTimeout,
    };
  }
  const override = Boolean(values.override && info?.affectsUser);
  if (override) body.is_booking_override = true;
  if (override || info?.reasonRequired) body.reason = values.reason?.trim() ?? '';
  return body;
}

/**
 * The Idempotency-Key for an attempt: kept while the body is the same, so a retry after a lost
 * response replays the first answer instead of queueing a second restart; new once the body changes
 * or the server refused (`isRefused`).
 */
export function replayKey(
  previous: { body: string; key: string } | null,
  body: unknown,
  newKey: () => string,
): { body: string; key: string } {
  const text = JSON.stringify(body);
  return previous && previous.body === text ? previous : { body: text, key: newKey() };
}

type UnknownRecord = Record<string, unknown>;
export const isRecord = (value: unknown): value is UnknownRecord => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The server answered with a refusal, so nothing was queued. It repeats that answer for the same key, also after the
 * reason is gone, so the next attempt needs a new one. Not for `request_in_progress`: the first attempt may still succeed.
 */
export function isRefused(error: unknown): boolean {
  if (!isRecord(error) || typeof error.status !== 'number') return false;
  return error.status >= 400 && error.status < 500 && commandErrorCode(error) !== 'request_in_progress';
}

/** `{error: {code}}` of an RTK Query error, if any. */
export function commandErrorCode(error: unknown): string | null {
  if (!isRecord(error) || !isRecord(error.data) || !isRecord(error.data.error)) return null;
  const code = error.data.error.code;
  return typeof code === 'string' ? code : null;
}

export interface BookingConflict { bookingCode: string; holder: string; endsAt: string }

/**
 * The booking that refused a restart (`409 booking_in_progress`), read from the error details
 * (`[{field, code, message}]`). Null for any other error.
 */
export function bookingConflict(error: unknown): BookingConflict | null {
  if (commandErrorCode(error) !== 'booking_in_progress') return null;
  const envelope = (error as { data: { error: UnknownRecord } }).data.error;
  const details = Array.isArray(envelope.details) ? envelope.details : [];
  const field = (name: string) => {
    const item = details.find((row) => isRecord(row) && row.field === name);
    return isRecord(item) && typeof item.message === 'string' ? item.message : '';
  };
  return { bookingCode: field('booking_code'), holder: field('holder'), endsAt: field('ends_at') };
}

/** A sentence for the errors the restart dialog explains itself; null for the rest (shown as the API message). */
export function restartErrorText(error: unknown): string | null {
  switch (commandErrorCode(error)) {
    case 'feature_unavailable': return 'Remote restart is not set up on this server yet.';
    case 'agent_not_active': return 'The agent is no longer active. Re-enroll it first.';
    case 'command_already_open': return 'A command for this computer is still running. Wait for it to finish or cancel it.';
    case 'rate_limited': return 'You have sent 20 commands in the last 10 minutes. Try again in a few minutes.';
    case 'not_cancellable': return 'The agent already accepted the command, so it can no longer be cancelled.';
    default: return null;
  }
}

// --- Results of read actions (written by the agent: validated before display) ---------------------------------

export interface LogResult { lines: string[]; isTruncated: boolean }

export function logResult(result: unknown): LogResult | null {
  if (!isRecord(result) || !Array.isArray(result.lines)) return null;
  return {
    lines: result.lines.filter((line): line is string => typeof line === 'string'),
    isTruncated: result.is_truncated === true,
  };
}

export interface ProcessRow {
  pid: number;
  name: string;
  user: string;
  cpuPercent: number;
  memoryMb: number;
  startedAt: string | null;
}

const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);
const text = (value: unknown) => (typeof value === 'string' ? value : '');

export function processResult(result: unknown): { processes: ProcessRow[]; isTruncated: boolean } | null {
  if (!isRecord(result) || !Array.isArray(result.processes)) return null;
  const processes = result.processes.filter(isRecord).map((row) => ({
    pid: num(row.pid),
    name: text(row.name),
    user: text(row.user),
    cpuPercent: num(row.cpu_percent),
    memoryMb: num(row.memory_mb),
    startedAt: typeof row.started_at === 'string' ? row.started_at : null,
  }));
  return { processes, isTruncated: result.is_truncated === true };
}

/** The command returned something this app can show. The server clears results after its retention period. */
export function hasViewableResult(command: Pick<AgentCommand, 'action' | 'has_result'>): boolean {
  return command.has_result && Boolean(actionInfo(command.action.value)?.returnsResult);
}

/** The exit code of a finished command line, from `result_code` (`exit_code_<n>`); null for anything else. */
export function exitCodeOf(command: Pick<AgentCommand, 'action' | 'result_code'>): number | null {
  if (command.action.value !== 'run_command') return null;
  const match = /^exit_code_(-?\d+)$/.exec(command.result_code);
  return match ? Number(match[1]) : null;
}

export interface CommandOutput {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  durationMs: number;
  isTruncated: boolean;
  isTimedOut: boolean;
}

/** The output of a `run_command`. Agent data: shown as text only. */
export function commandOutput(result: unknown): CommandOutput | null {
  if (!isRecord(result) || typeof result.stdout !== 'string' || typeof result.stderr !== 'string') return null;
  return {
    exitCode: typeof result.exit_code === 'number' && Number.isInteger(result.exit_code) ? result.exit_code : null,
    stdout: result.stdout,
    stderr: result.stderr,
    durationMs: typeof result.duration_ms === 'number' && result.duration_ms >= 0 ? result.duration_ms : 0,
    isTruncated: result.is_truncated === true,
    isTimedOut: result.is_timed_out === true,
  };
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  const seconds = ms / 1000;
  return seconds < 60 ? `${seconds.toFixed(1)} s` : `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`;
}

/** First line of a command line, shortened, for lists. */
export function commandLineSummary(line: string | undefined, max = 60): string {
  const first = (line ?? '').trim().split(/\r?\n/)[0] ?? '';
  const more = (line ?? '').trim().includes('\n');
  return first.length > max ? `${first.slice(0, max - 1)}…` : more ? `${first} …` : first;
}

export type StepState = 'done' | 'current' | 'todo' | 'error';
export interface CommandStep { key: string; label: string; state: StepState; at?: string | null }

const DONE_LABEL: Partial<Record<CommandAction, string>> = {
  restart: 'Back online',
  shutdown: 'Powered off',
  logoff: 'Signed out',
  lock: 'Locked',
  restart_agent: 'Agent back',
  install_software: 'Installed',
  remove_software: 'Removed',
};
const WORKING_LABEL: Partial<Record<CommandAction, string>> = {
  run_command: 'Running',
  install_software: 'Installing',
  remove_software: 'Removing',
};
const BAD_END = new Set(['failed', 'timed_out', 'expired', 'cancelled', 'rejected_by_agent']);

/**
 * The progress of one command as four steps: Queued, Picked up, the action itself, and its outcome.
 * Pure, from the command's status and timestamps, so the tracker needs no state of its own.
 */
export function commandSteps(command: Pick<AgentCommand, 'action' | 'status' | 'params' | 'created_at' | 'dispatched_at' | 'acked_at' | 'completed_at'>): CommandStep[] {
  const status = command.status.value;
  const info = actionInfo(command.action.value);
  const middle = info?.warns ? 'Warning the user' : WORKING_LABEL[command.action.value as CommandAction] ?? 'Carrying out';
  const order = ['queued', 'dispatched', 'acked', 'end'];
  const reached = status === 'queued' ? 0 : status === 'dispatched' ? 1 : status === 'acked' || status === 'reboot_pending' ? 2 : 3;
  const failedAt = BAD_END.has(status)
    ? status === 'expired' || status === 'cancelled' ? (command.dispatched_at ? 1 : 0) + 1 : status === 'rejected_by_agent' ? 2 : 3
    : -1;
  const end = BAD_END.has(status) ? (command.status.label || 'Failed') : DONE_LABEL[command.action.value as CommandAction] ?? 'Done';
  const labels = ['Queued', 'Picked up', status === 'reboot_pending' ? info?.runningLabel ?? middle : middle, end];
  const times = [command.created_at, command.dispatched_at, command.acked_at, command.completed_at];
  return order.map((key, index) => {
    let state: StepState;
    if (failedAt >= 0) state = index < failedAt ? 'done' : index === failedAt ? 'error' : 'todo';
    else if (status === 'succeeded') state = 'done';
    else state = index < reached ? 'done' : index === reached ? 'current' : 'todo';
    const label = failedAt >= 0 && index === failedAt ? end : failedAt >= 0 && index === 3 ? DONE_LABEL[command.action.value as CommandAction] ?? 'Done' : labels[index];
    return { key, label, state, at: state === 'done' || state === 'error' ? times[index] ?? null : null };
  });
}

/** When a warned action will happen: acked_at + delay. Null if not acknowledged yet or no delay. */
export function dueAt(command: Pick<AgentCommand, 'acked_at' | 'params'>): string | null {
  if (!command.acked_at || !command.params.delay_seconds) return null;
  return new Date(Date.parse(command.acked_at) + command.params.delay_seconds * 1000).toISOString();
}
