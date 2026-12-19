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
