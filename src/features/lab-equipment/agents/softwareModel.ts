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

/** Can take software. An offline computer can: the change waits there until it is back. */
export function isReady(computer: SoftwareComputer): boolean {
  return computer.reported_at !== null && computer.not_ready_reason === null;
}

/** What to know about a chosen computer, and whether it is left out; null when it is online and ready. */
export function computerNote(computer: SoftwareComputer): { text: string; isLeftOut: boolean } | null {
  if (computer.not_ready_reason) return { text: `${computer.not_ready_reason.label}.`, isLeftOut: true };
  if (!computer.reported_at) return { text: 'Its agent has not reported any software yet. It may need a newer version.', isLeftOut: true };
  return computer.health.value === 'online' ? null : { text: `${computer.health.label}. The change waits until it is back.`, isLeftOut: false };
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
  /** What a waiting job waits for; null when its turn comes by itself. */
  waits_for: Choice | null;
  result_code: string;
  result_detail: string;
  has_result: boolean;
  created_by: AgentCommand['created_by'];
  cancelled_by: AgentCommand['cancelled_by'];
  created_at: string;
  completed_at: string | null;
  command: JobCommand | null;
}

/**
 * The command a started job became, in the shape the command views take; null while it waits or never started. A job
 * whose command the computer never collected waits again, so that command says nothing about it.
 */
export function jobCommand(job: SoftwareJob): AgentCommand | null {
  if (!job.command || job.state.value === 'waiting') return null;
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
    return { label: 'Waiting', tone: 'neutral', hint: jobWaitText(job) || 'It starts when the computer has finished what comes before it.' };
  }
  if (job.cancelled_by) return { label: 'Cancelled', tone: 'neutral', hint: 'Cancelled before it started.' };
  return { label: 'Not started', tone: 'warning', hint: job.result_detail };
}

const WAIT_TEXT: Record<string, string> = {
  computer_offline: 'Offline. It starts when the computer is back.',
  service_stopped: 'The Lab Mango service on this computer is not running. It starts when the service is back.',
  computer_in_use: 'In use. It starts when the booking ends.',
};

/** What a waiting job waits for, in one sentence; empty when its turn comes by itself. */
export function jobWaitText(job: Pick<SoftwareJob, 'state' | 'waits_for'>): string {
  if (job.state.value !== 'waiting' || !job.waits_for) return '';
  return WAIT_TEXT[job.waits_for.value] ?? `${job.waits_for.label}.`;
}

