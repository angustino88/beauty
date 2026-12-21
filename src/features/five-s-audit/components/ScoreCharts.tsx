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
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Pillar scores">
      {[25, 50, 75, 100].map((ring) => (
        <polygon key={ring} points={PILLARS.map((_, i) => point(i, ring).join(',')).join(' ')} fill="none" stroke="var(--lm-border)" />
      ))}
      {previous && <polygon points={polygon(previous)} fill="none" stroke="var(--lm-text-tertiary)" strokeDasharray="4 3" />}
      <polygon points={polygon(current)} fill="var(--lm-primary-bg)" stroke="var(--lm-primary)" strokeWidth={2} />
      {PILLARS.map((pillar, index) => {
        const [x, y] = point(index, 118);
        return (
          <text key={pillar.value} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize={11} fill="var(--lm-text-secondary)">
            {pillar.label}
          </text>
        );
      })}
    </svg>
  );
}
