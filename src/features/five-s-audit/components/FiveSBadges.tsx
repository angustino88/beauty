import { StatusBadge } from '@/shared/components/StatusBadge';
import type { StatusTone } from '@/shared/status/statusTone';

interface Choice {
  value: string;
  label: string;
}

const BAND_TONE: Record<string, StatusTone> = { good: 'success', needs_work: 'warning', poor: 'danger' };
const STATUS_TONE: Record<string, StatusTone> = {
  scheduled: 'neutral',
  in_progress: 'info',
  submitted: 'warning',
  reviewed: 'success',
  cancelled: 'neutral',
};

/** Band of a score: good, needs work, poor. A score without a band shows nothing. */
export function BandBadge({ band, fit }: { band?: Choice | null; fit?: boolean }) {
  if (!band) return null;
  return <StatusBadge tone={BAND_TONE[band.value] ?? 'neutral'} label={band.label} fit={fit} />;
}

/** Audit status: submitted waits for review, so it reads as needing attention. */
export function AuditStatusBadge({ status, fit }: { status?: Choice | null; fit?: boolean }) {
  if (!status) return null;
  return <StatusBadge tone={STATUS_TONE[status.value] ?? 'neutral'} label={status.label} fit={fit} />;
}

/** A score in percent with its band colour, for tables. */
export function ScoreCell({ pct, band }: { pct?: number | null; band?: Choice | null }) {
  if (pct === null || pct === undefined) return <span className="tw:text-text-tertiary">Not scored</span>;
  return (
    <span className="tw:inline-flex tw:items-center tw:gap-2">
      <span className="tw:font-semibold tw:tabular-nums">{pct}%</span>
      <BandBadge band={band} fit />
    </span>
  );
}

const FIX_TONE: Record<string, StatusTone> = { open: 'info', done: 'warning', verified: 'success', cancelled: 'neutral' };

/** Fix status; an open fix past its due date reads as overdue. */
export function FixStatusBadge({ status, overdue, fit }: { status?: Choice | null; overdue?: boolean; fit?: boolean }) {
  if (!status) return null;
  if (overdue && status.value === 'open') return <StatusBadge tone="danger" label="Overdue" fit={fit} />;
  return <StatusBadge tone={FIX_TONE[status.value] ?? 'neutral'} label={status.label} fit={fit} />;
}
