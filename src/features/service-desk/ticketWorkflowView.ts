import type { TicketDetailRead } from '@/shared/api/generated/api';

type FinishState = Pick<TicketDetailRead, 'outages' | 'checklist_items'>;

/** What is still unfinished when an agent is about to resolve a ticket. Warnings only: the API decides. */
export function unfinishedWork(ticket: Partial<FinishState>): string[] {
  const warnings: string[] = [];
  for (const outage of ticket.outages ?? []) {
    if (outage.is_open) warnings.push(`${outage.resource.name} is still out of service and its repair is not verified.`);
  }
  const open = (ticket.checklist_items ?? []).filter((item) => !item.is_done).length;
  if (open) warnings.push(`${open} checklist ${open === 1 ? 'step is' : 'steps are'} not done.`);
  return warnings;
}

/** Toast after an impact or urgency change, naming the priority the service desk derived from it. */
export function impactSavedMessage(
  field: 'Impact' | 'Urgency',
  before: { name: string } | null | undefined,
  after: { name: string } | null | undefined,
): string {
  if (after && before?.name !== after.name) return `${field} updated. Priority is now ${after.name}`;
  return `${field} updated`;
}

/** Linked resources that can be taken out of service: active, not a license, not already out. */
export function outageCandidates(
  links: readonly { is_active?: boolean; resource: { id: string; name: string; type: string } }[],
  outages: readonly { is_open: boolean; resource: { id: string; type: string } }[],
) {
  const out = new Set(outages.filter((o) => o.is_open).map((o) => `${o.resource.type}:${o.resource.id}`));
  return links
    .filter((link) => link.is_active && link.resource.type !== 'license')
    .map((link) => link.resource)
    .filter((resource) => !out.has(`${resource.type}:${resource.id}`));
}

/** Title, reasons and still-failing tickets of a bulk change. */
export function describeBulkResult<T extends { id: number; key: string }>(
  result: { applied_count: number; results: readonly { id: number; is_applied: boolean; error: { message: string } | null }[] },
  selected: readonly T[],
): { title: string; description: string; failed: T[] } {
  const reasons = new Map(result.results.filter((row) => !row.is_applied).map((row) => [row.id, row.error?.message ?? 'Not changed']));
  const failed = selected.filter(({ id }) => reasons.has(id));
  const changed = `${result.applied_count} ${result.applied_count === 1 ? 'ticket' : 'tickets'} changed`;
  const shown = failed.slice(0, 5).map(({ id, key }) => `${key}: ${reasons.get(id)}`);
  if (failed.length > shown.length) shown.push(`and ${failed.length - shown.length} more`);
  return {
    title: failed.length ? `${changed}, ${failed.length} not changed` : changed,
    description: shown.join(' '),
    failed,
  };
}
