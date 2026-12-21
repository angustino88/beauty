/**
 * Calibration plan of an equipment unit: whether it is calibrated, and how often.
 *
 * Stored as two equipment fields, `is_calibration_required` and `calibration_interval_months`. The form shows
 * them as one choice so they are set together (the backend refuses an interval without calibration).
 */

export type CalibrationPlanValue = 'none' | 'when_needed' | `${number}`;

export interface CalibrationPlanFields {
  is_calibration_required: boolean;
  calibration_interval_months: number | null;
}

/** Intervals offered in the form; another stored value is added as its own option. */
export const STANDARD_INTERVALS = [3, 6, 12, 24, 36, 60] as const;
export const MAX_INTERVAL_MONTHS = 120;

export function intervalLabel(months: number): string {
  if (months % 12 === 0) {
    const years = months / 12;
    return years === 1 ? 'Every year' : `Every ${years} years`;
  }
  return months === 1 ? 'Every month' : `Every ${months} months`;
}

/** The plan as one short phrase: "Every year", "When needed" or "Not required". */
export function calibrationPlanLabel(required: unknown, months: unknown): string {
  if (!required) return 'Not required';
  const interval = validInterval(months);
  return interval === null ? 'When needed' : intervalLabel(interval);
}

export function validInterval(months: unknown): number | null {
  const value = typeof months === 'string' && months.trim() !== '' ? Number(months) : months;
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_INTERVAL_MONTHS
    ? value
    : null;
}

export function planValueOf(required: unknown, months: unknown): CalibrationPlanValue {
  if (!required) return 'none';
  const interval = validInterval(months);
  return interval === null ? 'when_needed' : `${interval}`;
}

export function planFields(value: unknown): CalibrationPlanFields | null {
  if (value === undefined || value === null || value === '') return null;
  if (value === 'none') return { is_calibration_required: false, calibration_interval_months: null };
  if (value === 'when_needed') return { is_calibration_required: true, calibration_interval_months: null };
  const interval = validInterval(value);
  return interval === null ? null : { is_calibration_required: true, calibration_interval_months: interval };
}

export function calibrationPlanOptions(current?: unknown): { label: string; value: CalibrationPlanValue }[] {
  const intervals: number[] = [...STANDARD_INTERVALS];
  const stored = validInterval(current);
  if (stored !== null && !intervals.includes(stored)) intervals.push(stored);
  intervals.sort((a, b) => a - b);
  return [
    { label: 'Not required', value: 'none' },
    { label: 'Required, when needed (no fixed interval)', value: 'when_needed' },
    ...intervals.map((months) => ({ label: `Required, ${intervalLabel(months).toLowerCase()}`, value: `${months}` as const })),
  ];
}

/** The next due date the interval proposes: `performedAt` plus the interval, same day of month where it exists. */
export function proposedNextDue(performedAt: Date, months: unknown): Date | null {
  const interval = validInterval(months);
  if (interval === null || Number.isNaN(performedAt.getTime())) return null;
  const next = new Date(performedAt.getTime());
  const day = next.getDate();
  next.setDate(1);
  next.setMonth(next.getMonth() + interval);
  const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
  next.setDate(Math.min(day, lastDay));
  return next;
}

/** The next due date a new calibration record starts with: the plan's proposal, or empty without a plan. */
export function initialNextDue(kind: string | undefined, performedAt: Date, months: unknown): Date | null {
  return kind === 'calibration' ? proposedNextDue(performedAt, months) : null;
}

export type NextDueDecision = { action: 'touch' } | { action: 'keep' } | { action: 'set'; value: Date | null };

/**
 * What the record form does with "Next due" after a change. A change to the field itself marks it as the person's
 * own date, which the plan never overwrites again. Until then a change of the done date or the type of work
 * re-proposes it (only calibrations follow the plan).
 */
export function nextDueAfterChange({
  changed, touched, kind, performedAt, months,
}: {
  changed: readonly string[];
  touched: boolean;
  kind: string | undefined;
  performedAt: Date | null | undefined;
  months: unknown;
}): NextDueDecision {
  if (changed.includes('next_due_at')) return { action: 'touch' };
  if (touched || !(changed.includes('performed_at') || changed.includes('kind'))) return { action: 'keep' };
  return { action: 'set', value: performedAt ? initialNextDue(kind, performedAt, months) : null };
}