/** True when nothing on the page can change within seconds: every open job waits for its computer. */
export function isWaitingForComputers(jobs: readonly Pick<SoftwareJob, 'state' | 'waits_for'>[]): boolean {
  const open = jobs.filter((job) => job.state.value === 'waiting' || job.state.value === 'running');
  return open.length > 0 && open.every((job) => jobWaitText(job) !== '');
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

/** Same limits as the backend's `software_rules/contracts.py`. */
export const RULE_LIMITS = { computers: 500 } as const;

export type RuleComputerState = 'current' | 'updating' | 'waiting' | 'failed';

export interface RuleCounts { current: number; updating: number; waiting: number; failed: number }

interface RuleState { is_paused: boolean; problem: Choice | null; computer_counts: RuleCounts }

export const RULE_STATES: { value: RuleComputerState; label: string; hint: string }[] = [
  { value: 'current', label: 'Up to date', hint: 'Has the wanted version' },
  { value: 'updating', label: 'Updating', hint: 'Being installed now' },
  { value: 'waiting', label: 'Waiting', hint: 'Off, in use, or not its turn yet' },
  { value: 'failed', label: 'Failed', hint: 'Needs a look' },
];

export type RuleGroup = 'attention' | 'moving' | 'current' | 'paused';

/** Where a rule belongs when the list is filtered. */
export function ruleGroup(rule: RuleState): RuleGroup {
  const { failed, updating, waiting } = rule.computer_counts;
  if (rule.is_paused) return 'paused';
  if (rule.problem || failed > 0) return 'attention';
  return updating > 0 || waiting > 0 ? 'moving' : 'current';
}

/** The computers of several rules together: a computer with two programs counts twice. */
export function sumCounts(rules: readonly RuleState[]): RuleCounts {
  const sum: RuleCounts = { current: 0, updating: 0, waiting: 0, failed: 0 };
  for (const { computer_counts: counts } of rules) {
    for (const { value } of RULE_STATES) sum[value] += counts[value];
  }
  return sum;
}

/** The badge of a rule. What needs a person comes first. */
export function ruleStatus(rule: RuleState): { label: string; tone: AgentTone; hint: string } {
  if (rule.is_paused) return { label: 'Paused', tone: 'neutral', hint: 'Nothing is updated until you resume it.' };
  if (rule.problem) return { label: 'Needs attention', tone: 'warning', hint: ruleProblemText(rule.problem) };
  const { failed, updating, waiting } = rule.computer_counts;
  if (failed > 0) return { label: `${failed} failed`, tone: 'danger', hint: 'It is not tried again by itself. Open it to see why.' };
  if (updating > 0) return { label: 'Updating', tone: 'info', hint: '' };
  if (waiting > 0) return { label: 'Waiting', tone: 'neutral', hint: 'Open it to see what the computers wait for.' };
  return { label: 'Up to date', tone: 'success', hint: '' };
}

const PROBLEM_TEXT: Record<string, string> = {
  version_not_offered: 'The repository does not have this version any more. Choose another one.',
  author_lost_access: 'The person who saved it may no longer manage software. Open it and save it again to take it over.',
  not_saved_here: 'Lab Mango cannot confirm who saved this. Open it and save it again.',
  test_computer_missing: 'None of the test computers has this package. Choose other test computers.',
};

export function ruleProblemText(problem: Choice): string {
  return PROBLEM_TEXT[problem.value] ?? `${problem.label}.`;
}

/** "12 of 15 up to date", or what to say when the rule has no computer. */
export function ruleProgress(counts: RuleCounts): { total: number; percent: number; text: string } {
  const total = counts.current + counts.updating + counts.waiting + counts.failed;
  if (total === 0) return { total, percent: 0, text: 'No computer has it' };
  return { total, percent: Math.floor((counts.current / total) * 100), text: `${counts.current} of ${total} up to date` };
}

/** The badge of one computer of a rule, with what it waits for or why it failed. */
export function ruleComputerStatus(computer: { state: Choice; waits_for: Choice | null; detail: string | null }): { label: string; tone: AgentTone; text: string } {
  const tone = ({ current: 'success', updating: 'info', failed: 'danger' } as Record<string, AgentTone>)[computer.state.value] ?? 'neutral';
  if (computer.state.value === 'failed') return { label: computer.state.label, tone, text: computer.detail ?? '' };
  if (computer.state.value !== 'waiting') return { label: computer.state.label, tone, text: '' };
  const text = computer.waits_for ? RULE_WAIT_TEXT[computer.waits_for.value] ?? `${computer.waits_for.label}.` : 'It starts within a few minutes.';
  return { label: computer.state.label, tone, text };
}

const RULE_WAIT_TEXT: Record<string, string> = {
  computer_offline: 'Offline. It is updated when it is back.',
  service_stopped: 'The Lab Mango service on this computer is not running. It is updated when the service is back.',
  computer_in_use: 'In use. It is updated after the booking.',
  computer_not_ready: 'It cannot install software yet. Open its agent to see why.',
  test_computers: 'The test computers get this version first.',
  rule_problem: 'Nothing is updated at the moment.',
  rule_inactive: 'The updates are paused.',
};

/** What the rule dialog holds. `version` counts only while `isFixed`, the chosen computers only while `isSelected`. */
export interface RuleDraft {
  package: { name: string; title: string; packageId: number | null } | null;
  isFixed: boolean;
  version: string;
  isSelected: boolean;
  agentIds: number[];
  hasTest: boolean;
  testIds: number[];
}

export type RuleField = 'package' | 'version' | 'agentIds' | 'testIds';

/** What is still missing, by field. The server checks the rest. */
export function ruleErrors(draft: RuleDraft): Partial<Record<RuleField, string>> {
  const errors: Partial<Record<RuleField, string>> = {};
  if (!draft.package) errors.package = 'Choose the software.';
  if (draft.isFixed && !draft.version) errors.version = 'Choose the version.';
  if (draft.isSelected && draft.agentIds.length === 0) errors.agentIds = 'Choose at least one computer.';
  if (!draft.isFixed && draft.hasTest) {
    if (draft.testIds.length === 0) errors.testIds = 'Choose at least one test computer.';
    else if (draft.isSelected && draft.testIds.some((id) => !draft.agentIds.includes(id))) errors.testIds = 'The test computers must be among the chosen computers.';
  }
  return errors;
}

export function ruleRequest(draft: RuleDraft, replacesId: string | null) {
  return {
    package_name: draft.package?.name ?? '',
    scope: draft.isSelected ? ('selected' as const) : ('installed' as const),
    ...(draft.isFixed ? { version: draft.version } : {}),
    ...(draft.isSelected ? { agent_ids: [...draft.agentIds] } : {}),
    ...(!draft.isFixed && draft.hasTest ? { test_agent_ids: [...draft.testIds] } : {}),
    ...(replacesId ? { replaces_id: replacesId } : {}),
  };
}

/** A sentence for the errors of saving a rule that need more than the API message; null for the rest. */
export function ruleErrorText(error: unknown): string | null {
  switch (commandErrorCode(error)) {
    case 'rule_ended':
    case 'invalid_state_transition': return 'Somebody else changed or ended this rule meanwhile. Close this window and open the rule again.';
    case 'rule_overlap': return 'Another rule already covers this software on these computers. Change that rule instead.';
    default: return softwareErrorText(error);
  }
}
