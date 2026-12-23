import type { FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { generatedApi } from '@/shared/api/generated/api';
import { newIdempotencyKey } from '@/features/keys/idempotency';
import type { NamedReference } from '@/shared/utils/resourceReferences';
import { placeKey } from './countries';
import type { Site, SiteDetail, SiteValues } from './types';

const LIST_URL = '/api/labs/dashboard/buildings';
/** Largest page the backend serves. */
const PAGE_SIZE = 100;

interface SitePage {
  data: Site[];
  meta: { pagination: { count: number } };
}

const CATALOGS = '/api/labs/locations/reference-data';
const PLACES = { type: 'Site', id: 'PLACES' } as const;

/** The room form asks for the same options, and must see a city that was just added here. */
const placesApi = generatedApi.enhanceEndpoints({
  endpoints: {
    labsCountriesOptionsRetrieve: { providesTags: [PLACES] },
    labsCitiesOptionsRetrieve: { providesTags: [PLACES] },
    labsBuildingsOptionsRetrieve: { providesTags: [PLACES] },
  },
});

/** Sending the same new country or city again, after the building was refused, gives back the one already added. */
const replayKeys = new Map<string, string>();
function replayKey(entry: string): string {
  const key = replayKeys.get(entry) ?? newIdempotencyKey();
  replayKeys.set(entry, key);
  return key;
}

export const sitesApi = placesApi.injectEndpoints({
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
    /** Adds a building, or with an `id` changes the given fields of one. Returns its id. */
    saveSite: build.mutation<number, { id: number | null; values: Partial<SiteValues> }>({
      async queryFn({ id, values: { place, ...values } }, _api, _extra, fetchWithBQ) {
        type Answer = { id: number } | { error: FetchBaseQueryError };
        const send = async (request: FetchArgs): Promise<Answer> => {
          const answer = await fetchWithBQ(request);
          return answer.error
            ? { error: answer.error as FetchBaseQueryError }
            : { id: (answer.data as { data: { id: number } }).data.id };
        };
        /** The entry with this name; added when there is none. */
        const entry = async (path: 'countries' | 'cities', name: string, params: object, body: object): Promise<Answer> => {
          const found = await fetchWithBQ({ url: `/api/labs/${path}/options`, params: { ...params, q: name } });
          if (found.error) return { error: found.error as FetchBaseQueryError };
          const known = (found.data as { data: NamedReference[] }).data.find((row) => placeKey(row.name) === placeKey(name));
          if (known) return { id: known.id };
          const headers = { 'Idempotency-Key': replayKey(JSON.stringify([path, name, body])) };
          return send({ url: `${CATALOGS}/${path}`, method: 'POST', headers, body: { name, ...body } });
        };

        const body: Record<string, unknown> = { ...values };
        if (place) {
          const country = await entry('countries', place.country, {}, { code: place.countryCode });
          if ('error' in country) return country;
          const city = await entry('cities', place.city, { country_id: country.id }, { country_id: country.id });
          if ('error' in city) return city;
          body.city_id = city.id;
        }
        const saved = await send(
          id === null
            ? { url: '/api/labs/buildings', method: 'POST', body }
            : { url: `/api/labs/buildings/${id}`, method: 'PATCH', body },
        );
        if ('error' in saved) return saved;
        replayKeys.clear();
        return { data: saved.id };
      },
      // Even after an error: a new city may have been added before the building was refused.
      invalidatesTags: (_res, _err, { id }) => [PLACES, { type: 'Site', id: 'LIST' }, ...(id === null ? [] : [{ type: 'Site' as const, id }])],
    }),
  }),
});

export const { useGetSitesQuery, useGetSiteQuery, useSaveSiteMutation } = sitesApi;
