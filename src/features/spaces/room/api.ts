import { stationContents, storedEquipment } from './stationContents';
import { baseApi } from "@/shared/lib/api";
import { generatedApi } from '@/shared/api/generated/api';
import { skipToken } from "@reduxjs/toolkit/query";
import {
  generateListTags,
  generateItemTag,
  invalidateList,
} from "@/shared/lib/api/tagHelpers";
import {
  createResourceEndpoints,
} from "@/shared/lib/api/endpointHelpers";
import type {
  IRoom,
  IRoomDashboardLayout,
  IRoomDashboardRack,
  IRoomDashboardSlot,
  IRoomFloorTiles,
  IRoomGeometry,
  IDashboardConditions,
  IDashboardStationInfo,
  IRoomListResponse,
  IRoomParams,
  IRoomPayload,
} from "./types";
import type { SpaceStatusHistoryRecord } from "../shared/SpaceStatusHistoryModal";
import {
  mapRoomDetailApiResponse,
  mapRoomListApiResponse,
  mapRoomWritePayload,
} from "./mapper";
import { fetchAllRoomPages } from "./roomPages";
import { normalizeFilterFacets, type FilterFacets } from "@/features/lab-equipment/shared/facets/filterFacets";
import { resourceImageFormData, resourceImageUrl } from "@/shared/lib/api/resourceImage";
import { withPlainMappingChoices } from "../mapping/plainChoices";

const ENDPOINTS = createResourceEndpoints("labs/rooms");
const TAG = "Room";

generatedApi.enhanceEndpoints({
  endpoints: {
    labsRoomsRetrieve: { providesTags: invalidateList(TAG) },
    labsRoomsOptionsRetrieve: { providesTags: invalidateList(TAG) },
    labsRoomsStatusSummaryRetrieve: { providesTags: invalidateList(TAG) },
    labsRoomsCreate: { invalidatesTags: invalidateList(TAG) },
    labsRoomsSlotsRetrieveByRoomId: {
      providesTags: (_res, _err, arg) => [
        { type: TAG, id: "SLOTS" },
        { type: TAG, id: `slots-${arg.roomId}` },
      ],
    },
    labsRoomsActionsGenerateSlotsCreateByRoomId: {
      invalidatesTags: (_res, _err, arg) => [
        { type: TAG, id: "SLOTS" },
        { type: TAG, id: `slots-${arg.roomId}` },
        ...generateItemTag(TAG, arg.roomId),
      ],
    },
  },
});

type MappingPage = {
  data: Record<string, unknown[]>;
  meta: { pagination: Record<string, { next_cursor: string | null }> };
};

/** A JSON field the API sends as `{}` when nothing is recorded; the backend has already validated it. */
function recorded<T>(value: unknown): T | null {
  return value && typeof value === "object" && "schema_version" in value ? (value as T) : null;
}

