import { baseApi } from '@/shared/lib/api';

export interface DcimChoice<T extends string = string> {
  value: T;
  label: string;
}

export type DcimNodeKind =
  | 'ups'
  | 'pdu'
  | 'busway'
  | 'crac'
  | 'crah'
  | 'cable_tray'
  | 'patch_panel'
  | 'in_row_cooler'
  | 'rear_door_hx'
  | 'fire_panel'
  | 'leak_sensor';
export type PowerFeedBus = 'none' | 'feed_a' | 'feed_b' | 'dual';
export type DcimLinkType = 'power' | 'fiber' | 'copper' | 'cooling';
export type CablePathway = 'overhead' | 'underfloor' | 'direct';
export type ContainmentZoneType = 'cold_aisle' | 'hot_aisle' | 'ambient';
export type AshraeClass = 'recommended' | 'a1' | 'a2' | 'a3' | 'a4' | 'h1';

export interface DcimInfrastructureNode {
  id: number;
  room_id: number;
  code: string;
  name: string;
  kind: DcimChoice<DcimNodeKind>;
  power_feed: DcimChoice<PowerFeedBus>;
  position_x_mm: number;
  position_y_mm: number;
  elevation_mm: number;
  width_mm: number;
  depth_mm: number;
  height_mm: number;
  orientation_degrees: number;
  rated_power_w: number | null;
  rated_cooling_w: number | null;
  supply_air_temp_c: string | null;
  airflow_cfm: number | null;
  is_redundant: boolean;
  /** Library model the node shows in 3D; older APIs omit it. */
  visual_model_id?: number | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface DcimTopologyLink {
  id: number;
  room_id: number;
  label: string;
  link_type: DcimChoice<DcimLinkType>;
  power_feed: DcimChoice<PowerFeedBus>;
  pathway: DcimChoice<CablePathway>;
  source_node_id: number | null;
  source_station_id: number | null;
  target_node_id: number | null;
  target_station_id: number | null;
  rated_capacity_w: number | null;
  bandwidth_gbps: string | null;
  source_port: string;
  target_port: string;
  waypoints_mm: [number, number, number][];
  created_at: string;
  updated_at: string;
}

export interface DcimContainmentZone {
  id: number;
  room_id: number;
  code: string;
  name: string;
  zone_type: DcimChoice<ContainmentZoneType>;
  ashrae_class: DcimChoice<AshraeClass>;
  x_mm: number;
  y_mm: number;
  width_mm: number;
  depth_mm: number;
  height_mm: number;
  target_temp_min_c: string;
  target_temp_max_c: string;
  is_enclosed: boolean;
  created_at: string;
  updated_at: string;
}

export interface DcimPowerSummary {
  capacity_w: number;
  it_load_w: number;
  feed_a_load_w: number;
  feed_b_load_w: number;
  /** Fixed-ratio estimate from the IT load. */
  estimated_pue: number | null;
  /** Metered room feed over metered IT load; null unless the feed and every placed station are metered. */
  measured_pue: number | null;
  pue_basis: 'measured' | 'estimated' | null;
  /** Current power of the channels bound to the room's own feed, if any. */
  facility_power_w: number | null;
  metered_station_count: number;
  redundant_station_count: number;
  unfed_station_count: number;
  spof_station_ids: number[];
}

export interface DcimThermalSummary {
  cooling_capacity_w: number;
  heat_load_w: number;
  cooling_utilization_ratio: number | null;
  ashrae_compliant_count: number;
  ashrae_excursion_count: number;
  avg_dew_point_c: number | null;
  max_inlet_temp_c: number | null;
}

export interface RoomDcimTopology {
  room_id: number;
  nodes: DcimInfrastructureNode[];
  links: DcimTopologyLink[];
  containment_zones: DcimContainmentZone[];
  power_summary: DcimPowerSummary;
  thermal_summary: DcimThermalSummary;
  can_edit: boolean;
  /** Library models the nodes show (`visual_model_id`), with their file URLs; older APIs omit it. */
  visual_models?: import('../models/resolve').VisualModelSource[];
}

export interface CreateDcimNodePayload {
  code: string;
  name: string;
  kind: DcimNodeKind;
  power_feed?: PowerFeedBus;
  position_x_mm?: number;
  position_y_mm?: number;
  elevation_mm?: number;
  width_mm?: number;
  depth_mm?: number;
  height_mm?: number;
  orientation_degrees?: number;
  rated_power_w?: number | null;
  rated_cooling_w?: number | null;
  supply_air_temp_c?: string | null;
  airflow_cfm?: number | null;
  is_redundant?: boolean;
}

export interface CreateDcimLinkPayload {
  label?: string;
  link_type: DcimLinkType;
  power_feed?: PowerFeedBus;
  pathway?: CablePathway;
  source_node_id?: number | null;
  source_station_id?: number | null;
  target_node_id?: number | null;
  target_station_id?: number | null;
  rated_capacity_w?: number | null;
  bandwidth_gbps?: string | null;
  source_port?: string;
  target_port?: string;
  waypoints_mm?: [number, number, number][];
}

export interface CreateDcimContainmentZonePayload {
  code: string;
  name: string;
  zone_type: ContainmentZoneType;
  ashrae_class?: AshraeClass;
  x_mm?: number;
  y_mm?: number;
  width_mm?: number;
  depth_mm?: number;
  height_mm?: number;
  target_temp_min_c?: string;
  target_temp_max_c?: string;
  is_enclosed?: boolean;
}

export interface MountRackEquipmentPayload {
  station_id: number;
  rack_unit: number;
  rack_unit_height: number;
  rack_face: 'front' | 'rear';
  /** Defaults to rails on the server. */
  mount_type?: 'rails' | 'shelf' | 'ears' | 'zero_u';
  /** Required for a 0U unit. */
  zero_u_side?: 'left' | 'right' | '';
  depth_mm?: number | null;
  /** Only for a unit on a shelf. */
  shelf_offset_mm?: number | null;
}

export interface EquipmentOptionItem {
  id: number;
  name: string;
  sku?: string;
}

function unwrap<T>(res: unknown): T {
  const envelope = res as { data?: T } | null | undefined;
  return (envelope && 'data' in envelope && envelope.data !== undefined ? envelope.data : res) as T;
}

export const dcimTopologyApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getRoomDcimTopology: build.query<RoomDcimTopology, number>({
      query: (roomId) => ({ url: `/api/labs/rooms/${roomId}/dcim-topology` }),
      transformResponse: (res: unknown) => unwrap<RoomDcimTopology>(res),
      providesTags: (_res, _err, roomId) => [{ type: 'DcimTopology', id: roomId }],
    }),
    bootstrapRoomTopology: build.mutation<RoomDcimTopology, { roomId: number; is_replace?: boolean }>({
      query: ({ roomId, is_replace = false }) => ({
        url: `/api/labs/rooms/${roomId}/dcim-topology/actions/bootstrap`,
        method: 'POST',
        body: { is_replace },
      }),
      transformResponse: (res: unknown) => unwrap<RoomDcimTopology>(res),
      invalidatesTags: (_res, _err, { roomId }) => [{ type: 'DcimTopology', id: roomId }],
    }),
    createDcimNode: build.mutation<DcimInfrastructureNode, { roomId: number; body: CreateDcimNodePayload }>({
      query: ({ roomId, body }) => ({
        url: `/api/labs/rooms/${roomId}/dcim-nodes`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: unknown) => unwrap<DcimInfrastructureNode>(res),
      invalidatesTags: (_res, _err, { roomId }) => [{ type: 'DcimTopology', id: roomId }],
    }),
    updateDcimNode: build.mutation<
      DcimInfrastructureNode,
      { nodeId: number; roomId: number; body: Partial<CreateDcimNodePayload> }
    >({
      query: ({ nodeId, body }) => ({
        url: `/api/labs/dcim-nodes/${nodeId}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: unknown) => unwrap<DcimInfrastructureNode>(res),
      invalidatesTags: (_res, _err, { roomId }) => [{ type: 'DcimTopology', id: roomId }],
    }),
    deleteDcimNode: build.mutation<void, { nodeId: number; roomId: number }>({
      query: ({ nodeId }) => ({
        url: `/api/labs/dcim-nodes/${nodeId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, { roomId }) => [{ type: 'DcimTopology', id: roomId }],
    }),
    createDcimLink: build.mutation<DcimTopologyLink, { roomId: number; body: CreateDcimLinkPayload }>({
      query: ({ roomId, body }) => ({
        url: `/api/labs/rooms/${roomId}/dcim-links`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: unknown) => unwrap<DcimTopologyLink>(res),
      invalidatesTags: (_res, _err, { roomId }) => [{ type: 'DcimTopology', id: roomId }],
    }),
    updateDcimLink: build.mutation<
      DcimTopologyLink,
      { linkId: number; roomId: number; body: Partial<CreateDcimLinkPayload> }
    >({
      query: ({ linkId, body }) => ({
        url: `/api/labs/dcim-links/${linkId}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: unknown) => unwrap<DcimTopologyLink>(res),
      invalidatesTags: (_res, _err, { roomId }) => [{ type: 'DcimTopology', id: roomId }],
    }),
    deleteDcimLink: build.mutation<void, { linkId: number; roomId: number }>({
      query: ({ linkId }) => ({
        url: `/api/labs/dcim-links/${linkId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, { roomId }) => [{ type: 'DcimTopology', id: roomId }],
    }),
    createDcimContainmentZone: build.mutation<
      DcimContainmentZone,
      { roomId: number; body: CreateDcimContainmentZonePayload }
    >({
      query: ({ roomId, body }) => ({
        url: `/api/labs/rooms/${roomId}/dcim-containment-zones`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: unknown) => unwrap<DcimContainmentZone>(res),
      invalidatesTags: (_res, _err, { roomId }) => [{ type: 'DcimTopology', id: roomId }],
    }),
    updateDcimContainmentZone: build.mutation<
      DcimContainmentZone,
      { zoneId: number; roomId: number; body: Partial<CreateDcimContainmentZonePayload> }
    >({
      query: ({ zoneId, body }) => ({
        url: `/api/labs/dcim-containment-zones/${zoneId}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: unknown) => unwrap<DcimContainmentZone>(res),
      invalidatesTags: (_res, _err, { roomId }) => [{ type: 'DcimTopology', id: roomId }],
    }),
    deleteDcimContainmentZone: build.mutation<void, { zoneId: number; roomId: number }>({
      query: ({ zoneId }) => ({
        url: `/api/labs/dcim-containment-zones/${zoneId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, { roomId }) => [{ type: 'DcimTopology', id: roomId }],
    }),

    // Interactive 3D rack mounting / moving / unmounting via equipment placement API.
    mountRackEquipment: build.mutation<
      void,
      { equipmentId: number; roomId?: number; body: MountRackEquipmentPayload }
    >({
      query: ({ equipmentId, body }) => ({
        url: `/api/labs/equipment/${equipmentId}/placement`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: (_res, _err, { roomId }) => [
        ...(roomId
          ? [
              { type: 'Room' as const, id: `layout-${roomId}` },
              { type: 'DcimTopology' as const, id: roomId },
            ]
          : []),
        { type: 'Equipment', id: 'LIST' },
        { type: 'Station', id: 'LIST' },
      ],
    }),
    unmountRackEquipment: build.mutation<void, { equipmentId: number; roomId?: number }>({
      query: ({ equipmentId }) => ({
        url: `/api/labs/equipment/${equipmentId}/placement`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, { roomId }) => [
        ...(roomId
          ? [
              { type: 'Room' as const, id: `layout-${roomId}` },
              { type: 'DcimTopology' as const, id: roomId },
            ]
          : []),
        { type: 'Equipment', id: 'LIST' },
        { type: 'Station', id: 'LIST' },
      ],
    }),
    getRackMountCandidates: build.query<EquipmentOptionItem[], { q?: string }>({
      query: ({ q }) => ({
        url: '/api/labs/equipment/options',
        params: { page_size: 50, ...(q ? { q } : {}) },
      }),
      transformResponse: (res: unknown): EquipmentOptionItem[] => {
        const data = unwrap<{ results?: EquipmentOptionItem[] } | EquipmentOptionItem[]>(res);
        if (Array.isArray(data)) return data;
        return Array.isArray(data?.results) ? data.results : [];
      },
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetRoomDcimTopologyQuery,
  useBootstrapRoomTopologyMutation,
  useCreateDcimNodeMutation,
  useUpdateDcimNodeMutation,
  useDeleteDcimNodeMutation,
  useCreateDcimLinkMutation,
  useUpdateDcimLinkMutation,
  useDeleteDcimLinkMutation,
  useCreateDcimContainmentZoneMutation,
  useUpdateDcimContainmentZoneMutation,
  useDeleteDcimContainmentZoneMutation,
  useMountRackEquipmentMutation,
  useUnmountRackEquipmentMutation,
  useGetRackMountCandidatesQuery,
} = dcimTopologyApi;
