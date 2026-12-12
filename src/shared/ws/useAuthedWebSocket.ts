import { useCallback, useEffect, useEffectEvent, useRef } from 'react';
import { useAppSelector } from '@/app/store';
import type { UseAuthedWebSocketOptions, WsMessage } from './types';
import { subscribeViaSharedWsHub } from './wsHubClient';
import { isUnauthorizedWsClose } from './wsHubProtocol';

const BASE_RECONNECT_DELAY_MS = 1000;
const MAX_RECONNECT_DELAY_MS = 15000;

export function useAuthedWebSocket({
  enabled,
  urlFactory,
  onMessage,
  onUnauthorized,
  onOpen,
  onClose,
  onError,
}: UseAuthedWebSocketOptions): void {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptRef = useRef(0);

  // React 19.2 useEffectEvent keeps latest callbacks reachable inside the connection effect
  // without forcing socket teardown/reconnect when callback identities change on navigation.
  const handleMessageEvent = useEffectEvent((msg: WsMessage) => {
    onMessage(msg);
  });
  const handleOpenEvent = useEffectEvent(() => {
    onOpen?.();
  });
  const handleCloseEvent = useEffectEvent((event: CloseEvent) => {
    onClose?.(event);
  });
  const handleErrorEvent = useEffectEvent((event: Event) => {
    onError?.(event);
  });
  const handleUnauthorizedEvent = useEffectEvent(async (): Promise<boolean> => {
    if (!onUnauthorized) return false;
    return onUnauthorized();
  });
  const hasUnauthorizedHandler = Boolean(onUnauthorized);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    clearReconnectTimer();

    if (!enabled || !accessToken) {
      wsRef.current?.close();
      wsRef.current = null;
      return () => undefined;
    }

    const url = urlFactory(accessToken);

    // Prefer SharedWorker multiplexing (Baseline 2026) so N open tabs share 1 socket per channel.
    const sharedSub = subscribeViaSharedWsHub(url, {
      onOpen: () => {
        if (cancelled) return;
        reconnectAttemptRef.current = 0;
        handleOpenEvent();
      },
      onMessage: (parsed) => {
        if (cancelled) return;
        handleMessageEvent(parsed);
      },
      onError: () => {
        if (cancelled) return;
        handleErrorEvent(new Event('error'));
      },
      onClose: (code, reason) => {
        if (cancelled) return;
        handleCloseEvent(new CloseEvent('close', { code, reason }));
        if (isUnauthorizedWsClose(code, reason) && hasUnauthorizedHandler) {
          void handleUnauthorizedEvent();
        }
      },
    });

    if (sharedSub) {
      return () => {
        cancelled = true;
        sharedSub.unsubscribe();
      };
    }

    // Automatic fallback to a per-tab WebSocket when SharedWorker is unavailable.
    const scheduleReconnect = (connectFn: () => void) => {
      const attempt = reconnectAttemptRef.current;
      const delay = Math.min(BASE_RECONNECT_DELAY_MS * (2 ** attempt), MAX_RECONNECT_DELAY_MS);
      reconnectTimerRef.current = setTimeout(connectFn, delay);
      reconnectAttemptRef.current += 1;
    };

    const connect = () => {
      if (cancelled || !accessToken) return;

      const ws = new WebSocket(urlFactory(accessToken));
      wsRef.current = ws;

      ws.onopen = () => {
        reconnectAttemptRef.current = 0;
        handleOpenEvent();
      };

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data) as WsMessage;
          handleMessageEvent(parsed);
        } catch {
          // Ignore malformed messages; keep socket alive.
        }
      };

      ws.onerror = (event) => {
        handleErrorEvent(event);
      };

      ws.onclose = (event) => {
        handleCloseEvent(event);
        if (cancelled) return;

        const handleReconnect = async () => {
          if (isUnauthorizedWsClose(event.code, event.reason) && hasUnauthorizedHandler) {
            const recovered = await handleUnauthorizedEvent();
            if (cancelled) return;
            if (recovered) {
              reconnectAttemptRef.current = 0;
            }
            return;
          }
          scheduleReconnect(connect);
        };

        void handleReconnect();
      };
    };

    connect();

    return () => {
      cancelled = true;
      clearReconnectTimer();
      const ws = wsRef.current;
      wsRef.current = null;
      if (ws) {
        ws.onmessage = null;
        ws.onerror = null;
        ws.close();
      }
    };
  }, [accessToken, enabled, clearReconnectTimer, urlFactory, hasUnauthorizedHandler]);
}
