import { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ChartTooltip } from './ChartParts';
import { filterDonutSlices, getDonutGeometry, prepareDonutSlices, type DonutSlice } from './donut';
import { formatNumber, formatPercent } from './format';
import { useChartTheme } from './useChartTheme';
import styles from './charts.module.css';

export type { DonutSlice } from './donut';

/**
 * Donut with the total in the centre and an independently scrollable value/share
 * legend beside it. Slices without an explicit colour take the categorical chart palette.
 * When `maxSlices` is set and at least two tail slices remain, the tail is rolled into
 * an expandable "Other" slice so the ring stays legible at high cardinality.
 */
export function DonutChart({
  data,
  totalLabel = 'Total',
  height = 260,
  unit,
  maxSlices,
  otherLabel,
  legendMaxHeight,
  searchPlaceholder = 'Filter items…',
}: {
  data: DonutSlice[];
  totalLabel?: string;
  height?: number;
  unit?: string;
  maxSlices?: number;
  otherLabel?: (count: number) => string;
  legendMaxHeight?: number;
  searchPlaceholder?: string;
}) {
  const theme = useChartTheme();
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState('');

  const { pieSlices, primarySlices, overflowSlices, otherSlice, total, totalCount } = useMemo(
    () =>
      prepareDonutSlices(data, {
        palette: theme.series,
        otherColor: theme.tone.neutral,
        maxSlices,
        otherLabel,
      }),
    [data, theme.series, theme.tone.neutral, maxSlices, otherLabel],
  );

  const { paddingAngle, cornerRadius } = getDonutGeometry(pieSlices.length);
  const hasOverflow = overflowSlices.length > 0 && otherSlice !== null;
  const isExpanded = hasOverflow && showAll;
  const resolvedLegendMaxHeight = legendMaxHeight ?? Math.max(height + 56, 316);

  const visibleLegendSlices = useMemo(() => {
    if (!isExpanded) return primarySlices;
    const allSlices = [...primarySlices, ...overflowSlices];
    return filterDonutSlices(allSlices, query);
  }, [isExpanded, primarySlices, overflowSlices, query]);

  const handleToggleAll = () => {
    setShowAll((prev) => {
      if (prev) setQuery('');
      return !prev;
    });
  };

  return (
    <div className={styles.donut}>
      <div className={styles.donutChart} style={{ height }}>
        <div className={styles.donutCenter}>
          <strong>{formatNumber(total)}</strong>
          <span>{totalLabel}</span>
        </div>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={pieSlices}
              dataKey="value"
              nameKey="label"
              innerRadius="68%"
              outerRadius="96%"
              paddingAngle={paddingAngle}
              cornerRadius={cornerRadius}
              stroke="none"
              startAngle={90}
              endAngle={-270}
              isAnimationActive={false}
            >
              {pieSlices.map((slice) => <Cell key={slice.key} fill={slice.fill} />)}
            </Pie>
            <Tooltip
              wrapperStyle={{ zIndex: 10 }}
              content={<ChartTooltip formatValue={(v) => `${formatNumber(v)}${unit ? ` ${unit}` : ''} · ${formatPercent(Number(v), total)}`} />}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className={styles.donutLegendWrap} style={{ maxHeight: resolvedLegendMaxHeight }}>
        {isExpanded && (
          <div className={styles.donutLegendControls}>
            {totalCount >= 12 && (
              <input
                type="search"
                className={styles.donutSearch}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
              />
            )}
            <button type="button" className={styles.donutCollapseBtn} onClick={handleToggleAll}>
              Show top {primarySlices.length}
            </button>
          </div>
        )}
        <ul className={styles.donutLegend}>
          {visibleLegendSlices.map((slice) => (
            <li key={slice.key}>
              <i style={{ background: slice.fill }} />
              <span className={styles.donutLabel} title={slice.label}>{slice.label}</span>
              <strong>{formatNumber(slice.value)}</strong>
              <em>{formatPercent(slice.value, total)}</em>
            </li>
          ))}
          {isExpanded && visibleLegendSlices.length === 0 && (
            <li className={styles.donutLegendEmpty}>No matching items</li>
          )}
          {hasOverflow && !isExpanded && otherSlice && (
            <li className={styles.donutOtherRow}>
              <button
                type="button"
                className={styles.donutOtherToggle}
                onClick={handleToggleAll}
                aria-expanded={false}
                title={`Show all ${totalCount} items`}
              >
                <i style={{ background: otherSlice.fill }} />
                <span className={styles.donutLabel} title={otherSlice.label}>
                  {otherSlice.label}
                </span>
                <strong>{formatNumber(otherSlice.value)}</strong>
                <em>{formatPercent(otherSlice.value, total)}</em>
              </button>
            </li>
          )}
        </ul>
        {hasOverflow && !isExpanded && (
          <button type="button" className={styles.donutExpandLink} onClick={handleToggleAll}>
            Show all {totalCount.toLocaleString()}
          </button>
        )}
      </div>
    </div>
  );
}
