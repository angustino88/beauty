import dayjs from "dayjs";
import { memo } from "react";
import { useLabsAnalyticsBenchGroupRetrieveQuery } from "@/shared/api/generated/api";
import { mapLabGroupSummary } from '../../mapper';
import { analyticsColumnIndex } from "../../utils/charts";
import { exportRowsToExcel } from "../../utils/export";
import { LabGroupChart } from "../charts";
import { ChartCard } from "../ChartCard";

interface Props {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
}

export const LabGroupCard = memo(function LabGroupCard({
  isOpen,
  onOpen,
  onClose,
}: Props) {
  const { data: response, isFetching, isError, refetch } = useLabsAnalyticsBenchGroupRetrieveQuery();
  const data = response ? mapLabGroupSummary(response) : undefined;
  const activeGroups = data ? data.filter((entry) => entry.entries > 0).length : 0;
  const dateLabel = `Right now · ${dayjs().format("DD MMM YYYY")}`;
  const subtitle = activeGroups > 0
    ? `${activeGroups.toLocaleString()} ${activeGroups === 1 ? "group" : "groups"} · ${dateLabel}`
    : dateLabel;
  return (
    <ChartCard
      id={0}
      title="Benches per group"
      description="How many benches each bench group holds right now."
      subtitle={subtitle}
      loading={isFetching}
      error={isError}
      onRetry={refetch}
      component={<LabGroupChart dataSource={data ?? []} expanded={isOpen} />}
      onExport={
        data
          ? () =>
              void exportRowsToExcel(
                data,
                analyticsColumnIndex.labGroup,
                "Benches_per_group",
                "Benches per group",
              )
          : undefined
      }
      isOpen={isOpen}
      onOpen={onOpen}
      onClose={onClose}
    />
  );
});
