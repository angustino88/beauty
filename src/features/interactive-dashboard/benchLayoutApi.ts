import { generatedApi } from "@/shared/api/generated/api";
export type { BenchLayoutRead as SavedLayout } from "@/shared/api/generated/api";

const layoutApi = generatedApi.enhanceEndpoints({
  endpoints: {
    labsBenchesLayoutRetrieveByBenchId: {
      providesTags: (_result, _error, { benchId }) => [{ type: "Bench", id: `layout-${benchId}` }],
    },
    labsBenchesLayoutUpdateByBenchId: {
      async onQueryStarted({ benchId }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(generatedApi.util.upsertQueryEntries([{
            endpointName: "labsBenchesLayoutRetrieveByBenchId", arg: { benchId }, value: data,
          }]));
        } catch {
          // The editor keeps the draft and reports write errors.
        }
      },
      invalidatesTags: (result, _error, { benchId }) => result
        ? [{ type: "ResourceMapping", id: `bench-layout-${benchId}` }, { type: "ChangeLog", id: benchId }]
        : [],
    },
  },
});

export const {
  useLabsBenchesLayoutRetrieveByBenchIdQuery: useGetBenchSurfaceLayoutQuery,
  useLabsBenchesLayoutUpdateByBenchIdMutation: useSaveBenchSurfaceLayoutMutation,
} = layoutApi;