function mapDashboardLayout(res: unknown): IRoomDashboardLayout {
  const envelope = (res as Record<string, unknown>) ?? {};
  const data = withPlainMappingChoices((envelope.data ?? envelope) as Record<string, unknown>);

  if (Array.isArray(data.rooms) || Array.isArray(data.room_slots)) {
    const rooms = (Array.isArray(data.rooms) ? data.rooms : []) as Array<Record<string, unknown>>;
    const roomSlots = (Array.isArray(data.room_slots) ? data.room_slots : []) as Array<Record<string, unknown>>;
    const stations = (Array.isArray(data.stations) ? data.stations : []) as Array<Record<string, unknown>>;

    const room = rooms[0] ?? {};
    const stationsBySlotId = new Map<number, Record<string, unknown>>();
    const unplacedStations: IRoomDashboardRack[] = [];

    for (const st of stations) {
      const slotId = st.slot_id as number | null;
      if (slotId) {
        stationsBySlotId.set(slotId, st);
      } else {
        unplacedStations.push({
          id: st.id as number,
          sku: (st.sku as string) ?? null,
          name: (st.name as string) ?? null,
          slot_id: null,
          slot_code: null,
          slot_row: null,
          slot_col: null,
        });
      }
    }

    const slots: IRoomDashboardSlot[] = roomSlots.map((s) => {
      const slotId = s.id as number;
      const station = stationsBySlotId.get(slotId);
      return {
        id: slotId,
        row_index: (s.row_index as number) ?? 0,
        col_index: (s.col_index as number) ?? 0,
        slot_code: (s.slot_code as string) ?? "",
        x_mm: (s.x_mm as number | null | undefined) ?? null,
        y_mm: (s.y_mm as number | null | undefined) ?? null,
        width_mm: (s.width_mm as number | null | undefined) ?? null,
        depth_mm: (s.depth_mm as number | null | undefined) ?? null,
        orientation_degrees: (s.orientation_degrees as number | null | undefined) ?? null,
        slot_type: (s.slot_type as string | undefined) ?? "station",
        service_status: (s.status as string | undefined) ?? "usable",
        reserved_for: (s.reserved_for as string | undefined) ?? "",
        reserved_until_date: (s.reserved_until_date as string | null | undefined) ?? null,
        rack: station
          ? {
              id: station.id as number,
              sku: (station.sku as string) ?? null,
              name: (station.name as string) ?? null,
              slot_id: slotId,
              slot_code: (s.slot_code as string) ?? null,
              slot_row: (s.row_index as number) ?? null,
              slot_col: (s.col_index as number) ?? null,
            }
          : null,
      };
    });

    return {
      visualModels: data.visual_models as IRoomDashboardLayout["visualModels"],
      room: {
        id: (room.id as number) ?? 0,
        sku: (room.sku as string) ?? null,
        name: (room.name as string) ?? null,
        rows: (room.layout_rows as number) ?? null,
        cols: (room.layout_columns as number) ?? null,
        setup_capacity: roomSlots.length,
        // Decimals arrive as strings.
        width_m: room.width_m == null ? null : Number(room.width_m),
        length_m: room.length_m == null ? null : Number(room.length_m),
        usable_height_m: room.usable_height_m == null ? null : Number(room.usable_height_m),
        floor_load_kn_m2: room.floor_load_kn_m2 == null ? null : Number(room.floor_load_kn_m2),
        geometry: recorded<IRoomGeometry>(room.geometry),
        floor_tiles: recorded<IRoomFloorTiles>(room.floor_tiles),
        conditions: (room.conditions as IDashboardConditions | null | undefined) ?? null,
      },
      slots,
      contents: stationContents(data),
      stored: storedEquipment(data),
      station_models: Object.fromEntries(
        stations.map((st) => [st.id as number, (st.visual_model_id as number | null | undefined) ?? null]),
      ),
      stations: Object.fromEntries(
        stations.map((st) => [
          st.id as number,
          {
            type: st.type as IDashboardStationInfo["type"],
            capacity: st.capacity as IDashboardStationInfo["capacity"],
            rack: (st.rack as IDashboardStationInfo["rack"]) ?? [],
            storage_items_count: typeof st.storage_items_count === "number" ? st.storage_items_count : 0,
            conditions: (st.conditions as IDashboardConditions | null | undefined) ?? null,
            layout: st.layout as IDashboardStationInfo["layout"],
          },
        ]),
      ),
      unplaced_racks: unplacedStations,
    };
  }

  return (envelope.data as IRoomDashboardLayout) ?? envelope;
}

