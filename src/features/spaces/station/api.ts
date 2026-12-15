import { baseApi } from "@/shared/lib/api";
import { generatedApi } from '@/shared/api/generated/api';
import {
  generateListTags,
  generateItemTag,
  invalidateList,
} from "@/shared/lib/api/tagHelpers";
import { createResourceEndpoints } from "@/shared/lib/api/endpointHelpers";
import type {
  IStation,
  IStationDropdownOptions,
  IStationListResponse,
  IStationParams,
  IStationPayload,
} from "./types";
import type { SpaceStatusHistoryRecord } from "../shared/SpaceStatusHistoryModal";
import {
  mapStationDetailApiResponse,
  mapStationListApiResponse,
  mapStationWritePayload,
} from "./mapper";
import { normalizeFilterFacets, type FilterFacets } from "@/features/lab-equipment/shared/facets/filterFacets";
import { resourceImageFormData, resourceImageUrl } from "@/shared/lib/api/resourceImage";

const ENDPOINTS = createResourceEndpoints("labs/stations");
const TAG = "Station";

generatedApi.enhanceEndpoints({
  endpoints: {
    labsStationsRetrieve: { providesTags: invalidateList(TAG) },
    labsStationsOptionsRetrieve: { providesTags: invalidateList(TAG) },
    labsStationsStatusSummaryRetrieve: { providesTags: invalidateList(TAG) },
    labsStationsCreate: { invalidatesTags: [...invalidateList(TAG), { type: "Room", id: "SLOTS" }] },
    labsStationsSlotsRetrieveByStationId: {
      providesTags: (_res, _err, arg) => [
        { type: TAG, id: "SLOTS" },
        { type: TAG, id: `slots-${arg.stationId}` },
      ],
    },
    labsStationsSlotsCreateByStationId: {
      invalidatesTags: (_res, _err, arg) => [
        { type: TAG, id: "SLOTS" },
        { type: TAG, id: `slots-${arg.stationId}` },
        ...generateItemTag(TAG, arg.stationId),
      ],
    },
  },
});

