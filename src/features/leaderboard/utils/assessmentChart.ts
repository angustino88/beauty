import type { AssessmentKpiResult } from '../types';

/**
 * Chart geometry for the KPI assessment. Every KPI is oriented so that further out (or further right)
 * is better: a "lower is better" KPI is plotted as its complement under a positive name, e.g.
 * "Ad-hoc Session Rate 14%" becomes "Pre-booked Session Rate 86%". Tooltips still show the raw figure.
 */

const POSITIVE_NAME: Record<string, string> = {
  ad_hoc_session_rate: 'Pre-booked Session Rate',
  reserved_unused_rate: 'Reserved Time Used',
};

export interface OrientedKpi {
  key: string;
  /** Name for the better-is-more orientation. */
  axis: string;
  /** Original KPI name and raw values, for tooltips and text. */
  label: string;
  raw: number | null;
  rawPrevious: number | null;
  rawTarget: number | null;
  unit: AssessmentKpiResult['unit'];
  isHigherBetter: boolean;
  /** 0–100, better is more. */
  current: number | null;
  previous: number | null;
  target: number;
  status: AssessmentKpiResult['status'];
}

const oriented = (value: number | null, isHigherBetter: boolean) =>
  value == null ? null : Math.round((isHigherBetter ? value : 1 - value) * 100);

/** An hours KPI is plotted as progress to its target (the target ring is 100), capped at 120. */
const hoursShare = (value: number | null, target: number | null) =>
  value == null || !target ? null : Math.round(Math.min(1.2, value / target) * 100);

export function orientKpis(kpis: AssessmentKpiResult[]): OrientedKpi[] {
  return kpis.map((kpi) => kpi.unit === 'hours' ? ({
    key: kpi.kpi.value,
    axis: kpi.kpi.label,
    label: kpi.kpi.label,
    raw: kpi.value,
    rawPrevious: kpi.previous_value,
    rawTarget: kpi.target,
    unit: kpi.unit,
    isHigherBetter: true,
    current: hoursShare(kpi.value, kpi.target),
    previous: hoursShare(kpi.previous_value, kpi.target),
    target: 100,
    status: kpi.status,
  }) : ({
    key: kpi.kpi.value,
    axis: kpi.is_higher_better ? kpi.kpi.label : POSITIVE_NAME[kpi.kpi.value] ?? `Not ${kpi.kpi.label.toLowerCase()}`,
    label: kpi.kpi.label,
    raw: kpi.value,
    rawPrevious: kpi.previous_value,
    rawTarget: kpi.target,
    unit: kpi.unit,
    isHigherBetter: kpi.is_higher_better,
    current: oriented(kpi.value, kpi.is_higher_better),
    previous: oriented(kpi.previous_value, kpi.is_higher_better),
    target: oriented(kpi.target, kpi.is_higher_better) ?? 0,
    status: kpi.status,
  }));
}

export interface RadarData {
  rows: OrientedKpi[];
  /** The previous polygon is drawn only when every axis has a previous value; a partial one would mislead. */
  hasPrevious: boolean;
}

/** Axes for the radar: KPIs that apply this period. A radar needs at least three. */
export function radarData(kpis: AssessmentKpiResult[]): RadarData | null {
  const rows = orientKpis(kpis).filter((row) => row.current != null);
  if (rows.length < 3) return null;
  return { rows, hasPrevious: rows.every((row) => row.previous != null) };
}

export const pct = (value: number | null | undefined) => (value == null ? '—' : `${Math.round(value * 100)}%`);

/** A KPI figure in its unit: ratios as percentages, hours as hours. */
export const formatKpi = (value: number | null | undefined, unit: AssessmentKpiResult['unit'] = 'ratio') =>
  unit === 'hours' ? (value == null ? '—' : `${Math.round(value * 10) / 10} h`) : pct(value);

/**
 * Progress towards the target, 0–1, as the server scores it: a "higher is better" KPI reaches 1 at the
 * target; a "lower is better" KPI is 1 up to its ceiling and falls to 0 at 100 %.
 */
export function attainment(value: number | null, target: number | null, isHigherBetter: boolean): number | null {
  if (value == null || target == null) return null;
  if (isHigherBetter) return target > 0 ? Math.min(1, value / target) : 1;
  if (value <= target) return 1;
  return Math.max(0, 1 - (value - target) / (1 - target));
}
