import { formatDateTime } from './formatDate.ts';

export interface StatusChangeDetailRow {
  key: string;
  label: string;
  value: string;
}

/** Readable names for the detail keys the status history sends (downtime, loan, placement, import). */
const LABELS: Record<string, string> = {
  reason: 'Downtime type',
  borrower_name: 'Borrower',
  due_at: 'Due',
  close_reason: 'Closed because',
  bench: 'Bench',
  source: 'Source',
};

const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const CODE = /^[a-z]+(_[a-z]+)*$/;

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "safety_hold" gives "Safety hold"; other text stays as written. */
const readable = (value: string) => (CODE.test(value) ? sentence(value.replaceAll('_', ' ')) : value);

function formatValue(value: unknown): string | null {
  if (value == null || value === '') return null;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return ISO_DATE_TIME.test(value) ? formatDateTime(value) : readable(value.trim());
  if (typeof value === 'object' && !Array.isArray(value)) {
    const record = value as { display_name?: unknown; label?: unknown; name?: unknown; username?: unknown };
    const label = record.display_name ?? record.label ?? record.name ?? record.username;
    if (typeof label === 'string' && label.trim()) return label.trim();
  }
  // Lists and records without a name mean nothing to a reader.
  return null;
}

/**
 * The extra facts of a status change, ready to show: internal ids are left out, codes read as words, dates use the
 * shared format, and a value that repeats the change's own reason is dropped.
 */
export function statusChangeDetailRows(
  details: unknown,
  options: { reason?: string | null } = {},
): StatusChangeDetailRow[] {
  if (!details || typeof details !== 'object' || Array.isArray(details)) return [];
  const reason = options.reason?.trim().toLowerCase();
  return Object.entries(details as Record<string, unknown>).flatMap(([key, raw]) => {
    if (key === 'id' || key.endsWith('_id') || key.endsWith('_ids')) return [];
    const value = formatValue(raw);
    if (value === null || (reason && value.toLowerCase() === reason)) return [];
    return [{ key, label: LABELS[key] ?? sentence(key.replaceAll('_', ' ')), value }];
  });
}

/** The downtime a status change came from, when its details name one. */
export function downtimeIdOf(details: unknown): number | null {
  if (!details || typeof details !== 'object' || Array.isArray(details)) return null;
  const id = Number((details as Record<string, unknown>).downtime_id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

interface DowntimeFacts {
  kind: { label: string };
  reason: { label: string };
  state: 'scheduled' | 'current' | 'ended' | 'cancelled';
  starts_at: string;
  ends_at: string | null;
  ended_by: { display_name: string } | null;
}

const DOWNTIME_STATE_LABELS: Record<DowntimeFacts['state'], string> = {
  scheduled: 'Scheduled',
  current: 'Active now',
  ended: 'Ended',
  cancelled: 'Cancelled',
};

/**
 * A downtime in words, for the status change it caused: "Planned maintenance", its period
 * ("20 Dec 2026, 01:40 – ongoing"), its state and who ended it.
 */
export function describeDowntime(downtime: DowntimeFacts) {
  const start = formatDateTime(downtime.starts_at);
  const end = downtime.ends_at
    ? formatDateTime(downtime.ends_at)
    : downtime.state === 'current'
      ? 'ongoing'
      : 'no end set';
  return {
    title: `${downtime.kind.label} ${downtime.reason.label.toLowerCase()}`,
    period: `${start} – ${end}`,
    state: DOWNTIME_STATE_LABELS[downtime.state] ?? downtime.state,
    endedBy: downtime.ended_by?.display_name?.trim() || null,
  };
}
