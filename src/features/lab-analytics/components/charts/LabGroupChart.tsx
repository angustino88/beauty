import { ChartEmpty, DonutChart } from '@/shared/charts';
import type { LabGroupChartEntry } from '../../types';

const formatOtherGroups = (count: number) => `Other (${count} ${count === 1 ? 'group' : 'groups'})`;

export function LabGroupChart({ dataSource, expanded = false }: { dataSource: LabGroupChartEntry[]; expanded?: boolean }) {
  if (!dataSource.some((entry) => entry.entries > 0)) return <ChartEmpty />;
  return (
    <DonutChart
      totalLabel="Benches"
      height={expanded ? 320 : 260}
      legendMaxHeight={expanded ? 420 : 316}
      maxSlices={7}
      otherLabel={formatOtherGroups}
      searchPlaceholder="Filter groups…"
      data={[...dataSource]
        .sort((a, b) => b.entries - a.entries)
        .map((entry, index) => ({
          key: entry.lab_group != null ? `group-${entry.lab_group}` : `ungrouped-${index}`,
          label: entry.lab_group_name ?? 'Ungrouped',
          value: entry.entries,
        }))}
    />
  );
}
