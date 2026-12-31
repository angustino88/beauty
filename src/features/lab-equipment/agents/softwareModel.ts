/**
 * Pure helpers for software installation (backend `core/agents/features/software/docs/spec.md` and
 * `core/agents/features/software_jobs/docs/spec.md`). No React or API imports, so it runs under `node --test`. The
 * server decides what may be installed: it owns the package list, the versions and their order, and runs the jobs.
 */

import {
  commandErrorCode,
  commandStatus,
  isOpenCommand,
  isRecord,
  isSoftwareAction,
  type AgentCommand,
  type SoftwareAction,
} from './commandModel.ts';
import type { AgentTone } from './agentModel.ts';
import { normalizeApiError } from '../../../shared/notifications/apiError.ts';

interface Choice { value: string; label: string }

export interface SoftwareVersion {
  version: string;
  published_at: string | null;
  is_prerelease: boolean;
  is_installable: boolean;
}

/** "git 2.47.1" for an install, "git" for a removal. */
export function softwareTarget(command: Pick<AgentCommand, 'params'>): string {
  return [command.params.package_name, command.params.version].filter(Boolean).join(' ');
}

/** "2.0", "2.0.0" and "2.0.0.0" are one version to Chocolatey; build metadata and letter case do not count either. */
export function isSameVersion(left: string | undefined, right: string | undefined): boolean {
  if (left === undefined || right === undefined) return left === right;
  const normal = (value: string) => {
    const [, numbers, rest] = /^([\d.]*)([^+]*)/.exec(value.trim().toLowerCase()) as RegExpExecArray;
    return numbers.split('.').map(Number).join('.').replace(/(\.0)+$/, '') + rest;
  };
  return normal(left) === normal(right);
}

/** True when `chosen` comes after `installed` in the server's newest-first list; false when either is not listed. */
export function isDowngrade(versions: readonly SoftwareVersion[], installed: string | undefined, chosen: string | undefined): boolean {
  const from = versions.findIndex((row) => isSameVersion(row.version, installed));
  const to = versions.findIndex((row) => row.version === chosen);
  return from >= 0 && to > from;
}

/** Same limits as the backend's `software_jobs/contracts.py`. */
export const BATCH_LIMITS = { computers: 50, packages: 20, jobs: 500 } as const;

interface SoftwareComputer {
  health: Choice;
  reported_at: string | null;
  not_ready_reason: Choice | null;
}

/** Can take software. An offline computer can: it gets half an hour to answer. */
export function isReady(computer: SoftwareComputer): boolean {
  return computer.reported_at !== null && computer.not_ready_reason === null;
}

/** What to know about a chosen computer, and whether it is left out; null when it is online and ready. */
export function computerNote(computer: SoftwareComputer): { text: string; isLeftOut: boolean } | null {
  if (computer.not_ready_reason) return { text: `${computer.not_ready_reason.label}.`, isLeftOut: true };
  if (!computer.reported_at) return { text: 'Its agent has not reported any software yet. It may need a newer version.', isLeftOut: true };
  return computer.health.value === 'online' ? null : { text: `${computer.health.label}. It starts when it is back within 30 minutes.`, isLeftOut: false };
}

export type SoftwarePresence = 'installed' | 'not_installed' | 'update_available';
export type SoftwareJobState = 'waiting' | 'running' | 'succeeded' | 'not_completed';

/** One line of "Changes": a package to install in a version, or to remove. */
export interface SoftwareChoice {
  name: string;
  title: string;
  /** Opens the list of versions; null for a package that is not in the repository and can only be removed. */
  packageId: number | null;
  action: SoftwareAction;
  version: string;
}

export interface PackageOnComputer { agent_id: number; version: string; has_update: boolean }

/** "24.8.0", "24.8.0 on 2 of 3" or "3 versions on 3 of 5": what the chosen computers have of one package. */
export function installedText(found: readonly PackageOnComputer[], computers: number): string {
  if (found.length === 0) return '';
  const versions = [...new Set(found.map((row) => row.version))];
  const what = versions.length === 1 ? versions[0] : `${versions.length} versions`;
  return found.length === computers ? what : `${what} on ${found.length} of ${computers}`;
}

/**
 * What a job would do on the computers: they may have the package already, in this version or not. Empty when there is
 * nothing worth saying.
 */