export const roomRtkApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getRooms: build.query<IRoomListResponse, IRoomParams>({
      query: ({ search, ...params }) => ({ url: ENDPOINTS.LIST, params: { ...params, q: search } }),
      transformResponse: (res: unknown) => mapRoomListApiResponse(res),
      providesTags: (result) => generateListTags(TAG, result),
    }),
    createRoom: build.mutation<IRoom, IRoomPayload>({
      query: (body) => ({
        url: ENDPOINTS.CREATE,
        method: "POST",
        body: mapRoomWritePayload(body),
      }),
      transformResponse: (res: unknown) => mapRoomDetailApiResponse(res),
      invalidatesTags: invalidateList(TAG),
    }),
    updateRoom: build.mutation<IRoom, { id: number; body: IRoomPayload }>({
      query: ({ id, body }) => ({
        url: ENDPOINTS.UPDATE(id),
        method: "PATCH",
        body: mapRoomWritePayload(body),
      }),
      transformResponse: (res: unknown) => mapRoomDetailApiResponse(res),
      invalidatesTags: (_r, _e, { id }) => [
        ...generateItemTag(TAG, id),
        ...invalidateList(TAG),
        { type: "ChangeLog", id },
      ],
    }),
    /** Walls, openings and columns (and the room size they are drawn in), saved together from the wall editor. */
    updateRoomGeometry: build.mutation<
      void,
      { id: number; geometry: IRoomGeometry | Record<string, never>; widthM?: number; lengthM?: number }
    >({
      query: ({ id, geometry, widthM, lengthM }) => ({
        url: ENDPOINTS.UPDATE(id),
        method: "PATCH",
        body: {
          geometry,
          ...(widthM !== undefined ? { width_m: String(widthM) } : {}),
          ...(lengthM !== undefined ? { length_m: String(lengthM) } : {}),
        },
      }),
      invalidatesTags: (_r, error, { id }) => error ? [] : [
        ...generateItemTag(TAG, id),
        ...invalidateList(TAG),
        { type: "Room", id: `layout-${id}` },
        { type: "ChangeLog", id },
      ],
    }),
    placeRoomSlots: build.mutation<
      void,
      {
        id: number;
        slots: { id: number; x_mm: number; y_mm: number; width_mm: number; depth_mm: number; orientation_degrees: number }[];
      }
    >({
      query: ({ id, slots }) => ({
        url: `/api/labs/rooms/${id}/actions/place-slots`,
        method: "POST",
        body: { slots: slots.map(({ id: slot_id, ...place }) => ({ slot_id, ...place })) },
      }),
      invalidatesTags: (_r, error, { id }) => error ? [] : [
        { type: "Room", id: `layout-${id}` },
        { type: "Room", id: "SLOTS" },
        { type: "Room", id: `slots-${id}` },
        { type: "ChangeLog", id },
      ],
    }),
    deleteRoom: build.mutation<void, number>({
      query: (id) => ({ url: ENDPOINTS.DELETE(id), method: "DELETE" }),
      invalidatesTags: invalidateList(TAG),
    }),
    forceDeleteRoom: build.mutation<
      { id: number; released: { stations: number; equipment: number } },
      { id: number; reason: string; confirm: true }
    >({
      query: ({ id, reason, confirm }) => ({
        url: `/api/labs/rooms/${id}/actions/force-delete`,
        method: "POST",
        body: { reason, confirm },
      }),
      transformResponse: (res: unknown) => {
        const envelope = (res ?? {}) as { data?: { id: number; released: { stations: number; equipment: number } } };
        return envelope.data ?? (res as { id: number; released: { stations: number; equipment: number } });
      },
      invalidatesTags: (_r, _e, { id }) => [
        ...generateItemTag(TAG, id),
        ...invalidateList(TAG),
        { type: "Station", id: "LIST" },
        { type: "Bench", id: "LIST" },
        { type: "ResourceMapping", id: "LIST" },
        { type: "Equipment", id: "LIST" },
      ],
    }),
    changeRoomLifecycle: build.mutation<
      IRoom,
      {
        roomId: number;
        body: {
          lifecycle_status?: 'planned' | 'in_service' | 'retired';
          access_policy?: 'open' | 'restricted';
          metadata?: Record<string, unknown>;
        };
      }
    >({
      query: ({ roomId, body }) => ({
        url: `/api/labs/rooms/${roomId}/actions/change-lifecycle`,
        method: "POST",
        body,
      }),
      transformResponse: (res: unknown) => mapRoomDetailApiResponse(res),
      invalidatesTags: (_r, _e, { roomId }) => [
        ...generateItemTag(TAG, roomId),
        ...invalidateList(TAG),
        { type: "Station", id: "LIST" },
        { type: "Bench", id: "LIST" },
      ],
    }),
    updateRoomImage: build.mutation<void, { id: number; image: File }>({
      query: ({ id, image }) => ({
        url: resourceImageUrl("rooms", id),
        method: "PUT",
        body: resourceImageFormData(image),
      }),
      invalidatesTags: (_r, _e, { id }) => [
        ...generateItemTag(TAG, id),
        ...invalidateList(TAG),
      ],
    }),
    deleteRoomImage: build.mutation<void, number>({
      query: (id) => ({ url: resourceImageUrl("rooms", id), method: "DELETE" }),
      invalidatesTags: (_r, _e, id) => [
        ...generateItemTag(TAG, id),
        ...invalidateList(TAG),
      ],
    }),
    getRoomById: build.query<IRoom, number>({
      query: (id) => ({ url: ENDPOINTS.DETAIL(id) }),
      transformResponse: (res: unknown) => mapRoomDetailApiResponse(res),
      providesTags: (_result, _error, id) => generateItemTag(TAG, id),
    }),
    getRoomHistory: build.query<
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
      providesTags: (_result, _error, { id }) => [{ type: "ChangeLog", id }],
    }),
    getRoomFilters: build.query<FilterFacets, void>({
      query: () => ({ url: "/api/labs/rooms/filters" }),
      transformResponse: normalizeFilterFacets,
      providesTags: invalidateList(TAG),
    }),
    /** Every room with its full fields, by id, for operators on the 3D dashboard. */
    getAllRooms: build.query<IRoomListResponse, void>({
      queryFn: (_arg, _api, _extra, fetchWithBQ) => fetchAllRoomPages(fetchWithBQ, ENDPOINTS.LIST, { ordering: "id" }),
      providesTags: (result) => generateListTags(TAG, result),
    }),
    /** Every room's id and name, for everyone else on the 3D dashboard. */
    getDashboardRoomNames: build.query<IRoomListResponse, void>({
      queryFn: (_arg, _api, _extra, fetchWithBQ) => fetchAllRoomPages(fetchWithBQ, "/api/labs/dashboard/rooms"),
      providesTags: [{ type: TAG, id: "LIST" }],
    }),
    getRoomDashboardLayout: build.query<IRoomDashboardLayout, { id: number; reader: boolean }>({
      async queryFn({ id, reader }, _api, _extra, fetchWithBQ) {
        const url = reader ? `/api/labs/dashboard/rooms/${id}/layout` : `/api/labs/rooms/${id}/mapping`;
        const first = await fetchWithBQ({ url, params: { page_size: 100 } });
        if (first.error) return { error: first.error };
        const page = first.data as MappingPage;
        if (!page.data || !page.meta?.pagination) return { data: mapDashboardLayout(first.data) };
        const data = { ...page.data };
        let pagination = page.meta.pagination;
        let pending = ['room_slots', 'stations', 'station_slots', 'benches', 'equipment'].filter(key => pagination[key]?.next_cursor);
        while (pending.length) {
          const params = Object.fromEntries(pending.map(key => [key + '_cursor', pagination[key].next_cursor]));
          const next = await fetchWithBQ({ url, params: { ...params, page_size: 100 } });
          if (next.error) return { error: next.error };
          const batch = next.data as MappingPage;
          for (const key of pending) data[key] = [...data[key], ...batch.data[key]];
          if (batch.data.visual_models) {
            const models = [...(data.visual_models ?? []), ...batch.data.visual_models] as NonNullable<IRoomDashboardLayout["visualModels"]>;
            data.visual_models = [...new Map(models.map(model => [model.id, model])).values()];
          }
          pagination = batch.meta.pagination;
          pending = pending.filter(key => pagination[key]?.next_cursor);
        }
        return { data: mapDashboardLayout({ data }) };
      },
      providesTags: (result, _error, { id }) => [
        { type: "Room", id: `layout-${id}` },
        { type: "Room", id: "visual-models" },
        ...Object.values(result?.contents ?? {}).flatMap(slots => slots.flatMap(slot =>
          slot.benches.map(bench => ({ type: "ResourceMapping" as const, id: `bench-layout-${bench.id}` })))),
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetRoomsQuery,
  useCreateRoomMutation,
  useUpdateRoomMutation,
  useUpdateRoomGeometryMutation,
  usePlaceRoomSlotsMutation,
  useDeleteRoomMutation,
  useForceDeleteRoomMutation,
  useChangeRoomLifecycleMutation,
  useUpdateRoomImageMutation,
  useDeleteRoomImageMutation,
  useGetRoomByIdQuery,
  useGetRoomHistoryQuery,
  useGetRoomFiltersQuery,
  useGetRoomDashboardLayoutQuery,
  useGetAllRoomsQuery,
  useGetDashboardRoomNamesQuery,
} = roomRtkApi;

export function useGetRoomByIdWrapper(
  id: number | typeof skipToken,
  options?: Parameters<typeof roomRtkApi.endpoints.getRoomById.useQuery>[1],
) {
  return roomRtkApi.endpoints.getRoomById.useQuery(
    id === skipToken ? skipToken : id,
    options,
  );
}
