// src/features/dashboard/components/BenchTable.tsx
import React, { memo, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { phoneColumns } from "@/components/tables/phoneColumns";
import { Table } from "@/components/tables/Table";
import {
  ClearOutlined,
  UndoOutlined,
  StarFilled,
  StarOutlined,
} from "@/shared/icons";
import { useNavigate } from "react-router-dom";
import { FullTextSearch } from "@/components/inputs/FullTextSearch";
import { TooltipButton } from "@/components/layout/TooltipButton";
import styles from "./BenchTable.module.css";
import { buildColumns } from "./BenchTable.columns";
import { useDashboardRealtime } from "../hooks/useDashboardRealtime";
import { useFilterDropdownGuard } from "../hooks/useFilterDropdownGuard";
import { useDownloadRdpFileMutation, useGetBenchFilterOptionsQuery } from "../api";
import type { DashboardState } from "../hooks/useDashboardState";
import type { DashboardBench, DashboardComputer } from "../types";
import type { MouseEvent } from "react";
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { getApiErrorMessage, notify } from '@/shared/notifications';

function breakpoint(minWidth: number) {
  const query = window.matchMedia(`(min-width: ${minWidth}px)`);
  return {
    read: () => query.matches,
    subscribe(listener: () => void) {
      query.addEventListener("change", listener);
      return () => query.removeEventListener("change", listener);
    },
  };
}

const large = breakpoint(992);
const small = breakpoint(576);

export interface BenchTableProps {
  data: DashboardBench[];
  totalCount: number;
  isLoading: boolean;
  /** The list did not load; the page shows the alert, so the table must not claim there are no benches. */
  failed: boolean;
  refetch: () => void;
  state: DashboardState;
  handleFavoriteClick: (
    benchId: number,
    isFavorite: boolean,
    e: MouseEvent,
  ) => void;
  openModal: (id: number) => void;
  /** Dropdown options for the sample and license filters, taken from the loaded page. */
  sampleFilters: Array<{ text: string; value: string }>;
  licenseFilters: Array<{ text: string; value: string }>;
}

export const BenchTable = memo(function BenchTable({
  data,
  totalCount,
  isLoading,
  failed,
  refetch,
  state,
  handleFavoriteClick,
  openModal,
  sampleFilters,
  licenseFilters,
}: BenchTableProps) {
  const lg = React.useSyncExternalStore(large.subscribe, large.read);
  const sm = React.useSyncExternalStore(small.subscribe, small.read);
  const navigate = useNavigate();

  const { data: filterOptions } = useGetBenchFilterOptionsQuery();
  const { columnFilters } = state;
  const hasFilters = Boolean(
    state.search.trim() || state.summaryStatus || state.showFavoritesOnly
      || columnFilters.status.length || columnFilters.lab_group_ids.length
      || columnFilters.sample_filter_values.length || columnFilters.license_filter_values.length,
  );
  const { makeFilterDropdownHandler, isAnyFilterOpen } =
    useFilterDropdownGuard();

  useDashboardRealtime({ isAnyFilterOpen });

  const filterHandlers = useMemo(
    () => ({
      bench_group: makeFilterDropdownHandler("bench_group"),
      status: makeFilterDropdownHandler("status"),
      samples: makeFilterDropdownHandler("samples"),
      licenses: makeFilterDropdownHandler("licenses"),
    }),
    [makeFilterDropdownHandler],
  );

  const onRow = useCallback(
    (record: { id: number }) => ({
      onClick: (e: React.MouseEvent) => {
        const target = e.target as HTMLElement;
        if (target.closest("button, a")) return;
        openModal(record.id);
      },
    }),
    [openModal],
  );

  const [requestRdpFile] = useDownloadRdpFileMutation();
  const downloadRdpFile = useCallback(
    async (computer: DashboardComputer) => {
      const name = computer.name || computer.sku || `computer-${computer.id}`;
      try {
        await requestRdpFile({ computerId: computer.id, filename: `${computer.sku || name}.rdp` }).unwrap();
      } catch (error: unknown) {
        notify.error(`Unable to download the remote desktop file for ${name}`, {
          description: getApiErrorMessage(error, 'Please try again.'),
        });
      }
    },
    [requestRdpFile],
  );

  const desktopColumns = useMemo(
    () =>
      buildColumns({
        state,
        filterOptions,
        sampleFilters,
        licenseFilters,
        filterHandlers,
        handleFavoriteClick,
        openModal,
        downloadRdpFile,
        pinActions: Boolean(lg),
        navigate,
        styles: { favoriteActiveBtn: styles.favoriteActiveBtn },
      }),
    [
      state,
      filterOptions,
      sampleFilters,
      licenseFilters,
      filterHandlers,
      handleFavoriteClick,
      openModal,
      downloadRdpFile,
      lg,
      navigate,
    ],
  );

  const columns = useMemo(() => sm ? desktopColumns : phoneColumns(desktopColumns), [sm, desktopColumns]);

  return (
    <Card className={`${styles.customTableStyles} tw:p-6 tw:overflow-hidden tw:max-[576px]:p-3`}>
      <div className="tw:mb-3 tw:flex tw:flex-wrap tw:items-center tw:gap-x-3 tw:gap-y-2.5">
        <FullTextSearch
          className="tw:flex-[1_1_320px]"
          value={state.search}
          onSearch={state.setSearch}
          placeholder="Search benches, groups, computers or users"
        />
        <div className="tw:flex tw:flex-wrap tw:gap-2" role="group" aria-label="Bench table actions">
          <TooltipButton
            responsive
            aria-pressed={state.showFavoritesOnly}
            tooltip={
              state.showFavoritesOnly
                ? "Show all benches"
                : "Show only your favorite benches"
            }
            icon={
              state.showFavoritesOnly ? (
                <StarFilled style={{ color: "var(--lm-warning-solid)" }} />
              ) : (
                <StarOutlined />
              )
            }
            onClick={() => state.setShowFavoritesOnly(!state.showFavoritesOnly)}
          >
            Favorites
          </TooltipButton>
          <TooltipButton
            responsive
            tooltip="Clear search and filters"
            disabledReason="No search or filter is applied"
            disabled={!hasFilters}
            icon={<ClearOutlined />}
            onClick={state.clearAllFilters}
          >
            Clear filters
          </TooltipButton>
          <TooltipButton
            responsive
            tooltip="Reload now (the table also updates live)"
            icon={<UndoOutlined />}
            onClick={() => void refetch()}
          >
            Refresh
          </TooltipButton>
        </div>
      </div>

      <Table
        loading={false}
        onRow={onRow}
        tableLayout="fixed"
        className={styles.customTableStyles}
        columns={columns}
        rowKey="id"
        sticky={false}
        dataSource={Array.isArray(data) ? data : []}
        locale={{ emptyText: isLoading ? <TableSkeleton columns={7} label="Loading benches" /> : failed ? <span /> : hasFilters ? (
          <TableEmpty
            title="No matching benches"
            description="No benches match the search or filters."
            action={<Button onClick={state.clearAllFilters}>Clear filters</Button>}
          />
        ) : (
          <TableEmpty title="No benches yet" description="Benches appear here once they are added under Spaces." />
        ) }}
        onChange={state.handleTableChange}
        pagination={{
          total: totalCount,
          current: state.page,
          pageSize: state.pageSize,
          pageSizeOptions: [5, 10, 25, 50],
          showQuickJumper: Boolean(sm),
          showSizeChanger: true,
          showTotal: (total, [from, to]) => `${from}–${to} of ${total} ${total === 1 ? "bench" : "benches"}`,
        }}
        scroll={{ x: columns.reduce((sum, column) => sum + Number(column.width), 0) }}
      />
    </Card>
  );
});
