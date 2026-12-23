import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { baseApi } from '@/shared/lib/api';
import type { Site, SiteDetail, SiteLocationUpdate } from './types';

const LIST_URL = '/api/labs/dashboard/buildings';
/** Largest page the backend serves. */
const PAGE_SIZE = 100;

interface SitePage {
  data: Site[];
  meta: { pagination: { count: number } };
}

export const sitesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /** Every building with its condition and capacity, on the map or not. */
    getSites: build.query<Site[], void>({
      async queryFn(_arg, _api, _extra, fetchWithBQ) {
        const read = (page: number) => fetchWithBQ({ url: LIST_URL, params: { page, page_size: PAGE_SIZE } });
        const first = await read(1);
        if (first.error) return { error: first.error as FetchBaseQueryError };
        const { data, meta } = first.data as SitePage;
        const pages = Math.ceil(meta.pagination.count / PAGE_SIZE);
        const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => read(i + 2)));
        const failed = rest.find((page) => page.error);
        if (failed) return { error: failed.error as FetchBaseQueryError };
        return { data: [...data, ...rest.flatMap((page) => (page.data as SitePage).data)] };
      },
      providesTags: [{ type: 'Site', id: 'LIST' }, { type: 'Room', id: 'LIST' }, { type: 'Station', id: 'LIST' }],
    }),
    getSite: build.query<SiteDetail, number>({
      query: (id) => `${LIST_URL}/${id}`,
      transformResponse: (response: { data: SiteDetail }) => response.data,
      providesTags: (_res, _err, id) => [
        { type: 'Site', id },
        { type: 'Room', id: 'LIST' },
        { type: 'Station', id: 'LIST' },
      ],
    }),
    updateSiteLocation: build.mutation<unknown, { id: number; body: Partial<SiteLocationUpdate> }>({
      query: ({ id, body }) => ({ url: `/api/labs/buildings/${id}`, method: 'PATCH', body }),
      invalidatesTags: (_res, error, { id }) => (error ? [] : [{ type: 'Site', id }, { type: 'Site', id: 'LIST' }]),
    }),
  }),
});

export const { useGetSitesQuery, useGetSiteQuery, useUpdateSiteLocationMutation } = sitesApi;
