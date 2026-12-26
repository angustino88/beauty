import { stateFilterParams } from "@/features/spaces/shared/resourceStatusFilter";
import { useUrlSearch } from '@/shared/hooks/useUrlSearch';
import { useCallback, useMemo, useState } from "react";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useGetBenchesQuery } from "../api";
import { NO_AUTO_REFRESH_QUERY_OPTIONS } from "@/features/lab-equipment/shared/utils/telemetryFormatting";
import type { IBench } from "../types";

export function useBenchTable() {
  const [search, setSearch] = useUrlSearch();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [filters, setFilters] = useState<Record<string, (string | number)[] | null>>({});
  const debouncedSearch = useDebouncedValue(search, 500);

  const queryParams = useMemo(() => {
    return {
      page,
      page_size: pageSize,
      search: debouncedSearch || undefined,
      ordering: "id",
      bench_group_id: filters.bench_group?.length ? filters.bench_group.join(',') : undefined,
      type_id: filters.type?.length ? filters.type.join(',') : undefined,
      setup_location_id: filters.location?.length ? filters.location.join(',') : undefined,
      owner_id: filters.owner?.length ? filters.owner.join(',') : undefined,
      // Availability, Activity and Lifecycle columns → condition, activity_status, lifecycle_status.
      ...stateFilterParams(filters),
    };
  }, [page, pageSize, debouncedSearch, filters]);

  const listQuery = useGetBenchesQuery(queryParams, NO_AUTO_REFRESH_QUERY_OPTIONS);

  const setTableFilters = useCallback((nextFilters: Record<string, (string | number)[] | null>) => {
    setFilters(nextFilters);
    setPage(1);
  }, []);

  const rows = useMemo(() => listQuery.data?.data ?? [], [listQuery.data?.data]);
  const totalRecords = listQuery.data?.total_count ?? 0;

  return {
    search,
    setSearch,
    page,
    setPage,
    pageSize,
    setPageSize,
    filters,
    setFilters: setTableFilters,
    rows: rows as IBench[],
    totalRecords,
    isFetching: listQuery.isFetching,
    loadError: listQuery.error,
    refetch: listQuery.refetch,
  };
}
