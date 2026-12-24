import { ChartEmpty, RankedList, useChartTheme } from '@/shared/charts';
import type { LabEfficiencyChartEntry } from '../../types';

/** Utilization % per bench, with its computers, bookings and working hours in use as context. */
export function LabEfficiencyChart({ dataSource }: { dataSource: LabEfficiencyChartEntry[] }) {
  const theme = useChartTheme();
  if (!dataSource.length) return <ChartEmpty />;
  return (
    <RankedList
      color={theme.series[0]}
      showShare={false}
      formatValue={(value) => `${Math.round(value * 10) / 10}%`}
      items={dataSource.map((entry, index) => ({
        // Bench names can repeat.
        key: `${entry.lab_name}-${entry.computer_name}-${index}`,
        label: entry.lab_name,
        value: entry.efficiency,
        max: 100,
        detail: `${entry.computer_name} · ${entry.booking} ${entry.booking === 1 ? 'booking' : 'bookings'} · ${Math.round(entry.duration * 10) / 10} working h used`,
        color: entry.efficiency < 70 ? theme.tone.warning : undefined,
      }))}
    />
  );
}
