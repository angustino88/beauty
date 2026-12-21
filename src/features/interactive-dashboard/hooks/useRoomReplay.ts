import { useMemo, useState } from "react";
import { skipToken } from "@reduxjs/toolkit/query";
import { useGetTargetHistoryQuery } from "@/features/telemetry/api";
import type { StationData } from "../types";
import type { Overlay } from "../utils/overlays";
import { buildReplay, REPLAY_METRIC, replayWindow, stationsAt, type Replay } from "../utils/telemetryReplay";

export type ReplayStatus = "off" | "loading" | "error" | "empty" | "ready";

export interface RoomReplay {
  /** Whether the overlay has telemetry to replay at all (capacity has none). */
  available: boolean;
  status: ReplayStatus;
  replay: Replay | null;
  frame: number;
  setFrame: (frame: number) => void;
  toggle: () => void;
  /** Stations as the heat map should show them: live, or at the replayed hour. */
  stations: StationData[];
  /** The API's reason when the read was refused (for example too many series). */
  error: string | null;
}

/**
 * 24-hour replay of the room overlay from the telemetry history (`GET /telemetry/targets/room/{id}/history`,
 * 1-hour rollups, stations only). Closed, it reads nothing; switching rooms or overlays closes it.
 */
export function useRoomReplay(roomId: number | undefined, overlay: Overlay, stations: StationData[]): RoomReplay {
  const metric = REPLAY_METRIC[overlay];
  const [state, setState] = useState<{ roomId: number; overlay: Overlay; observed_at_gte: string; observed_at_lt: string; frame: number } | null>(
    null,
  );
  const open = state != null && state.roomId === roomId && state.overlay === overlay && metric != null;
  const { data, isFetching, isError, error } = useGetTargetHistoryQuery(
    open && roomId != null
      ? { type: "room", id: roomId, observed_at_gte: state.observed_at_gte, observed_at_lt: state.observed_at_lt, resolution: "1h", metrics: metric, include_descendants: true }
      : skipToken,
  );
  const replay = useMemo(() => (open && metric ? buildReplay(data, metric) : null), [open, data, metric]);
  const last = replay ? replay.times.length - 1 : 0;
  const frame = open ? Math.min(state.frame, last) : 0;
  const shown = useMemo(() => (open ? stationsAt(stations, replay, frame) : stations), [open, stations, replay, frame]);
  const status: ReplayStatus = !open ? "off" : isFetching ? "loading" : isError ? "error" : replay ? "ready" : "empty";
  const detail = isError && error && "data" in error ? (error.data as { error?: { message?: string } } | undefined) : undefined;

  return {
    available: metric != null && roomId != null,
    status,
    replay,
    frame,
    setFrame: (next) => setState((current) => (current ? { ...current, frame: next } : current)),
    toggle: () => {
      if (open || roomId == null) {
        setState(null);
        return;
      }
      // Start on the newest hour; the slider then walks back through the day.
      setState({ roomId, overlay, ...replayWindow(new Date()), frame: REPLAY_FRAME_END });
    },
    stations: status === "ready" ? shown : stations,
    error: detail?.error?.message ?? null,
  };
}

/** Clamped to the newest bucket once the history arrives. */
const REPLAY_FRAME_END = Number.MAX_SAFE_INTEGER;
