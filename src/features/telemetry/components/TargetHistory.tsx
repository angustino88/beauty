import { Empty, Segmented, Skeleton, Space, Typography } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { useMemo, useState } from 'react';
import { InlineAlert } from '@/shared/notifications';
import { useGetTargetHistoryQuery } from '../api';
import { HISTORY_RANGES, historyWindow, nearestPoint, plotSeries, type HistoryRange, type PlotPoint } from '../historyChart';
import type { HistorySeries, TargetType } from '../types';
import dayjs from 'dayjs';
import { formatDateTime } from '@/shared/utils/formatDate';

const WIDTH = 560;
const HEIGHT = 120;
const LEFT = 44;
const BOTTOM = 18;
const BUCKET_MS = { raw: 60_000, '1m': 60_000, '1h': 3_600_000 } as const;

const formatValue = (value: number) => (Math.abs(value) >= 100 ? value.toFixed(0) : value.toFixed(1));
const formatTime = (t: number, long: boolean) => dayjs(t).format(long ? 'DD MMM, HH:mm' : 'HH:mm');

/** History of what is measured about a target: one small chart per metric (each on its own scale). */
export function TargetHistory({ type, id }: { type: TargetType; id: number }) {
  const [range, setRange] = useState<HistoryRange>('24h');
  const [view, setView] = useState<'chart' | 'table'>('chart');
  // The window is fixed when the range is chosen, so the query does not change on every render.
  const period = useMemo(() => historyWindow(range), [range]);
  const { data, isFetching, isError, refetch } = useGetTargetHistoryQuery({ type, id, ...period });

  return (
    <div>
      <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 8 }}>
        <Typography.Title level={5} style={{ margin: 0 }}>History</Typography.Title>
        <Space>
          <Segmented<HistoryRange>
            size="small"
            value={range}
            onChange={setRange}
            options={(Object.keys(HISTORY_RANGES) as HistoryRange[]).map((key) => ({ value: key, label: HISTORY_RANGES[key].label }))}
          />
          <Segmented<'chart' | 'table'> size="small" value={view} onChange={setView} options={[{ value: 'chart', label: 'Chart' }, { value: 'table', label: 'Table' }]} />
        </Space>
      </Space>
      {isError ? (
        <InlineAlert variant="warning" title="Unable to load history" onRetry={() => void refetch()} />
      ) : !data && isFetching ? (
        <Skeleton active paragraph={{ rows: 3 }} />
      ) : !data?.series.length ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No readings in this period." />
      ) : (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          {data.series.map((series) => {
            const key = `${series.target.type}-${series.target.id}-${series.metric.id}-${series.channel?.id ?? 'all'}`;
            return view === 'chart'
              ? <SeriesChart key={key} series={series} from={Date.parse(data.starts_at)} to={Date.parse(data.ends_at)} bucketMs={BUCKET_MS[data.resolution.value]} long={range === '7d'} />
              : <SeriesTable key={key} series={series} />;
          })}
        </Space>
      )}
    </div>
  );
}

function seriesTitle(series: HistorySeries) {
  return `${series.metric.name} (${series.unit})${series.channel ? ` · ${series.channel.name}` : ''}`;
}

function SeriesChart({ series, from, to, bucketMs, long }: { series: HistorySeries; from: number; to: number; bucketMs: number; long: boolean }) {
  const plot = useMemo(() => plotSeries(series, { from, to, width: WIDTH - LEFT, height: HEIGHT - BOTTOM, bucketMs }), [series, from, to, bucketMs]);
  const [hover, setHover] = useState<PlotPoint | null>(null);
  const last = plot.points[plot.points.length - 1];

  return (
    <figure style={{ margin: 0 }}>
      <figcaption style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--lm-text-xs)', color: 'var(--lm-text-secondary)', marginBottom: 4 }}>
        <span style={{ fontWeight: 600, color: 'var(--lm-text)' }}>{seriesTitle(series)}</span>
        {last && <span>Latest {formatValue(last.value)} {series.unit}</span>}
      </figcaption>
      <div style={{ position: 'relative' }}>
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          width="100%"
          role="img"
          aria-label={`${seriesTitle(series)}, ${plot.points.length} points from ${formatValue(plot.min)} to ${formatValue(plot.max)}`}
          style={{ display: 'block', overflow: 'visible' }}
          onPointerLeave={() => setHover(null)}
          onPointerMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const x = ((event.clientX - box.left) / box.width) * WIDTH - LEFT;
            setHover(nearestPoint(plot.points, x));
          }}
        >
          <g transform={`translate(${LEFT},0)`}>
            {plot.ticks.map((tick) => (
              <g key={tick.value}>
                <line x1={0} x2={WIDTH - LEFT} y1={tick.y} y2={tick.y} stroke="var(--lm-border-subtle)" strokeWidth={1} />
                <text x={-6} y={tick.y} dy="0.32em" textAnchor="end" fontSize={10} fill="var(--lm-text-tertiary)">{formatValue(tick.value)}</text>
              </g>
            ))}
            <text x={0} y={HEIGHT - 4} fontSize={10} fill="var(--lm-text-tertiary)">{formatTime(from, long)}</text>
            <text x={WIDTH - LEFT} y={HEIGHT - 4} textAnchor="end" fontSize={10} fill="var(--lm-text-tertiary)">{formatTime(to, long)}</text>
            <path d={plot.path} fill="none" stroke="var(--lm-primary)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {hover && (
              <g pointerEvents="none">
                <line x1={hover.x} x2={hover.x} y1={0} y2={HEIGHT - BOTTOM} stroke="var(--lm-border-strong)" strokeWidth={1} />
                <circle cx={hover.x} cy={hover.y} r={4} fill="var(--lm-primary)" stroke="var(--lm-surface)" strokeWidth={2} />
              </g>
            )}
            {/* Full-height hit area: the crosshair follows the pointer anywhere over the plot. */}
            <rect x={0} y={0} width={WIDTH - LEFT} height={HEIGHT - BOTTOM} fill="transparent" />
          </g>
        </svg>
        {hover && (
          <div
            role="status"
            style={{
              position: 'absolute', top: 0, pointerEvents: 'none',
              left: `${((hover.x + LEFT) / WIDTH) * 100}%`,
              transform: hover.x > (WIDTH - LEFT) / 2 ? 'translateX(calc(-100% - 8px))' : 'translateX(8px)',
              background: 'var(--lm-surface-raised)', border: '1px solid var(--lm-border)', borderRadius: 6,
              padding: '4px 8px', fontSize: 'var(--lm-text-xs)', color: 'var(--lm-text)', whiteSpace: 'nowrap', boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
            }}
          >
            <div style={{ color: 'var(--lm-text-secondary)' }}>{formatTime(hover.t, true)}</div>
            <div style={{ fontWeight: 600 }}>{formatValue(hover.value)} {series.unit}</div>
          </div>
        )}
      </div>
    </figure>
  );
}

function SeriesTable({ series }: { series: HistorySeries }) {
  return (
    <div>
      <Typography.Text strong>{seriesTitle(series)}</Typography.Text>
      <Table
        size="small"
        rowKey="observed_at"
        dataSource={[...series.points].reverse()}
        pagination={{ pageSize: 10, size: 'small', showSizeChanger: false }}
        columns={[
          { title: 'Time', dataIndex: 'observed_at', render: (value: string) => formatDateTime(value) },
          { title: 'Value', dataIndex: 'value', align: 'right' },
          { title: 'Min', dataIndex: 'min', align: 'right' },
          { title: 'Max', dataIndex: 'max', align: 'right' },
        ]}
      />
    </div>
  );
}

export default TargetHistory;
