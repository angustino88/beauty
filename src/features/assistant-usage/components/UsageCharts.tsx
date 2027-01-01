import dayjs from 'dayjs';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardContent } from '@/components/ui/card';
import { ChartLegend, ChartTooltip, formatCompact, useChartTheme } from '@/shared/charts';
import { formatDate } from '@/shared/utils/formatDate';
import { formatUsd, type UsageChartRow } from '../usage';

const axisDay = (date: unknown) => dayjs(String(date)).format('DD MMM');
const fullDay = (date: unknown) => formatDate(String(date));
const CHART_MARGIN = { top: 8, right: 8, left: 0, bottom: 0 };

/** Tokens and cost per day. The table under them on the page holds the same numbers for screen readers. */
export function UsageCharts({ rows }: { rows: UsageChartRow[] }) {
  const theme = useChartTheme();
  const series = [
    { key: 'newInput', label: 'New input', color: theme.series[0] },
    { key: 'cachedInput', label: 'Cached input', color: theme.series[1] },
    { key: 'output', label: 'Output', color: theme.series[6] },
  ];
  const cursor = { fill: theme.axis, fillOpacity: 0.08 };

  return (
    <div className="tw:grid tw:grid-cols-1 tw:gap-4 tw:lg:grid-cols-2">
      <Card className="tw:min-w-0">
        <CardContent>
          <h2 className="tw:m-0 tw:mb-2 tw:text-md tw:font-strong tw:text-foreground">Tokens per day</h2>
          <ChartLegend items={series} />
          <div className="tw:h-60 tw:w-full" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} margin={CHART_MARGIN}>
                <CartesianGrid {...theme.gridProps} />
                <XAxis dataKey="date" {...theme.axisProps} tickFormatter={axisDay} minTickGap={24} />
                <YAxis {...theme.axisProps} width={44} tickFormatter={(value) => formatCompact(value)} />
                <Tooltip cursor={cursor} content={<ChartTooltip title={fullDay} />} />
                {series.map(({ key, label, color }, index) => (
                  <Bar
                    key={key}
                    dataKey={key}
                    name={label}
                    stackId="tokens"
                    fill={color}
                    stroke={theme.surface}
                    strokeWidth={1}
                    maxBarSize={24}
                    radius={index === series.length - 1 ? [4, 4, 0, 0] : 0}
                    isAnimationActive={false}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
      <Card className="tw:flex tw:min-w-0 tw:flex-col">
        <CardContent className="tw:flex tw:flex-1 tw:flex-col">
          <h2 className="tw:m-0 tw:mb-2 tw:text-md tw:font-strong tw:text-foreground">Estimated cost per day</h2>
          <div className="tw:min-h-60 tw:w-full tw:flex-1" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%" minHeight={240}>
              <BarChart data={rows} margin={CHART_MARGIN}>
                <CartesianGrid {...theme.gridProps} />
                <XAxis dataKey="date" {...theme.axisProps} tickFormatter={axisDay} minTickGap={24} />
                <YAxis {...theme.axisProps} width={56} tickFormatter={(value) => formatUsd(Number(value))} />
                <Tooltip cursor={cursor} content={<ChartTooltip title={fullDay} formatValue={(value) => formatUsd(Number(value))} />} />
                <Bar dataKey="cost" name="Estimated cost" fill={theme.series[0]} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
