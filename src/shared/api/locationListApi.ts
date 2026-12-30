import { baseApi } from '@/shared/lib/api';
import { invalidateList } from '@/shared/lib/api/tagHelpers';
import { fetchLocationList, type LocationListItem } from './locationPickers';

export const locationListApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /** Every room or station by name, for selects and filters that list them before anything is typed. */
    getLocationList: build.query<LocationListItem[], 'rooms' | 'stations'>({
      async queryFn(kind, _api, _extra, fetchWithBQ) {
        const result = await fetchLocationList(fetchWithBQ, `/api/labs/${kind}`);
        return result.error !== undefined ? { error: result.error } : { data: result.data };
      },
      providesTags: (_result, _error, kind) => invalidateList(kind === 'rooms' ? 'Room' : 'Station'),
    }),
  }),
  overrideExisting: false,
});

export const { useGetLocationListQuery } = locationListApi;