export function choiceHint(choice: SoftwareChoice, found: readonly PackageOnComputer[], computers: number): string {
  if (computers === 0) return '';
  if (choice.action === 'remove_software') {
    return found.length === computers ? '' : `Installed on ${found.length} of ${computers} computers.`;
  }
  const same = found.filter((row) => isSameVersion(row.version, choice.version)).length;
  if (same === 0) return '';
  return same === computers ? 'Already installed in this version.' : `Already installed in this version on ${same} of ${computers}.`;
}

/** The agents in `?agents=55,56`: positive numbers, each once, at most what one request takes. */
export function parseAgentIds(value: string | null): number[] {
  const ids = (value ?? '').split(',').map(Number).filter((id) => Number.isSafeInteger(id) && id > 0);
  return [...new Set(ids)].slice(0, BATCH_LIMITS.computers);
}

export function batchRequest(values: {
  agentIds: readonly number[];
  choices: readonly SoftwareChoice[];
  override: boolean;
  reason: string;
}) {
  return {
    agent_ids: [...values.agentIds],
    changes: values.choices.map(({ action, name, version }) => (
      action === 'install_software' ? { action, package_name: name, version } : { action, package_name: name }
    )),
    ...(values.override ? { is_booking_override: true, reason: values.reason.trim() } : {}),
  };
}

/** A sentence for the errors the Software page explains itself; null for the rest (shown as the API message). */
export function softwareErrorText(error: unknown): string | null {
  if (commandErrorCode(error) === 'feature_unavailable') return 'Software installation is not set up on this server yet.';
  // 422: the reason is on the field, not in the general message.
  const { status, fields } = normalizeApiError(error);
  return status === 422 && fields.length > 0 ? [...new Set(fields.map((row) => row.message))].join(' ') : null;
}

/** Why the server could not read the repository the last time, for a warning above the list. */
export function catalogProblem(catalog: { is_configured: boolean; synced_at: string | null; error_code: string }): { title: string; description: string } | null {
  if (!catalog.is_configured) {
    return {
      title: 'The software repository is not connected yet',
      description: 'Installing needs its address and access token in the server settings. Ask a lab administrator.',
    };
  }
  if (!catalog.error_code) {
    return catalog.synced_at
      ? null
      : { title: 'The package list is still loading', description: 'The server has not read the software repository yet. Try again in a few minutes.' };
  }
  return {
    title: 'The package list may be out of date',
    description: CATALOG_ERROR[catalog.error_code] ?? 'The server could not read the software repository.',
  };
}

const CATALOG_ERROR: Record<string, string> = {
  not_https: 'The repository address must start with https. Ask a lab administrator to correct it.',
  access_denied: 'The repository refused the server\'s access token. Ask a lab administrator to renew it.',
  not_found: 'The repository address does not exist. Ask a lab administrator to check it.',
  unreachable: 'The server cannot reach the software repository. It tries again by itself.',
  bad_response: 'The repository sent an answer the server cannot read. Ask a lab administrator to check its address.',
  too_large: 'The repository has more packages than the server can read. Ask a lab administrator.',
  empty_catalog: 'The repository returned no packages. Ask a lab administrator to check it.',
};

/** What to do when the agent says it cannot install software. */
export function notReadyText(reason: { value: string; label: string }): { title: string; description: string } {
  const title = 'This computer cannot install software yet';
  switch (reason.value) {
    case 'chocolatey_missing':
      return { title, description: 'Chocolatey, the installer the agent uses, is not on this computer and the agent could not add it. Reinstall the latest agent or install Chocolatey, then restart the agent.' };
    case 'tls_not_verified':
      return { title, description: 'The agent does not check the server certificate on this computer. Turn certificate checking on in its settings, then restart the agent.' };
    case 'unsafe_permissions':
      return { title, description: 'People without administrator rights can change a folder the agent installs from. Reinstall the agent under Program Files, or ask IT to correct the permissions of the Chocolatey folder.' };
    default:
      return { title, description: reason.label };
  }
}

/** How long after a finished job a new installed list is still expected. */
const REPORT_WAIT_MS = 2 * 60_000;

/**
 * The agent sends its installed list once the installer has ended, just before the result of the job. When that failed
 * it sends the list a little later. True while the list is older than the start of the last software job, so the panel
 * keeps asking for it, for at most two minutes after the job. `now` is when the list was last read.
 */
