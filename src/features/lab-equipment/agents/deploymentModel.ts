/**
 * Pure helpers for the deployments: one request to install, update or remove software, as the server returns it (backend
 * `core/agents/features/software_jobs/docs/spec.md`). No React or API imports, so it runs under `node --test`.
 */

import type { AgentTone } from './agentModel.ts';
import { countLabel } from '../../../shared/utils/countLabel.ts';
import { isSameVersion, jobProblem, jobStatus, jobWaitText, type SoftwareChoice, type SoftwareJob } from './softwareModel.ts';

interface Choice { value: string; label: string }

export type DeploymentState = 'running' | 'waiting' | 'failed' | 'cancelled' | 'succeeded';
export type DeploymentOrigin = 'operator' | 'rule';
export type DeploymentCounts = Record<DeploymentState, number>;

export interface DeploymentChange { action: Choice; package_name: string; title: string; version: string }

export interface Deployment {
  state: Choice;
  rule_id: string | null;
  changes: DeploymentChange[];
  computer_count: number;
  computer_counts: DeploymentCounts;
  equipment: { id: number; name: string } | null;
}

/** In the order of the progress bar. */
export const DEPLOYMENT_STATES: { value: DeploymentState; label: string; hint: string }[] = [
  { value: 'succeeded', label: 'Succeeded', hint: 'Everything is done there' },
  { value: 'running', label: 'Installing', hint: 'Working on it now' },
  { value: 'waiting', label: 'Waiting', hint: 'Off, in use, or not its turn yet' },
  { value: 'failed', label: 'Failed', hint: 'Needs a look' },
  { value: 'cancelled', label: 'Cancelled', hint: 'Stopped before it began' },
];

/** The filters above the list of deployments. */
export type DeploymentFilterKey = 'all' | 'active' | 'failed' | 'completed';
export const DEPLOYMENT_FILTERS: Record<Exclude<DeploymentFilterKey, 'all'>, readonly DeploymentState[]> = {
  active: ['running', 'waiting'],
  failed: ['failed'],
  completed: ['succeeded', 'cancelled'],
};

const isRemoval = (change: { action: Choice }) => change.action.value === 'remove_software';

/** "7-Zip 24.8.0" or "Remove PuTTY". */
export function changeLabel(change: DeploymentChange): string {
  const name = change.title || change.package_name;
  return isRemoval(change) ? `Remove ${name}` : [name, change.version].filter(Boolean).join(' ');
}

/** What a deployment is called: its first change, and how many more there are. */
export function deploymentName(deployment: Pick<Deployment, 'changes'>): { title: string; more: string } {
  const [first, ...others] = deployment.changes;
  return { title: first ? changeLabel(first) : 'Nothing', more: others.length ? `and ${others.length} more` : '' };
}

export function deploymentTarget(deployment: Pick<Deployment, 'equipment' | 'computer_count'>): string {
  return deployment.equipment?.name ?? countLabel(deployment.computer_count, 'computer');
}

export function isOver(deployment: Pick<Deployment, 'state'>): boolean {
  return deployment.state.value !== 'running' && deployment.state.value !== 'waiting';
}

/** The badge of a deployment. */
export function deploymentStatus(deployment: Pick<Deployment, 'state' | 'computer_counts'>): { label: string; tone: AgentTone; hint: string } {
  const { failed } = deployment.computer_counts;
  switch (deployment.state.value) {
    case 'running': return { label: 'In progress', tone: 'info', hint: failed ? `Failed on ${countLabel(failed, 'computer')} so far.` : '' };
    case 'waiting': return { label: 'Waiting', tone: 'neutral', hint: 'It goes on when the computers are back or free.' };
    case 'failed': return { label: `${failed} failed`, tone: 'danger', hint: 'It is not tried again by itself.' };
    case 'cancelled': return { label: 'Cancelled', tone: 'neutral', hint: '' };
    default: return { label: 'Completed', tone: 'success', hint: '' };
  }
}

export function deploymentProgress(deployment: Pick<Deployment, 'computer_count' | 'computer_counts'>): { done: number; total: number; percent: number } {
  const { computer_count: total, computer_counts: { succeeded: done } } = deployment;
  return { done, total, percent: total ? Math.floor((done / total) * 100) : 0 };
}

export interface DeploymentComputer {
  state: Choice;
  waits_for: Choice | null;
  booking_ends_at: string | null;
  jobs: SoftwareJob[];
}

const COMPUTER_ORDER = ['failed', 'running', 'waiting', 'cancelled', 'succeeded'];

/** What needs a look first; within a state the order stays. */
export function byState<C extends { state: Choice }>(computers: readonly C[]): C[] {
  return [...computers].sort((left, right) => COMPUTER_ORDER.indexOf(left.state.value) - COMPUTER_ORDER.indexOf(right.state.value));
}

