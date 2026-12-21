/**
 * Pure helpers for remote agent commands (`/api/agents/{id}/commands`, backend
 * `core/agents/features/commands/docs/spec.md`). No React or API imports, so it runs under `node --test`.
 */

import type { AgentTone } from './agentModel.ts';

interface Choice { value: string; label: string }
interface UserReference { id: number; username: string; display_name: string }

/** One command as the operator API returns it. The envelope and signature are never sent to the web app. */
export interface AgentCommand {
  id: string;
  action: Choice;
  status: Choice;
  params: { delay_seconds?: number; notify_message?: string };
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
}

export interface AgentCommandListResponse { data: AgentCommand[] }
export interface AgentCommandResponse { data: AgentCommand }

export interface RestartRequest {
  action: 'restart';
  params: { delay_seconds: number; notify_message?: string };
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
} as const;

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
  acked: { tone: 'warning', hint: 'The agent accepted it and is warning the signed-in user.' },
  reboot_pending: { tone: 'warning', hint: 'The computer is restarting.' },
  succeeded: { tone: 'success', hint: 'The computer restarted and the agent reported back.' },
  failed: { tone: 'danger', hint: 'The agent could not restart the computer.' },
  timed_out: { tone: 'danger', hint: 'The agent did not report back after the restart.' },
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

export function commandStatus(command: Pick<AgentCommand, 'status'>): { label: string; tone: AgentTone; hint: string } {
  const known = STATUS[command.status.value];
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

/** The request body for a restart, trimmed; `reason` and the override only when the operator overrides. */
export function restartRequest(values: {
  delaySeconds: number;
  ttlSeconds: number;
  notifyMessage?: string;
  override?: boolean;
  reason?: string;
}): RestartRequest {
  const message = values.notifyMessage?.trim() ?? '';
  const body: RestartRequest = {
    action: 'restart',
    params: { delay_seconds: values.delaySeconds, ...(message ? { notify_message: message } : {}) },
    ttl_seconds: values.ttlSeconds,
  };
  if (values.override) {
    body.is_booking_override = true;
    body.reason = values.reason?.trim() ?? '';
  }
  return body;
}

/**
 * The Idempotency-Key for an attempt: kept while the body is the same, so a retry after a lost
 * response replays the first answer instead of queueing a second restart; new once the body changes.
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
const isRecord = (value: unknown): value is UnknownRecord => typeof value === 'object' && value !== null && !Array.isArray(value);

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
    case 'rate_limited': return 'You have sent 20 restarts in the last 10 minutes. Try again in a few minutes.';
    case 'not_cancellable': return 'The agent already accepted the restart, so it can no longer be cancelled.';
    default: return null;
  }
}
