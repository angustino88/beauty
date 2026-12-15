import dayjs from 'dayjs';
import type { StatusTone } from '../../../shared/status/statusTone.ts';
import type { AuditableResourceType } from '../types.ts';

export function normalizeAuditResourceType(
  raw?: string | null,
): AuditableResourceType | 'unknown' {
  const key = (raw ?? '').trim().toLowerCase();
  if (
    key === 'equipment'
    || key === 'bench'
    || key === 'station'
    || key === 'room'
    || key === 'license'
  ) {
    return key;
  }
  return 'unknown';
}

export function formatAuditResultLabel(value?: string | null, label?: string | null): string {
  if (label && label.trim()) return label.trim();
  switch ((value ?? '').toUpperCase()) {
    case 'PASS':
    case 'OK':
      return 'Pass';
    case 'FAIL':
    case 'NOK':
      return 'Fail';
    case 'MISSING':
      return 'Missing';
    case 'NOT_ASSESSED':
      return 'Not assessed';
    case 'PENDING':
      return 'Pending';
    default:
      return value || 'Unknown';
  }
}

export function auditResultTone(value?: string | null): StatusTone {
  switch ((value ?? '').toUpperCase()) {
    case 'PASS':
    case 'OK':
      return 'success';
    case 'FAIL':
    case 'NOK':
      return 'danger';
    case 'MISSING':
      return 'warning';
    case 'NOT_ASSESSED':
    case 'PENDING':
    default:
      return 'neutral';
  }
}

export function formatSessionStatusLabel(value?: string | null, label?: string | null): string {
  if (label && label.trim()) return label.trim();
  switch ((value ?? '').toLowerCase()) {
    case 'in_progress':
      return 'In progress';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
    default:
      return value || 'Unknown';
  }
}

export function sessionStatusTone(value?: string | null): StatusTone {
  switch ((value ?? '').toLowerCase()) {
    case 'in_progress':
      return 'info';
    case 'completed':
      return 'success';
    case 'cancelled':
    default:
      return 'neutral';
  }
}

export function formatScopeKindLabel(value?: string | null, label?: string | null): string {
  if (label && label.trim()) return label.trim();
  switch ((value ?? '').toLowerCase()) {
    case 'container':
      return 'Space / setup';
    case 'filter':
      return 'Category / group';
    case 'custom':
      return 'Selected';
    case 'all':
      return 'All inventory';
    default:
      return value || 'Scope';
  }
}

/** Formats snake_case / raw backend lifecycle & condition labels for display. */
export function formatAssetStateLabel(raw?: string | null): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const words = trimmed.replace(/[_-]+/g, ' ').split(/\s+/);
  return words
    .map((word, idx) =>
      idx === 0
        ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
        : word.toLowerCase(),
    )
    .join(' ');
}

export interface ExpiryBadgeMeta {
  label: string;
  tone: StatusTone;
  detail: string;
}

export function getLicenseExpiryMeta(
  expiresAt: string | null | undefined,
  nowMs?: number,
): ExpiryBadgeMeta | null {
  if (!expiresAt) return null;
  const parsed = dayjs(expiresAt);
  if (!parsed.isValid()) return null;
  const refNow = nowMs != null ? dayjs(nowMs) : dayjs();
  const daysLeft = parsed.startOf('day').diff(refNow.startOf('day'), 'day');
  const formatted = parsed.format('MMM D, YYYY');
  if (daysLeft < 0) {
    return {
      label: `Expired ${formatted}`,
      tone: 'danger',
      detail: `License expired ${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? '' : 's'} ago (${formatted})`,
    };
  }
  if (daysLeft <= 30) {
    return {
      label: daysLeft === 0 ? 'Expires today' : `Expires in ${daysLeft}d`,
      tone: 'warning',
      detail:
        daysLeft === 0
          ? `License expires today (${formatted})`
          : `License expires in ${daysLeft}d (${formatted})`,
    };
  }
  return {
    label: formatted,
    tone: 'neutral',
    detail: `Valid until ${formatted}`,
  };
}
