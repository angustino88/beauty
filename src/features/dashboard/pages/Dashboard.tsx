import { Suspense, lazy, useMemo } from "react";
import { InlineAlert } from "@/shared/notifications";
import { PageHeader } from "@/components/layout/PageHeader";
import { PageLoadingFallback } from "@/components/layout/PageLoadingFallback";
import { DashboardSummary } from "../components/DashboardSummary";
import { BenchTable } from "../components/BenchTable";
import { UpNextTiles } from "@/features/booking/slot-alerts";
import { BenchDetailModal } from "../components/modals/BenchDetailModal";
import { useGetDashboardPageQuery, useGetDashboardSummaryQuery } from "../api";
import { useDashboardState } from "../hooks/useDashboardState";
import { useDashboardFavorites } from "../hooks/useDashboardFavorites";
import { useBenchDetailModal } from "../hooks/useBenchDetailModal";
import {
  getDashboardErrorStatusCode,
  shouldReplaceDashboard,
  shouldShowDashboardInlineError,
} from "../dashboardError";
import type { DerivedDashboardStats, DashboardBench } from "../types";

const NotFound = lazy(() => import("@/pages/errors/NotFound"));
const ServerError = lazy(() => import("@/pages/errors/ServerError"));

const EMPTY_STATS: DerivedDashboardStats = {
  totalCount: 0,
  freeCount: 0,
  activeCount: 0,
  inactiveCount: 0,
  maintainingCount: 0,
  offlineCount: 0,
};

const EMPTY_DATA: DashboardBench[] = [];

export default function Dashboard() {
  const { data: summaryData, error: summaryError, refetch: refetchSummary } =
    useGetDashboardSummaryQuery(undefined, { refetchOnFocus: true });

  const derivedStats = useMemo<DerivedDashboardStats>(() => {
    if (!summaryData) return EMPTY_STATS;
    const total = summaryData.total_benches ?? summaryData.total ?? 0;
    const dist = summaryData.bench_activity_distribution;
    return {
      totalCount: total,
      freeCount: dist["free"] ?? 0,
      activeCount: dist["active"] ?? 0,
      inactiveCount: dist["inactive"] ?? 0,
      maintainingCount: (dist["maintaining"] ?? 0) + (dist["maintenance"] ?? 0),
      offlineCount: dist["offline"] ?? 0,
    };
  }, [summaryData]);

  const state = useDashboardState();

  // isLoading = first-time fetch (no cached data) → show skeleton
  // isFetching = any fetch including background refetches → DON'T show spinner (silent)
  const {
    data: pageData,
    isLoading,
    isError,
    error: pageError,
    refetch,
  } = useGetDashboardPageQuery(state.queryParams, { refetchOnFocus: true });

  // Sample and license filters have no server-side parameter: their options come from, and they
  // narrow, the loaded page. Items sharing a label are grouped so one choice covers all of them.
  const pageFilterOptions = useMemo(() => {
    const collect = (pick: (row: DashboardBench) => Array<{ id: number; sku?: string; name?: string }> | undefined) => {
      const byLabel = new Map<string, number[]>();
      for (const row of pageData?.results ?? []) {
        for (const item of pick(row) ?? []) {
          const label = item.sku ? `${item.name ?? item.sku} (${item.sku})` : (item.name ?? String(item.id));
          const ids = byLabel.get(label) ?? [];
          if (!ids.includes(item.id)) ids.push(item.id);
          byLabel.set(label, ids);
        }
      }
      return Array.from(byLabel.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([text, ids]) => ({ text, value: ids.join('|') }));
    };
    return { samples: collect((row) => row.samples), licenses: collect((row) => row.licenses) };
  }, [pageData?.results]);

  // Sample and license filters have no server-side parameter; they narrow the loaded page.
  const { sample_ids: sampleIds, license_ids: licenseIds } = state.columnFilters;
  const tableData = useMemo(() => {
    const rows = pageData?.results ?? EMPTY_DATA;
    if (!sampleIds.length && !licenseIds.length) return rows;
    return rows.filter(
      (row) =>
        (!sampleIds.length || (row.samples ?? []).some((sample) => sampleIds.includes(sample.id))) &&
        (!licenseIds.length || (row.licenses ?? []).some((license) => licenseIds.includes(license.id))),
    );
  }, [pageData?.results, sampleIds, licenseIds]);
  const totalCount = pageData?.total_count ?? 0;

  const { handleFavoriteClick } = useDashboardFavorites();
  const { modalBenchId, openModal, closeModal, benchDetail, isDetailFetching } =
    useBenchDetailModal();
  const statusCode =
    getDashboardErrorStatusCode(pageError) ?? getDashboardErrorStatusCode(summaryError);

  const retry = () => {
    void refetch();
    void refetchSummary();
  };
  const hasPageData = pageData !== undefined;
  const failed = isError || summaryError !== undefined;

  // Render error in-place without changing URL
  if (statusCode === 404) {
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <NotFound />
      </Suspense>
    );
  }
  if (shouldReplaceDashboard(getDashboardErrorStatusCode(pageError), hasPageData)) {
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <ServerError onRetry={retry} />
      </Suspense>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeader
        title="Dashboard"
        description="Live status of every bench. Click a row for details, or use the status chips to filter."
      />

      {shouldShowDashboardInlineError(failed, statusCode, hasPageData || !isError) && (
        <InlineAlert
          variant="error"
          title={hasPageData && isError ? "Unable to refresh dashboard data" : "Unable to load dashboard data"}
          description={hasPageData && isError
            ? "Showing the last data that loaded. Bench status may have changed since."
            : "Check your network connection and retry."}
          onRetry={retry}
        />
      )}

      <div className="tw:contents" data-tour="dashboard-summary">
        {/* Without totals the tiles would read "0 free of 0"; the alert above says why they are gone. */}
        {!(summaryError && !summaryData) && (
          <DashboardSummary
            stats={derivedStats}
            activeSummary={state.summaryStatus}
            onSummaryClick={state.handleSummaryClick}
          />
        )}
      </div>

      <div className="tw:contents" data-tour="dashboard-up-next">
        <UpNextTiles />
      </div>

      <div className="tw:contents" data-tour="dashboard-benches">
      <BenchTable
        data={tableData}
        totalCount={totalCount}
        isLoading={isLoading}
        failed={isError}
        refetch={refetch}
        state={state}
        handleFavoriteClick={handleFavoriteClick}
        openModal={openModal}
        sampleFilters={pageFilterOptions.samples}
        licenseFilters={pageFilterOptions.licenses}
      />
      </div>

      <BenchDetailModal
        modalBenchId={modalBenchId}
        closeModal={closeModal}
        benchDetail={benchDetail}
        benchRow={tableData.find((bench) => bench.id === modalBenchId)}
        isDetailFetching={isDetailFetching}
      />
    </div>
  );
}
