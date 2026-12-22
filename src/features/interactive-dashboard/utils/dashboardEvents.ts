/**
 * Which cached data a dashboard-socket event makes stale.
 *
 * The monitoring dashboard socket (`ws/monitoring/dashboard/`) sends `monitoring_update` messages whose
 * `event_type` names what changed. The page keeps one socket and turns each event into cache-tag
 * invalidations here, so the routing is a pure function that can be tested on its own.
 */

export type DashboardTag =
  | { type: "Bench"; id: string }
  | { type: "ResourceMapping"; id: string }
  | { type: "Room"; id: string }
  | { type: "DcimTopology"; id: number };

export interface DashboardEvent {
  type?: string;
  event_type?: string;
  data?: unknown;
}

export interface DashboardContext {
  /** The room on screen, if any. */
  roomId: number | null;
  /** Stations shown in that room (placed or not). */
  stationIds: ReadonlySet<number>;
}

const numberField = (data: unknown, key: string): number | null => {
  const value = (data as Record<string, unknown> | null | undefined)?.[key];
  return typeof value === "number" ? value : null;
};

export function dashboardInvalidations(event: DashboardEvent, context: DashboardContext): DashboardTag[] {
  if (event.type !== "monitoring_update") return [];
  const { roomId, stationIds } = context;
  switch (event.event_type) {
    case "bench_layout_updated": {
      const benchId = numberField(event.data, "bench_id");
      return benchId == null
        ? []
        : [{ type: "Bench", id: `layout-${benchId}` }, { type: "ResourceMapping", id: `bench-layout-${benchId}` }];
    }
    case "dcim_topology_updated": {
      const eventRoom = numberField(event.data, "room_id");
      return eventRoom == null ? [] : [{ type: "DcimTopology", id: eventRoom }];
    }
    case "rack_layout_updated": {
      // Equipment was mounted, moved or unmounted. The event names the station it now sits in (or null
      // when it left a rack), not its previous one, so a null station still refreshes the room on screen.
      if (roomId == null) return [];
      const stationId = numberField(event.data, "station_id");
      if (stationId != null && !stationIds.has(stationId)) return [];
      return [{ type: "Room", id: `layout-${roomId}` }, { type: "DcimTopology", id: roomId }];
    }
    case "station_storage_layout_updated": {
      // Equipment was put in, moved in or taken out of a station without a rack unit. As above, the event does
      // not name the station the equipment left when it moved to another one.
      if (roomId == null) return [];
      const stationId = numberField(event.data, "station_id");
      return stationId != null && !stationIds.has(stationId) ? [] : [{ type: "Room", id: `layout-${roomId}` }];
    }
    default:
      return [];
  }
}