export function isListBehind(
  commands: readonly Pick<AgentCommand, 'action' | 'status' | 'acked_at' | 'completed_at'>[],
  reportedAt: string | null | undefined,
  now: number,
): boolean {
  const finished = commands
    .filter((row) => isSoftwareAction(row.action.value) && !isOpenCommand(row) && row.acked_at && row.completed_at)
    .map((row) => ({ started: Date.parse(row.acked_at as string), ended: Date.parse(row.completed_at as string) }));
  if (finished.length === 0) return false;
  const last = finished.reduce((a, b) => (b.ended > a.ended ? b : a));
  return now - last.ended < REPORT_WAIT_MS && (!reportedAt || Date.parse(reportedAt) < last.started);
}

export interface SoftwareResult {
  exitCode: number | null;
  output: string;
  durationMs: number;
  isRebootRequired: boolean;
  isTruncated: boolean;
}

/** What an install or removal returned. Agent data: shown as text only. */
export function softwareResult(result: unknown): SoftwareResult | null {
  if (!isRecord(result) || typeof result.output !== 'string') return null;
  return {
    exitCode: typeof result.exit_code === 'number' && Number.isInteger(result.exit_code) ? result.exit_code : null,
    output: result.output,
    durationMs: typeof result.duration_ms === 'number' && result.duration_ms >= 0 ? result.duration_ms : 0,
    isRebootRequired: result.is_reboot_required === true,
    isTruncated: result.is_truncated === true,
  };
}

/** The Windows restart that some installers need before the change is complete. The list carries it in `result_code`. */
export function needsRestart(command: Pick<AgentCommand, 'action' | 'status' | 'result_code'>): boolean {
  return isSoftwareAction(command.action.value) && command.status.value === 'succeeded' && command.result_code === 'reboot_required';
}

type JobCommand = Pick<AgentCommand, 'id' | 'status' | 'expires_at' | 'acked_at' | 'completed_at' | 'result_code' | 'result_detail'>;

/** One job as `GET /api/software-jobs` returns it: one package on one computer. */
export interface SoftwareJob {
  id: string;
  agent_id: number;
  equipment: { id: number; name: string };
  action: Choice;
  package_name: string;
  version: string;
  state: Choice;
  result_code: string;
  result_detail: string;
  has_result: boolean;
  created_by: AgentCommand['created_by'];
  cancelled_by: AgentCommand['cancelled_by'];
  created_at: string;
  completed_at: string | null;
  command: JobCommand | null;
}

/** The command a started job became, in the shape the command views take; null while it waits or never started. */
export function jobCommand(job: SoftwareJob): AgentCommand | null {
  if (!job.command) return null;
  return {
    ...job.command,
    action: job.action,
    params: { package_name: job.package_name, ...(job.version ? { version: job.version } : {}) },
    is_booking_override: false,
    reason: '',
    created_by: job.created_by,
    cancelled_by: job.cancelled_by,
    created_at: job.created_at,
    dispatched_at: null,
    has_result: job.has_result,
  };
}

/** The badge of a job: that of its command, or why it has none. */
export function jobStatus(job: SoftwareJob): { label: string; tone: AgentTone; hint: string } {
  const command = jobCommand(job);
  if (command) return commandStatus(command);
  if (job.state.value === 'waiting') {
    return { label: 'Waiting', tone: 'neutral', hint: 'It starts when the computer has finished what comes before it.' };
  }
  if (job.cancelled_by) return { label: 'Cancelled', tone: 'neutral', hint: 'Cancelled before it started.' };
  return { label: 'Not started', tone: 'warning', hint: job.result_detail };
}

/** Why a job ended without success, in one sentence; empty for the others. */
export function jobProblem(job: SoftwareJob): string {
  if (job.state.value !== 'not_completed') return '';
  if (job.command) return job.command.result_detail || commandStatus(job.command).hint;
  return job.cancelled_by ? '' : job.result_detail;
}

export interface JobCounts { waiting: number; running: number; succeeded: number; not_completed: number }

/** Progress of a request in whole jobs: `done` counts everything that has ended, well or not. */
export function batchProgress(counts: JobCounts): { total: number; done: number; percent: number; isOver: boolean } {
  const done = counts.succeeded + counts.not_completed;
  const total = done + counts.waiting + counts.running;
  return { total, done, percent: total ? Math.floor((done / total) * 100) : 0, isOver: done === total };
}
