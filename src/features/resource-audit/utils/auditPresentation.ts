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
    case 'NOT_ASSESSED':
      return 'Not assessed';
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
    case 'NOT_ASSESSED':
      return 'warning';
    default:
      return 'neutral';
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
): ExpiryBadgeMeta | null {
  if (!expiresAt) return null;
  const parsed = dayjs(expiresAt);
  if (!parsed.isValid()) return null;
  const daysLeft = parsed.startOf('day').diff(dayjs().startOf('day'), 'day');
  const formatted = parsed.format('MMM D, YYYY');
  if (daysLeft < 0) {
    return {
      label: `Expired ${formatted}`,
      tone: 'danger',
      detail: `Expired ${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? '' : 's'} ago`,
    };
  }
  if (daysLeft <= 30) {
    return {
      label: daysLeft === 0 ? 'Expires today' : `Expires in ${daysLeft}d`,
      tone: 'warning',
      detail: `Expires on ${formatted}`,
    };
  }
  return {
    label: formatted,
    tone: 'neutral',
    detail: `Valid until ${formatted}`,
  };
}
