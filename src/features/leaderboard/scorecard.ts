/**
 * Headline KPI targets of the member and bench scorecards, mirrored from the backend
 * (core/labs/features/leaderboard/queries/scorecard.py) so the board can colour each figure.
 * The score itself always comes from the server.
 */

export type KpiTone = 'met' | 'near' | 'below' | 'none';

export interface KpiTarget {
  target: number;
  isHigherBetter?: boolean;
  unit?: 'ratio' | 'hours';
}

export const MEMBER_TARGETS = {
  booking_attendance: { target: 0.9 },
  booking_utilization: { target: 0.75 },
  early_release_rate: { target: 0.8 },
} satisfies Record<string, KpiTarget>;

export const BENCH_TARGETS = {
  availability: { target: 0.95 },
  utilization_rate: { target: 0.6 },
  booking_fill: { target: 0.5 },
  reserved_unused_rate: { target: 0.1, isHigherBetter: false },
} satisfies Record<string, KpiTarget>;

const NEAR_MARGIN = 0.15;
const NEAR_HOURS_SHARE = 0.85;

/** On target, near target (within 15 points, or 85 % of an hours target) or below — as the server rates it. */
export function kpiTone(value: number | null | undefined, kpi: KpiTarget | null | undefined): KpiTone {
  if (value == null || kpi == null) return 'none';
  const { target, isHigherBetter = true, unit = 'ratio' } = kpi;
  if (isHigherBetter) {
    const near = unit === 'hours' ? target * NEAR_HOURS_SHARE : target - NEAR_MARGIN;
    return value >= target ? 'met' : value >= near ? 'near' : 'below';
  }
  return value <= target ? 'met' : value <= target + NEAR_MARGIN ? 'near' : 'below';
}

/** Score bands of the assessment rating: 85 exceeds, 70 meets, 50 partially meets. */
export function scoreTone(score: number | null | undefined): KpiTone {
  if (score == null) return 'none';
  return score >= 85 ? 'met' : score >= 70 ? 'near' : 'below';
}