const COMPUTER_TONE: Record<string, AgentTone> = { running: 'info', failed: 'danger', succeeded: 'success' };

/** The badge of one computer, and what it waits for. */
export function deploymentComputerStatus(row: DeploymentComputer, time: (value: string) => string): { label: string; tone: AgentTone; text: string } {
  const known = DEPLOYMENT_STATES.find((state) => state.value === row.state.value);
  const waits = row.state.value === 'waiting' && row.waits_for ? row.waits_for : null;
  return {
    label: known?.label ?? row.state.label,
    tone: COMPUTER_TONE[row.state.value] ?? 'neutral',
    text: !waits ? '' : waits.value === 'computer_in_use' && row.booking_ends_at
      ? `In use until ${time(row.booking_ends_at)}`
      : jobWaitText({ state: { value: 'waiting', label: '' }, waits_for: waits }),
  };
}

export type JobMark = 'succeeded' | 'running' | 'waiting' | 'failed' | 'cancelled';

/** Ended because nobody wanted it any more, not because it did not work. The server counts the same way. */
function isUnwanted({ cancelled_by, result_code, command }: SoftwareJob): boolean {
  if (command) return command.status.value === 'cancelled' && command.result_code !== 'refused_at_signing';
  return cancelled_by !== null || result_code === 'rule_changed';
}

/** One package on one computer as a symbol, with the words behind it. */
export function jobMark(job: SoftwareJob): { mark: JobMark; label: string; text: string } {
  const status = jobStatus(job);
  const mark: JobMark = job.state.value !== 'not_completed' ? (job.state.value as JobMark) : isUnwanted(job) ? 'cancelled' : 'failed';
  return { mark, label: status.label, text: jobProblem(job) || status.hint };
}

/** How the computers of a deployment are doing with one of its packages. */
export function changeCounts(change: DeploymentChange, computers: readonly DeploymentComputer[]): DeploymentCounts {
  const counts: DeploymentCounts = { running: 0, waiting: 0, failed: 0, cancelled: 0, succeeded: 0 };
  for (const row of computers) {
    const job = findJob(change, row);
    if (job) counts[jobMark(job).mark] += 1;
  }
  return counts;
}

export function findJob<J extends SoftwareJob>(change: DeploymentChange, row: { jobs: J[] }): J | undefined {
  return row.jobs.find((job) => (
    job.package_name.toLowerCase() === change.package_name.toLowerCase() && job.action.value === change.action.value && job.version === change.version
  ));
}

/** The last lines of what the installer wrote. */
export function outputTail(output: string, lines = 6): string {
  return output.trimEnd().split('\n').slice(-lines).join('\n');
}

/** What a chosen change does on one computer: nothing, a new version, a first installation, or a removal. */
export type ChoiceEffect = 'none' | 'change' | 'install' | 'remove';

export function choiceEffect(choice: SoftwareChoice, installed: string | undefined): ChoiceEffect {
  if (choice.action === 'remove_software') return installed ? 'remove' : 'none';
  if (!installed) return 'install';
  return isSameVersion(installed, choice.version) ? 'none' : 'change';
}

export function installedVersion(computer: { versions: { package_id: number; version: string }[] }, packageId: number | null): string | undefined {
  return computer.versions.find((row) => row.package_id === packageId)?.version;
}

/** "PC-1, PC-2 and 3 more". */
export function listNames(names: readonly string[], shown = 3): string {
  const rest = names.length - shown;
  return rest > 0 ? `${names.slice(0, shown).join(', ')} and ${rest} more` : names.join(', ');
}

/** Who looks after a package: a rule that keeps it at a version, or people. */
export function packageManager(rules: readonly { version: string | null; scope: Choice; is_paused: boolean }[]): { kind: 'newest' | 'fixed' | 'paused' | 'hand'; text: string } {
  const forAll = rules.find((rule) => rule.scope.value === 'installed');
  const rule = forAll ?? rules[0];
  if (!rule) return { kind: 'hand', text: 'By hand' };
  if (rule.is_paused) return { kind: 'paused', text: 'Updates paused' };
  const text = rule.version ? `Stays on ${rule.version}` : 'Always the newest';
  return { kind: rule.version ? 'fixed' : 'newest', text: forAll ? text : `${text} on some` };
}

/** Of the whole lab: how much of what is installed is as it should be. */
export function upToDate(installations: { total: number; outdated: number }): { percent: number; current: number } {
  const current = installations.total - installations.outdated;
  return { percent: installations.total ? Math.floor((current / installations.total) * 100) : 0, current };
}
