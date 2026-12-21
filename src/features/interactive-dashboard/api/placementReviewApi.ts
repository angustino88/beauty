import { baseApi } from '@/shared/lib/api';

/** Rule codes of `GET /api/labs/rooms/{id}/placement-review` (see the backend's locations architecture doc). */
export type PlacementFindingCode =
  | 'outside_room'
  | 'overlap'
  | 'front_clearance'
  | 'rear_clearance'
  | 'narrow_cold_aisle'
  | 'intake_faces_exhaust'
  | 'intake_in_hot_aisle'
  | 'exhaust_into_cold_aisle'
  | 'electrical_working_space'
  | 'off_grid_rotation'
  | 'unmeasured';

export type PlacementSeverity = 'error' | 'warning' | 'info';

export interface PlacementFinding {
  code: PlacementFindingCode | string;
  severity: { value: PlacementSeverity; label: string };
  message: string;
  related_station_id: number | null;
  related_node_code: string | null;
}

export interface PlacedStationReview {
  station_id: number;
  name: string;
  slot_id: number;
  slot_code: string;
  is_rack: boolean;
  /** TIA-606 style floor-grid location, e.g. `AE04`. */
  grid_location: string | null;
  orientation_degrees: number | null;
  is_footprint_assumed: boolean;
  front_clearance_mm: number | null;
  rear_clearance_mm: number | null;
  findings: PlacementFinding[];
}

export interface RoomPlacementReview {
  room_id: number;
  tile_mm: number;
  is_room_measured: boolean;
  preview_station_id: number | null;
  summary: { error_count: number; warning_count: number; info_count: number };
  stations: PlacedStationReview[];
}

export interface PlacementReviewArgs {
  roomId: number;
  /** Preview: the review as if this station stood in `slotId`. Nothing is saved. */
  stationId?: number;
  slotId?: number;
  orientationDegrees?: number;
}

function unwrap<T>(res: unknown): T {
  const envelope = res as { data?: T } | null | undefined;
  return (envelope && 'data' in envelope && envelope.data !== undefined ? envelope.data : res) as T;
}

export const placementReviewApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getRoomPlacementReview: build.query<RoomPlacementReview, PlacementReviewArgs>({
      query: ({ roomId, stationId, slotId, orientationDegrees }) => ({
        url: `/api/labs/rooms/${roomId}/placement-review`,
        params: {
          ...(stationId != null && slotId != null ? { station_id: stationId, slot_id: slotId } : {}),
          ...(orientationDegrees != null ? { orientation_degrees: orientationDegrees } : {}),
        },
      }),
      transformResponse: (res: unknown) => unwrap<RoomPlacementReview>(res),
      // Placing a station invalidates the room's slots; layout and topology edits move what is on the floor.
      providesTags: (_res, _err, { roomId }) => [
        { type: 'Room', id: `layout-${roomId}` },
        { type: 'Room', id: 'SLOTS' },
        { type: 'DcimTopology', id: roomId },
      ],
    }),
  }),
});

export const { useGetRoomPlacementReviewQuery, useLazyGetRoomPlacementReviewQuery } = placementReviewApi;
