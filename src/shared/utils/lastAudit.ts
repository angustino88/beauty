import type { StatusTone } from '../status/statusTone.ts';

/** Newest audit of a resource, from the API's `last_audit` (`{audited_at, result: {value, label}}`). */
export interface LastAudit {
  auditedAt: string;
  result: string;
  label: string;
}

const LABELS: Record<string, string> = {
  PASS: 'Pass',
  FAIL: 'Fail',
  MISSING: 'Missing',
  NOT_ASSESSED: 'Not assessed',
};

/** Parses the wire `last_audit`; null when absent, malformed or never audited. */
export function toLastAudit(raw: unknown): LastAudit | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as { audited_at?: unknown; result?: unknown };
  if (typeof record.audited_at !== 'string' || !record.audited_at) return null;
  const result = record.result;
  const value = typeof result === 'string'
    ? result
    : result && typeof result === 'object' && typeof (result as { value?: unknown }).value === 'string'
      ? (result as { value: string }).value
      : '';
  const label = result && typeof result === 'object' && typeof (result as { label?: unknown }).label === 'string'
    ? (result as { label: string }).label
    : LABELS[value.toUpperCase()] ?? value;
  return { auditedAt: record.audited_at, result: value.toUpperCase(), label };
}

/** Pass green, Fail red, Missing amber, Not assessed grey: same scheme as the audit page. */
export function lastAuditTone(result: string): StatusTone {
  switch (result) {
    case 'PASS':
      return 'success';
    case 'FAIL':
      return 'danger';
    case 'MISSING':
      return 'warning';
    case 'NOT_ASSESSED':
    default:
      return 'neutral';
  }
}
