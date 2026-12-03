import { useCallback, useEffect, useRef } from "react";
import { skipToken } from "@reduxjs/toolkit/query";
import { useAppDispatch } from "@/app/store";
import { baseApi, attemptRefreshAccessToken } from "@/shared/lib/api";
import { useAuthedWebSocket } from "@/shared/ws/useAuthedWebSocket";
import { getWsBaseUrl } from "@/shared/lib/backendTarget";
import { useGetRoomSceneQuery } from "@/features/telemetry/api";
import type { WsMessage } from "@/shared/ws/types";

/** Pushes arrive per reading; refetching the scene at most this often keeps a busy room cheap. */
const REFRESH_EVERY_MS = 2000;

/**
 * The room's server-side scene (values, levels, gateway) for operators, kept current by the
 * `ws/telemetry/room/{id}` push: any telemetry message refetches the scene, throttled.
 * Readers get nothing here and keep the dashboard's own values and client-side thresholds.
 */
export function useRoomTelemetry(roomId: number | null, enabled: boolean) {
  const dispatch = useAppDispatch();
  const active = enabled && roomId != null;
  const scene = useGetRoomSceneQuery(active ? roomId : skipToken, { pollingInterval: 60_000 });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, [roomId]);

  const urlFactory = useCallback(
    (token: string) => `${getWsBaseUrl()}/ws/telemetry/room/${roomId}?token=${encodeURIComponent(token)}`,
    [roomId],
  );

  const onMessage = useCallback((message: WsMessage) => {
    if (roomId == null || !message.type?.startsWith("telemetry.") || timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      dispatch(baseApi.util.invalidateTags([{ type: "TelemetryScene", id: roomId }]));
    }, REFRESH_EVERY_MS);
  }, [dispatch, roomId]);

  useAuthedWebSocket({
    enabled: active,
    urlFactory,
    onUnauthorized: async () => Boolean(await attemptRefreshAccessToken(dispatch)),
    onMessage,
  });

  return scene.currentData ?? null;
}
