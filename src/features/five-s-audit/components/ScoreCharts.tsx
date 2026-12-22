import { PILLARS, pillarColor } from '../utils/pillars';

type PillarPct = Partial<Record<string, number | null>> | null | undefined;

/** Five horizontal bars, one per pillar, with the previous audit as a thin marker. */
export function PillarBars({ current, previous }: { current: PillarPct; previous?: PillarPct }) {
  return (
    <div className="tw:flex tw:flex-col tw:gap-3">
      {PILLARS.map((pillar) => {
        const value = current?.[pillar.value] ?? null;
        const before = previous?.[pillar.value] ?? null;
        return (
          <div key={pillar.value} className="tw:grid tw:grid-cols-[112px_1fr_48px] tw:items-center tw:gap-3">
            <span className="tw:text-sm tw:text-text-secondary">{pillar.label}</span>
            <div className="tw:relative tw:h-2 tw:rounded-full tw:bg-surface-muted" aria-hidden="true">
              {value !== null && (
                <div
                  className="tw:absolute tw:inset-y-0 tw:left-0 tw:rounded-full"
                  style={{ width: `${value}%`, background: pillarColor(pillar.value) }}
                />
              )}
              {before !== null && (
                <div className="tw:absolute tw:-inset-y-1 tw:w-0.5 tw:bg-text-secondary" style={{ left: `${before}%` }} />
              )}
            </div>
            <span className="tw:text-right tw:text-sm tw:font-semibold tw:tabular-nums">
              {value === null ? 'N/A' : `${value}%`}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Space left and right of the radar for the longer pillar names. */
const LABEL_ROOM = 48;

/** A small radar of the five pillars (0 to 100%), drawn in SVG on the theme tokens. */
export function ScoreRadar({ current, previous, size = 200 }: { current: PillarPct; previous?: PillarPct; size?: number }) {
  const center = size / 2;
  const radius = size / 2 - 28;
  const point = (index: number, pct: number) => {
    const angle = (Math.PI * 2 * index) / PILLARS.length - Math.PI / 2;
    return [center + Math.cos(angle) * radius * (pct / 100), center + Math.sin(angle) * radius * (pct / 100)];
  };
  const polygon = (values: PillarPct) =>
    PILLARS.map((pillar, index) => point(index, values?.[pillar.value] ?? 0).join(',')).join(' ');
  return (
    <svg width={size + 2 * LABEL_ROOM} height={size} viewBox={`${-LABEL_ROOM} 0 ${size + 2 * LABEL_ROOM} ${size}`} role="img" aria-label="Pillar scores">
      {[25, 50, 75, 100].map((ring) => (
        <polygon key={ring} points={PILLARS.map((_, i) => point(i, ring).join(',')).join(' ')} fill="none" stroke="var(--lm-border)" />
      ))}
      {previous && <polygon points={polygon(previous)} fill="none" stroke="var(--lm-text-tertiary)" strokeDasharray="4 3" />}
      <polygon points={polygon(current)} fill="var(--lm-primary-bg)" stroke="var(--lm-primary)" strokeWidth={2} />
      {PILLARS.map((pillar, index) => {
        const [x, y] = point(index, 112);
        return (
          <text key={pillar.value} x={x} y={y} textAnchor={Math.abs(x - center) < radius / 2 ? 'middle' : x > center ? 'start' : 'end'} dominantBaseline="middle" fontSize={11} fill="var(--lm-text-secondary)">
            {pillar.label}
          </text>
        );
      })}
    </svg>
  );
}

interface TrendPoint {
  audit_id: number;
  conducted_date: string | null;
  total_pct: number | null;
}

/**
 * The total score of one place across its audits, oldest on the left, with the good and poor lines of the
 * checklist. The current audit's point is larger.
 */
export function ScoreTrend({
  points,
  currentId,
  goodFrom,
  poorBelow,
  height = 140,
}: {
  points: readonly TrendPoint[];
  currentId?: number;
  /** The checklist's band edges; left out when the audits may use different checklists. */
  goodFrom?: number;
  poorBelow?: number;
  height?: number;
}) {
  const scored = points.filter((point) => point.total_pct !== null);
  if (scored.length < 2) return null;
  const width = 480;
  const pad = { top: 10, right: 12, bottom: 22, left: 32 };
  const x = (index: number) => pad.left + (index * (width - pad.left - pad.right)) / (scored.length - 1);
  const y = (pct: number) => pad.top + ((100 - pct) * (height - pad.top - pad.bottom)) / 100;
  const line = scored.map((point, index) => `${index === 0 ? 'M' : 'L'}${x(index)},${y(point.total_pct!)}`).join(' ');
  const label = (date: string | null) => (date ? new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '');
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="tw:w-full" role="img" aria-label={`Score over the last ${scored.length} audits`}>
      {[0, 50, 100].map((pct) => (
        <g key={pct}>
          <line x1={pad.left} x2={width - pad.right} y1={y(pct)} y2={y(pct)} stroke="var(--lm-border)" strokeWidth={1} />
          <text x={pad.left - 6} y={y(pct) + 4} textAnchor="end" fontSize={10} fill="var(--lm-text-tertiary)">
            {pct}
          </text>
        </g>
      ))}
      {goodFrom !== undefined && <line x1={pad.left} x2={width - pad.right} y1={y(goodFrom)} y2={y(goodFrom)} stroke="var(--lm-success-solid)" strokeDasharray="4 3" strokeWidth={1} />}
      {poorBelow !== undefined && <line x1={pad.left} x2={width - pad.right} y1={y(poorBelow)} y2={y(poorBelow)} stroke="var(--lm-danger-solid)" strokeDasharray="4 3" strokeWidth={1} />}
      <path d={line} fill="none" stroke="var(--lm-primary)" strokeWidth={2} />
      {scored.map((point, index) => (
        <g key={point.audit_id}>
          <circle cx={x(index)} cy={y(point.total_pct!)} r={point.audit_id === currentId ? 5 : 3} fill="var(--lm-primary)">
            <title>{`${label(point.conducted_date)}: ${point.total_pct}%`}</title>
          </circle>
          {(index === 0 || index === scored.length - 1 || scored.length <= 8) && (
            <text x={x(index)} y={height - 6} textAnchor="middle" fontSize={10} fill="var(--lm-text-tertiary)">
              {label(point.conducted_date)}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
