/**
 * Pure helpers for software installation (backend `core/agents/features/software/docs/spec.md`). No React or API
 * imports, so it runs under `node --test`. The server decides what may be installed: it owns the package list, the
 * versions and their order, and signs the job.
 */

import {
  RESTART_LIMITS,
  commandErrorCode,
  isOpenCommand,
  isRecord,
  isSoftwareAction,
  type AgentCommand,
  type CommandRequest,
  type SoftwareAction,
} from './commandModel.ts';
import { normalizeApiError } from '../../../shared/notifications/apiError.ts';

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

/**
 * The version to offer first: the newest one that can be installed, a pre-release only when there is nothing else.
 * `versions` is newest first, as the server sends it. The installed version is never offered.
 */
export function suggestedVersion(versions: readonly SoftwareVersion[], installed?: string): string | undefined {
  const usable = versions.filter((row) => row.is_installable && !isSameVersion(row.version, installed));
  return (usable.find((row) => !row.is_prerelease) ?? usable[0])?.version;
}

/** True when `chosen` comes after `installed` in the server's newest-first list; false when either is not listed. */
export function isDowngrade(versions: readonly SoftwareVersion[], installed: string | undefined, chosen: string | undefined): boolean {
  const from = versions.findIndex((row) => isSameVersion(row.version, installed));
  const to = versions.findIndex((row) => row.version === chosen);
  return from >= 0 && to > from;
}

export function softwareRequest(values: {
  action: SoftwareAction;
  packageName: string;
  version?: string;
  ttlSeconds: number;
  override?: boolean;
  reason?: string;
}): CommandRequest {
  const body: CommandRequest = {
    action: values.action,
    params: {
      package_name: values.packageName,
      ...(values.action === 'install_software' ? { version: values.version ?? '' } : {}),
    },
    ttl_seconds: values.ttlSeconds ?? RESTART_LIMITS.defaultTtl,
  };
  if (values.override) {
    body.is_booking_override = true;
    body.reason = values.reason?.trim() ?? '';
  }
  return body;
}

/** A sentence for the errors the software dialog explains itself; null for the rest (shown as the API message). */
export function softwareErrorText(error: unknown): string | null {
  switch (commandErrorCode(error)) {
    case 'feature_unavailable': return 'Software installation is not set up on this server yet.';
    case 'agent_not_active': return 'The agent is no longer active. Re-enroll it first.';
    case 'command_already_open': return 'A command for this computer is still running. Wait for it to finish or cancel it.';
    case 'rate_limited': return 'You have sent too many commands. Try again in a few minutes.';
    default: break;
  }
  // 422: the reason is on the field (`package_name`, `version` or `files`), not in the general message.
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

/** What the software dialog is asked to do. */
export type SoftwareTask =
  | { kind: 'install' }
  | { kind: 'change'; name: string; installed: string; packageId: number; version?: string }
  | { kind: 'remove'; name: string; installed: string };

export type JobState = 'all' | 'running' | 'succeeded' | 'failed';

/** The backend statuses behind each choice of the job list's status filter. */
export const JOB_STATUSES: Record<JobState, string | undefined> = {
  all: undefined,
  running: 'queued,dispatched,acked,reboot_pending',
  succeeded: 'succeeded',
  failed: 'failed,timed_out,expired,cancelled,rejected_by_agent',
};

export const SOFTWARE_ACTION_FILTER = 'install_software,remove_software';
