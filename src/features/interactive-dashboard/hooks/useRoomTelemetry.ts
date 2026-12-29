import { useCallback, useEffect, useRef } from "react";
import { skipToken } from "@reduxjs/toolkit/query";
import { useAppDispatch } from "@/app/store";
import { baseApi, attemptRefreshAccessToken } from "@/shared/lib/api";
import { useAuthedWebSocket } from "@/shared/ws/useAuthedWebSocket";
import { getWsBaseUrl } from "@/shared/lib/backendTarget";
import { useGetRoomSceneQuery } from "@/features/telemetry/api";
import type { WsMessage } from "@/shared/ws/types";
import { nextRefreshDelay } from "../utils/refreshThrottle";

/** Pushes arrive per reading; refetching the scene at most this often keeps a busy room cheap. The first push
 * after a quiet spell refetches at once; the rest of a burst is folded into one refetch at the window's end. */
const REFRESH_EVERY_MS = 2000;

/**
 * The room's server-side scene (values and levels; for operators the gateway too), kept current by the
 * `ws/telemetry/room/{id}` push: any telemetry message refetches the scene (leading-edge throttle); a level change
 * also refetches the room's DCIM topology summaries.
 * Null when the server sends no scene, as for a room of more than 200 stations: the dashboard then keeps its own
 * values and client-side thresholds.
 */
export function useRoomTelemetry(roomId: number | null) {
  const dispatch = useAppDispatch();
  const active = roomId != null;
  const scene = useGetRoomSceneQuery(active ? roomId : skipToken, { pollingInterval: 60_000 });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRefreshAt = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    lastRefreshAt.current = null;
  }, [roomId]);

  const urlFactory = useCallback(
    (token: string) => `${getWsBaseUrl()}/ws/telemetry/room/${roomId}?token=${encodeURIComponent(token)}`,
    [roomId],
  );

  const levelChanged = useRef(false);
  const onMessage = useCallback((message: WsMessage) => {
    if (roomId == null || !message.type?.startsWith("telemetry.")) return;
    // A level change also moves the DCIM thermal and power summaries, which the topology computes.
    if (message.type === "telemetry.status_changed") levelChanged.current = true;
    if (timer.current) return;
    const refresh = () => {
      timer.current = null;
      lastRefreshAt.current = Date.now();
      const tags: Array<{ type: "TelemetryScene" | "DcimTopology"; id: number }> = [{ type: "TelemetryScene", id: roomId }];
      if (levelChanged.current) tags.push({ type: "DcimTopology", id: roomId });
      levelChanged.current = false;
      dispatch(baseApi.util.invalidateTags(tags));
    };
    const delay = nextRefreshDelay(Date.now(), lastRefreshAt.current, REFRESH_EVERY_MS);
    if (delay === 0) refresh();
    else timer.current = setTimeout(refresh, delay);
  }, [dispatch, roomId]);

  useAuthedWebSocket({
    enabled: active,
    urlFactory,
    onUnauthorized: async () => Boolean(await attemptRefreshAccessToken(dispatch)),
    onMessage,
  });

  return scene.currentData ?? null;
}
