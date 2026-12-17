import type {
  PlacedStationReview,
  PlacementFinding,
  PlacementSeverity,
  RoomPlacementReview,
} from '../api/placementReviewApi';

const RANK: Record<PlacementSeverity, number> = { info: 1, warning: 2, error: 3 };

export const SEVERITY_COLOR: Record<PlacementSeverity | 'ok', string> = {
  error: '#ef4444',
  warning: '#f59e0b',
  info: '#38bdf8',
  ok: '#22c55e',
};

/** The worst severity among the findings, or `ok` when there are none worth acting on (info only counts as ok). */
export function worstSeverity(findings: PlacementFinding[]): PlacementSeverity | 'ok' {
  let worst: PlacementSeverity | null = null;
  for (const finding of findings) {
    const severity = finding.severity.value;
    if (worst === null || RANK[severity] > RANK[worst]) worst = severity;
  }
  return worst === null || worst === 'info' ? 'ok' : worst;
}

/** Findings most severe first, keeping the server's order within a severity. */
export function sortFindings(findings: PlacementFinding[]): PlacementFinding[] {
  return findings
    .map((finding, index) => ({ finding, index }))
    .sort((a, b) => RANK[b.finding.severity.value] - RANK[a.finding.severity.value] || a.index - b.index)
    .map(({ finding }) => finding);
}

/** Stations with something to act on first (errors, then warnings), then by grid location. */
export function stationsNeedingAttention(review: RoomPlacementReview | undefined): PlacedStationReview[] {
  if (!review) return [];
  const score = (station: PlacedStationReview) => {
    const worst = worstSeverity(station.findings);
    return worst === 'ok' ? 0 : RANK[worst];
  };
  return [...(review.stations ?? [])].sort(
    (a, b) => score(b) - score(a) || (a.grid_location ?? '').localeCompare(b.grid_location ?? '') || a.station_id - b.station_id,
  );
}

/** Clearance in metres for display, e.g. `1.2 m`; an em dash when unknown. */
export function formatClearance(mm: number | null): string {
  return mm == null ? '—' : `${(mm / 1000).toFixed(1)} m`;
}

/** One line for the drag preview: grid location and the worst finding, or that the spot is clear. */
export function previewLine(station: PlacedStationReview | undefined): { severity: PlacementSeverity | 'ok'; text: string } | null {
  if (!station) return null;
  const where = station.grid_location ? `Grid ${station.grid_location}` : `Slot ${station.slot_code}`;
  const [first] = sortFindings(station.findings).filter((finding) => finding.severity.value !== 'info');
  if (!first) return { severity: 'ok', text: `${where} · clear: aisles and service space meet the rules` };
  return { severity: first.severity.value, text: `${where} · ${first.message}` };
}

/** Short names for the rules, so a marker reads without opening the review. */
const CODE_LABEL: Record<string, string> = {
  outside_room: 'Outside room',
  overlap: 'Overlap',
  front_clearance: 'Front clearance',
  rear_clearance: 'Rear clearance',
  narrow_cold_aisle: 'Narrow cold aisle',
  intake_faces_exhaust: 'Intake faces exhaust',
  intake_in_hot_aisle: 'Intake in hot aisle',
  exhaust_into_cold_aisle: 'Exhaust into cold aisle',
  electrical_working_space: 'Electrical working space',
  off_grid_rotation: 'Off-grid rotation',
  rack_without_units: 'Rack size not set',
  rack_model_not_rack: 'Not a rack model',
};

export function findingLabel(code: string): string {
  return CODE_LABEL[code] ?? code.replaceAll('_', ' ');
}
