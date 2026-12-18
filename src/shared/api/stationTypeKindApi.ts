import { baseApi } from '@/shared/lib/api';

/**
 * A station type's kind and rack height (`GET`/`PATCH /api/labs/station-types/{id}`).
 *
 * The generated client predates these two fields, so they are typed here until it is regenerated.
 */
export type StationKindValue = 'rack' | 'table' | 'cabinet' | 'shelf' | 'generic';

export interface StationTypeKind {
  id: number;
  name: string;
  kind: { value: StationKindValue; label: string };
  default_rack_units: number | null;
}

export interface StationTypeKindUpdate {
  typeId: number;
  kind: StationKindValue;
  /** Rack kind only; the API refuses a height on another kind. */
  default_rack_units: number | null;
}

export const stationTypeKindApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getStationTypeKind: build.query<StationTypeKind, number>({
      query: (typeId) => ({ url: `/api/labs/station-types/${typeId}` }),
      transformResponse: (response: { data: StationTypeKind }) => response.data,
    }),
    updateStationTypeKind: build.mutation<StationTypeKind, StationTypeKindUpdate>({
      query: ({ typeId, ...body }) => ({ url: `/api/labs/station-types/${typeId}`, method: 'PATCH', body }),
      transformResponse: (response: { data: StationTypeKind }) => response.data,
    }),
  }),
  overrideExisting: false,
});

export const { useGetStationTypeKindQuery, useUpdateStationTypeKindMutation } = stationTypeKindApi;
