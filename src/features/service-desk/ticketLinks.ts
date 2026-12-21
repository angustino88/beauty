import type {
  LinkTypeEnum,
  ResourceTypeEnum,
  TicketLinkRead,
  TicketResourceLinkRead,
} from '@/shared/api/generated/api';

/** How ticket A relates to ticket B, worded from A's point of view (the API shows B the inverse). */
export const LINK_TYPE_OPTIONS: { value: LinkTypeEnum; label: string }[] = [
  { value: 'relates_to', label: 'Relates to' },
  { value: 'blocks', label: 'Blocks' },
  { value: 'duplicates', label: 'Duplicates' },
  { value: 'caused_by', label: 'Is caused by' },
];

export const RESOURCE_TYPE_OPTIONS: { value: ResourceTypeEnum; label: string }[] = [
  { value: 'equipment', label: 'Equipment' },
  { value: 'bench', label: 'Bench' },
  { value: 'station', label: 'Station' },
  { value: 'room', label: 'Room' },
  { value: 'license', label: 'License' },
];

const RESOURCE_TYPE_LABELS = new Map(RESOURCE_TYPE_OPTIONS.map((o) => [o.value, o.label]));

export function resourceTypeLabel(type: string): string {
  return RESOURCE_TYPE_LABELS.get(type as ResourceTypeEnum) ?? type;
}

/** A ticket reference's ``name`` is ``"<key>: <subject>"``; split it back into its parts. */
export function splitTicketRefName(name: string): { key: string; subject: string } {
  const separator = name.indexOf(': ');
  if (separator < 0) return { key: name, subject: '' };
  return { key: name.slice(0, separator), subject: name.slice(separator + 2) };
}

export interface TicketLinkGroup {
  label: string;
  links: TicketLinkRead[];
}

/** Group links by their wording ("blocks", "is blocked by", …), keeping first-seen order. */
export function groupTicketLinks(links: readonly TicketLinkRead[]): TicketLinkGroup[] {
  const groups = new Map<string, TicketLinkRead[]>();
  for (const link of links) {
    const label = link.label || link.link_type.label;
    const group = groups.get(label);
    if (group) group.push(link);
    else groups.set(label, [link]);
  }
  return [...groups].map(([label, grouped]) => ({ label: capitalize(label), links: grouped }));
}

/**
 * Ticket keys the API would refuse for ``linkType`` as duplicates, so the picker can hide them: the same
 * outgoing link already exists, or (``relates_to`` is symmetric) a "relates to" link in either direction.
 */
export function linkedTicketKeys(links: readonly TicketLinkRead[], linkType: LinkTypeEnum): Set<string> {
  const keys = new Set<string>();
  for (const link of links) {
    if (link.link_type.value !== linkType) continue;
    if (link.direction === 'outgoing' || linkType === 'relates_to') keys.add(splitTicketRefName(link.ticket.name).key);
  }
  return keys;
}

/** Active links first in API order; unlinked ones are history. */
export function partitionResourceLinks(links: readonly TicketResourceLinkRead[]) {
  const active: TicketResourceLinkRead[] = [];
  const history: TicketResourceLinkRead[] = [];
  for (const link of links) (link.is_active === false ? history : active).push(link);
  return { active, history };
}

const RESOURCE_BADGE_LABELS: Record<string, { label: string; hint: string }> = {
  renamed: { label: 'Renamed', hint: 'The resource was renamed after it was linked.' },
  moved: { label: 'Moved', hint: 'The resource moved to another location after it was linked.' },
  archived: { label: 'Archived', hint: 'The resource is no longer active.' },
  deleted: { label: 'Deleted', hint: 'The resource no longer exists; the name is from when it was linked.' },
};

/** How the live resource differs from its snapshot (``badge``); null when nothing changed. */
export function resourceBadge(badge: string | undefined) {
  return (badge && RESOURCE_BADGE_LABELS[badge]) || null;
}

export function resourceLinkLabel(link: TicketResourceLinkRead): string {
  const code = typeof link.snapshot?.code === 'string' ? link.snapshot.code : '';
  const name = link.resource.name;
  return code && code !== name ? `${name} (${code})` : name;
}

/** A resource search row as a select option; ``value`` is the id the link API expects. */
export function toResourceOption(row: { id: number | string; name: string; sku?: string | null }) {
  const sku = row.sku?.trim();
  return { value: String(row.id), label: sku && sku !== row.name ? `${row.name} (${sku})` : row.name };
}

function capitalize(text: string): string {
  return text ? text[0].toUpperCase() + text.slice(1) : text;
}
