import type { Threshold, ThresholdBounds } from './types';

export const BOUND_KEYS = ['critical_low', 'warning_low', 'warning_high', 'critical_high'] as const;
export type BoundKey = (typeof BOUND_KEYS)[number];

export const BOUND_LABEL: Record<BoundKey, string> = {
  critical_low: 'Critical below',
  warning_low: 'Warning below',
  warning_high: 'Warning above',
  critical_high: 'Critical above',
};

export type BoundValues = Partial<Record<BoundKey, number | null>>;

/**
 * The same rules the server enforces (so the form can say what is wrong before saving): at least one
 * bound, and the bounds that are set increase from critical low to critical high.
 */
export function boundsProblem(values: BoundValues): string | null {
  const set = BOUND_KEYS.filter((key) => values[key] != null).map((key) => [key, values[key] as number] as const);
  if (!set.length) return 'Set at least one bound.';
  for (let index = 1; index < set.length; index += 1) {
    const [previousKey, previous] = set[index - 1];
    const [key, value] = set[index];
    if (value < previous) return `${BOUND_LABEL[key]} must not be lower than ${BOUND_LABEL[previousKey].toLowerCase()}.`;
  }
  return null;
}

/** Form numbers to the API's decimal strings; an empty bound is sent as null (cleared). */
export function toBoundsBody(values: BoundValues, relativeToCapacity: boolean): ThresholdBounds {
  const body: ThresholdBounds = { relative_to: relativeToCapacity ? 'power_capacity' : '' };
  for (const key of BOUND_KEYS) body[key] = values[key] == null ? null : String(values[key]);
  return body;
}

export function fromThreshold(threshold: Threshold): BoundValues {
  return Object.fromEntries(
    BOUND_KEYS.map((key) => [key, threshold[key] == null ? null : Number(threshold[key])]),
  ) as BoundValues;
}

/** "< 10 · > 30" style summary of one band, with "%" when relative to capacity. */
export function describeBand(low: string | null, high: string | null, percent: boolean): string {
  const unit = percent ? ' %' : '';
  const format = (value: string) => `${Number(value)}${unit}`;
  const parts = [low != null && `< ${format(low)}`, high != null && `> ${format(high)}`].filter(Boolean);
  return parts.length ? parts.join(' · ') : '—';
}
