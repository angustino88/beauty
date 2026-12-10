import { baseApi } from '@/shared/lib/api';

export type SpaceKind = 'room' | 'station' | 'bench';
export type SpaceStatusCount = { status: { value: string; label: string }; resource_count: number };
export type SpaceStatusSummary = {
  total_count: number;
  unknown_status_count: number;
  statuses: SpaceStatusCount[];
};

export const spaceSummaryApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getSpaceStatusSummary: build.query<SpaceStatusSummary, SpaceKind>({
      query: (kind) => `/api/labs/${kind === 'bench' ? 'benches' : `${kind}s`}/status-summary`,
      transformResponse: (response: unknown): SpaceStatusSummary => {
        if (!response || typeof response !== 'object') {
          return { total_count: 0, unknown_status_count: 0, statuses: [] };
        }
        const envelope = response as { data?: unknown } & Partial<SpaceStatusSummary>;
        const summary = envelope.data && typeof envelope.data === 'object'
          ? envelope.data as Partial<SpaceStatusSummary>
          : envelope;
        return {
          total_count: summary.total_count ?? 0,
          unknown_status_count: summary.unknown_status_count ?? 0,
          statuses: summary.statuses ?? [],
        };
      },
      providesTags: (_result, _error, kind) => [
        { type: kind === 'room' ? 'Room' : kind === 'station' ? 'Station' : 'Bench', id: 'LIST' },
      ],
    }),
  }),
  overrideExisting: false,
});

export const { useGetSpaceStatusSummaryQuery } = spaceSummaryApi;