export const stationApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    updateStationImage: build.mutation<void, { id: number; image: File }>({
      query: ({ id, image }) => ({
        url: resourceImageUrl("stations", id),
        method: "PUT",
        body: resourceImageFormData(image),
      }),
      invalidatesTags: (_r, _e, { id }) => [...generateItemTag(TAG, id), ...invalidateList(TAG)],
    }),
    deleteStationImage: build.mutation<void, number>({
      query: (id) => ({ url: resourceImageUrl("stations", id), method: "DELETE" }),
      invalidatesTags: (_r, _e, id) => [...generateItemTag(TAG, id), ...invalidateList(TAG)],
    }),
    // Load every page in the selected room so models never depend on a global first page.
    getDashboardStations: build.query<IStationListResponse, number>({
      async queryFn(roomId, _api, _extra, fetchWithBQ) {
        const stations: IStation[] = [];
        for (let page = 1; ; page++) {
          const response = await fetchWithBQ({ url: ENDPOINTS.LIST, params: { room_id: roomId, page, page_size: 100, ordering: 'id' } });
          if (response.error) return { error: response.error };
          const batch = mapStationListApiResponse(response.data);
          stations.push(...batch.data);
          if (!batch.data.length || stations.length >= batch.total_count) break;
        }
        return { data: { data: stations, total_count: stations.length } };
      },
      providesTags: (result) => generateListTags(TAG, result),
    }),
    getStations: build.query<IStationListResponse, IStationParams>({
      query: (params) => {
        const queryParams = new URLSearchParams();
        if (params.page) queryParams.set("page", String(params.page));
        if (params.page_size) queryParams.set("page_size", String(params.page_size));
        if (params.search) queryParams.set("q", params.search);
        if (params.ordering) queryParams.set("ordering", params.ordering);
        if (params.room_id) queryParams.set("room_id", String(params.room_id));
        if (params.owner_id) queryParams.set("owner_id", String(params.owner_id));
        if (params.condition) queryParams.set("condition", params.condition);
        if (params.activity_status) queryParams.set("activity_status", params.activity_status);
        if (params.lifecycle_status) queryParams.set("lifecycle_status", params.lifecycle_status);
        const qs = queryParams.toString();
        return { url: `${ENDPOINTS.LIST}${qs ? `?${qs}` : ""}` };
      },
      transformResponse: (res: unknown) => mapStationListApiResponse(res),
      providesTags: (result) => generateListTags(TAG, result),
    }),

    getStationById: build.query<IStation, number>({
      query: (id) => ({ url: ENDPOINTS.DETAIL(id) }),
      transformResponse: (res: unknown) => mapStationDetailApiResponse(res),
      providesTags: (_res, _err, id) => generateItemTag(TAG, id),
    }),

    createStation: build.mutation<IStation, IStationPayload>({
      query: (body) => ({
        url: ENDPOINTS.CREATE,
        method: "POST",
        body: mapStationWritePayload(body),
      }),
      transformResponse: (res: unknown) => mapStationDetailApiResponse(res),
      invalidatesTags: [...invalidateList(TAG), { type: "Room", id: "SLOTS" }],
    }),

    updateStation: build.mutation<IStation, { id: number; body: IStationPayload }>({
      query: ({ id, body }) => ({
        url: ENDPOINTS.UPDATE(id),
        method: "PATCH",
        body: mapStationWritePayload(body),
      }),
      transformResponse: (res: unknown) => mapStationDetailApiResponse(res),
      invalidatesTags: (_res, _err, { id }) => [
        ...generateItemTag(TAG, id),
        ...invalidateList(TAG),
        { type: "Room", id: "SLOTS" },
      ],
    }),

    deleteStation: build.mutation<void, number>({
      query: (id) => ({ url: ENDPOINTS.DELETE(id), method: "DELETE" }),
      invalidatesTags: [...invalidateList(TAG), { type: "Room", id: "SLOTS" }],
    }),

    forceDeleteStation: build.mutation<
      { id: number; released: { benches: number; equipment: number } },
      { id: number; reason: string; confirm: true }
    >({
      query: ({ id, reason, confirm }) => ({
        url: `/api/labs/stations/${id}/actions/force-delete`,
        method: "POST",
        body: { reason, confirm },
      }),
      transformResponse: (res: unknown) => {
        const envelope = (res ?? {}) as { data?: { id: number; released: { benches: number; equipment: number } } };
        return envelope.data ?? (res as { id: number; released: { benches: number; equipment: number } });
      },
      invalidatesTags: (_r, _e, { id }) => [
        ...generateItemTag(TAG, id),
        ...invalidateList(TAG),
        { type: "Room", id: "LIST" },
        { type: "Room", id: "SLOTS" },
        { type: "Bench", id: "LIST" },
        { type: "ResourceMapping", id: "LIST" },
        { type: "Equipment", id: "LIST" },
      ],
    }),

    placeStation: build.mutation<
      void,
      { stationId: number; body: { room_id?: number | null; slot_id?: number | null; power_reserved_w?: string | null } }
    >({
      query: ({ stationId, body }) => ({
        url: `/api/labs/stations/${stationId}/actions/place`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_res, _err, { stationId }) => [
        ...generateItemTag(TAG, stationId),
        ...invalidateList(TAG),
        { type: "Room", id: "SLOTS" },
      ],
    }),

    changeStationLifecycle: build.mutation<
      IStation,
      {
        stationId: number;
        body: {
          lifecycle_status?: 'planned' | 'in_service' | 'retired';
          access_policy?: 'open' | 'restricted';
          metadata?: Record<string, unknown>;
        };
      }
    >({
      query: ({ stationId, body }) => ({
        url: `/api/labs/stations/${stationId}/actions/change-lifecycle`,
        method: "POST",
        body,
      }),
      transformResponse: (res: unknown) => mapStationDetailApiResponse(res),
      invalidatesTags: (_res, _err, { stationId }) => [
        ...generateItemTag(TAG, stationId),
        ...invalidateList(TAG),
        { type: "Room", id: "LIST" },
        { type: "Bench", id: "LIST" },
      ],
    }),

    getStationHistory: build.query<
      { data: SpaceStatusHistoryRecord[]; total: number },
      { id: number; page: number; pageSize: number }
    >({
      query: ({ id, page, pageSize }) => ({
        url: `${ENDPOINTS.DETAIL(id)}/history`,
        params: { page, page_size: pageSize },
      }),
      transformResponse: (res: { data: SpaceStatusHistoryRecord[]; meta: { pagination: { count: number } } }) => ({
        data: res.data,
        total: res.meta.pagination.count,
      }),
      providesTags: (_res, _err, { id }) => [{ type: "ChangeLog", id }],
    }),

    getStationSlots: build.query<
      Array<{
        id: number;
        slot_code: string;
        label?: string;
        is_occupied: boolean;
        service_status?: { value?: string; label?: string } | string | null;
      }>,
      number
    >({
      query: (stationId) => ({ url: `/api/labs/stations/${stationId}/slots`, params: { page_size: 100 } }),
      transformResponse: (res: unknown) => {
        const envelope = (res as Record<string, unknown>) ?? {};
        const list = Array.isArray(envelope.data) ? envelope.data : [];
        return list.map((s: Record<string, unknown>) => ({
          id: s.id as number,
          slot_code: String(s.slot_code ?? ""),
          label: s.label ? String(s.label) : undefined,
          is_occupied: Boolean(s.is_occupied),
          service_status: (s.service_status as { value?: string; label?: string } | string | null | undefined) ?? null,
        }));
      },
      providesTags: (_res, _err, stationId) => [
        { type: TAG, id: "SLOTS" },
        { type: TAG, id: `slots-${stationId}` },
      ],
    }),

    // Reference lists come from the selector endpoints; `/stations/filters` only describes filters.
    getStationDropdown: build.query<IStationDropdownOptions, void>({
      async queryFn(_arg, _api, _extra, fetchWithBQ) {
        const roomsRes = await fetchWithBQ("/api/labs/rooms/options");
        if (roomsRes.error) return { error: roomsRes.error };
        const list = ((roomsRes.data as { data?: unknown })?.data ?? []) as Array<Record<string, unknown>>;
        return {
          data: {
            rooms: Array.isArray(list)
              ? list.map((item) => ({
                  id: (item.id as number) ?? 0,
                  sku: item.sku == null ? null : String(item.sku),
                  name: String(item.name || item.sku || item.id),
                }))
              : [],
            departments: [],
            groups: [],
          },
        };
      },
      providesTags: [...invalidateList(TAG), ...invalidateList('Room')],
    }),
    getStationFilters: build.query<FilterFacets, void>({
      query: () => ({ url: "/api/labs/stations/filters" }),
      transformResponse: normalizeFilterFacets,
      providesTags: invalidateList(TAG),
    }),

    getStationStorageLayout: build.query<
      import("@/features/interactive-dashboard/utils/storageLayout").StationStorageLayoutData,
      number
    >({
      query: (stationId) => ({ url: `/api/labs/stations/${stationId}/storage-layout` }),
      transformResponse: (res: unknown) => {
        const envelope = (res ?? {}) as {
          data?: import("@/features/interactive-dashboard/utils/storageLayout").StationStorageLayoutData;
        };
        return (
          envelope.data ??
          (res as import("@/features/interactive-dashboard/utils/storageLayout").StationStorageLayoutData)
        );
      },
      providesTags: (_res, _err, stationId) => [{ type: TAG, id: `storage-${stationId}` }],
    }),

    saveStationStorageLayout: build.mutation<
      import("@/features/interactive-dashboard/utils/storageLayout").StationStorageLayoutData,
      {
        stationId: number;
        body: {
          version: number;
          revision: string;
          items: Array<{
            equipment_id: number;
            assignment_id: number;
            compartment_id: string | null;
            position: import("@/features/interactive-dashboard/utils/storageLayout").StoragePosition | null;
          }>;
        };
      }
    >({
      query: ({ stationId, body }) => ({
        url: `/api/labs/stations/${stationId}/storage-layout`,
        method: "PUT",
        body,
      }),
      transformResponse: (res: unknown) => {
        const envelope = (res ?? {}) as {
          data?: import("@/features/interactive-dashboard/utils/storageLayout").StationStorageLayoutData;
        };
        return (
          envelope.data ??
          (res as import("@/features/interactive-dashboard/utils/storageLayout").StationStorageLayoutData)
        );
      },
      invalidatesTags: (_res, _err, { stationId }) => [
        { type: TAG, id: `storage-${stationId}` },
        ...generateItemTag(TAG, stationId),
        "Room",
      ],
    }),

    placeEquipmentInStorage: build.mutation<
      void,
      { equipmentId: number; stationId: number; storageCompartment?: string }
    >({
      query: ({ equipmentId, stationId, storageCompartment }) => ({
        url: `/api/labs/equipment/${equipmentId}/placement`,
        method: "PUT",
        body: {
          station_id: stationId,
          storage_compartment: storageCompartment ?? "",
        },
      }),
      invalidatesTags: (_res, _err, { stationId }) => [
        { type: TAG, id: `storage-${stationId}` },
        ...generateItemTag(TAG, stationId),
        "Room",
        { type: "Equipment", id: "LIST" },
        { type: "ResourceMapping", id: "LIST" },
      ],
    }),

    removeEquipmentFromStorage: build.mutation<
      void,
      { equipmentId: number; stationId: number }
    >({
      query: ({ equipmentId }) => ({
        url: `/api/labs/equipment/${equipmentId}/placement`,
        method: "DELETE",
      }),
      invalidatesTags: (_res, _err, { stationId }) => [
        { type: TAG, id: `storage-${stationId}` },
        ...generateItemTag(TAG, stationId),
        "Room",
        { type: "Equipment", id: "LIST" },
        { type: "ResourceMapping", id: "LIST" },
      ],
    }),

    searchPlaceableEquipment: build.query<
      Array<{
        id: number;
        sku: string;
        name: string;
        category: string | null;
        placementLabel: string | null;
        stationId: number | null;
      }>,
      { q?: string; unassignedOnly?: boolean }
    >({
      query: ({ q, unassignedOnly }) => {
        const params: Record<string, string | number | boolean> = { page_size: 50 };
        if (q?.trim()) params.q = q.trim();
        if (unassignedOnly) params.assigned = false;
        return { url: "/api/labs/equipment", params };
      },
      transformResponse: (res: unknown) => {
        const envelope = (res ?? {}) as { data?: Array<Record<string, unknown>> };
        const rows = Array.isArray(envelope.data) ? envelope.data : [];
        return rows.map((row) => {
          const category = row.category as { name?: string } | null | undefined;
          const placement = row.placement as
            | {
                target_type?: { value?: string; label?: string } | string | null;
                bench?: { name?: string } | null;
                station?: { id?: number; name?: string } | null;
                room?: { name?: string } | null;
                location_note?: string | null;
                storage_compartment?: string | null;
              }
            | null
            | undefined;
          let placementLabel: string | null = null;
          if (placement?.bench?.name) placementLabel = `Bench: ${placement.bench.name}`;
          else if (placement?.station?.name) {
            placementLabel = placement.storage_compartment
              ? `${placement.station.name} (${placement.storage_compartment})`
              : `Station: ${placement.station.name}`;
          } else if (placement?.room?.name) placementLabel = `Room: ${placement.room.name}`;
          else if (placement?.location_note) placementLabel = placement.location_note;
          return {
            id: Number(row.id),
            sku: String(row.sku ?? ""),
            name: String(row.name ?? ""),
            category: category?.name ?? null,
            placementLabel,
            stationId: placement?.station?.id ?? null,
          };
        });
      },
      keepUnusedDataFor: 30,
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetStationsQuery,
  useGetDashboardStationsQuery,
  useGetStationByIdQuery,
  useCreateStationMutation,
  useUpdateStationMutation,
  useDeleteStationMutation,
  useForceDeleteStationMutation,
  usePlaceStationMutation,
  useChangeStationLifecycleMutation,
  useUpdateStationImageMutation,
  useDeleteStationImageMutation,
  useGetStationHistoryQuery,
  useGetStationSlotsQuery,
  useGetStationDropdownQuery,
  useGetStationFiltersQuery,
  useGetStationStorageLayoutQuery,
  useSaveStationStorageLayoutMutation,
  usePlaceEquipmentInStorageMutation,
  useRemoveEquipmentFromStorageMutation,
  useSearchPlaceableEquipmentQuery,
} = stationApi;
