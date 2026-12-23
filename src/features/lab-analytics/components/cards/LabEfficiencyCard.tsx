import { memo, useState } from "react";
import { useGetLabEfficiencyQuery } from "../../api/chartEndpoints";
import { analyticsColumnIndex, DEFAULT_DURATION } from "../../utils/charts";
import { exportRowsToExcel } from "../../utils/export";
import { getChartSubtitle, getPeriodError } from "../../utils";
import type { ChartDurationParams } from "../../types";
import { LabEfficiencyChart } from "../charts";
import { OrderRankDateFilter } from "../filters";
import { ChartCard } from "../ChartCard";

interface Props {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
}

export const LabEfficiencyCard = memo(function LabEfficiencyCard({
  isOpen,
  onOpen,
  onClose,
}: Props) {
  const [filters, setFilters] = useState<ChartDurationParams>(DEFAULT_DURATION);
  const { data, isFetching, isError, error, refetch } = useGetLabEfficiencyQuery(filters);
  return (
    <ChartCard
      id={2}
      title="Bench utilization"
      description="Hours each bench was in use, evenings and weekends included, as a share of official working hours. Overlapping logins count once."
      subtitle={getChartSubtitle(filters)}
      loading={isFetching}
      error={isError}
      periodError={getPeriodError(error)}
      onRetry={refetch}
      component={<LabEfficiencyChart dataSource={data ?? []} />}
      onExport={
        data && !isError
          ? () =>
              void exportRowsToExcel(
                data,
                analyticsColumnIndex.labEfficiency,
                "Bench_utilization",
                "Bench utilization",
              )
          : undefined
      }
      filters={
        <OrderRankDateFilter
          filterParams={filters}
          onChange={setFilters}
        />
      }
      isOpen={isOpen}
      onOpen={onOpen}
      onClose={onClose}
    />
  );
});
