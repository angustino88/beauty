import { useCallback, useEffect, useEffectEvent, useRef } from 'react';
import { useAppSelector } from '@/app/store';
import { computeReconnectDelayMs } from './reconnectPolicy';
import type { UseAuthedWebSocketOptions, WsMessage } from './types';
import { subscribeViaSharedWsHub } from './wsHubClient';
import { isUnauthorizedWsClose } from './wsHubProtocol';

const isNetworkAndTabReady = () => {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false;
  return true;
};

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
  const accessTokenRef = useRef(accessToken);
  useEffect(() => {
    accessTokenRef.current = accessToken;
  }, [accessToken]);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptRef = useRef(0);
  const cancelledRef = useRef(false);
  const pendingResumeRef = useRef(false);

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
    cancelledRef.current = false;
    pendingResumeRef.current = false;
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
        if (cancelledRef.current) return;
        reconnectAttemptRef.current = 0;
        handleOpenEvent();
      },
      onMessage: (parsed) => {
        if (cancelledRef.current) return;
        handleMessageEvent(parsed);
      },
      onError: () => {
        if (cancelledRef.current) return;
        handleErrorEvent(new Event('error'));
      },
      onClose: (code, reason) => {
        if (cancelledRef.current) return;
        handleCloseEvent(new CloseEvent('close', { code, reason }));
        if (isUnauthorizedWsClose(code, reason) && hasUnauthorizedHandler) {
          void handleUnauthorizedEvent();
        }
      },
    });

    if (sharedSub) {
      return () => {
        cancelledRef.current = true;
        sharedSub.unsubscribe();
      };
    }

    // Automatic fallback to a per-tab WebSocket with jittered backoff and visibility/network awareness.
    const scheduleReconnect = (connectFn: () => void) => {
      if (cancelledRef.current) return;
      if (!isNetworkAndTabReady()) {
        pendingResumeRef.current = true;
        return;
      }
      const delay = computeReconnectDelayMs(reconnectAttemptRef.current);
      reconnectAttemptRef.current += 1;
      clearReconnectTimer();
      reconnectTimerRef.current = setTimeout(connectFn, delay);
    };

    const connect = () => {
      if (cancelledRef.current || !accessToken) return;
      if (!isNetworkAndTabReady()) {
        pendingResumeRef.current = true;
        return;
      }
      pendingResumeRef.current = false;

      let ws: WebSocket;
      try {
        ws = new WebSocket(urlFactory(accessToken));
      } catch {
        scheduleReconnect(connect);
        return;
      }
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
        if (cancelledRef.current) return;

        const handleReconnect = async () => {
          if (isUnauthorizedWsClose(event.code, event.reason) && hasUnauthorizedHandler) {
            const recovered = await handleUnauthorizedEvent();
            if (cancelledRef.current) return;
            if (recovered) {
              reconnectAttemptRef.current = 0;
              // If the token changed, this effect re-runs automatically. If the same token
              // was returned (e.g. concurrent refresh race), schedule a fresh attempt instead of stalling.
              if (accessTokenRef.current === accessToken) {
                scheduleReconnect(connect);
              }
            }
            return;
          }
          scheduleReconnect(connect);
        };

        void handleReconnect();
      };
    };

    const handleResume = () => {
      if (cancelledRef.current || !pendingResumeRef.current || !isNetworkAndTabReady()) return;
      reconnectAttemptRef.current = 0;
      connect();
    };

    window.addEventListener('online', handleResume);
    document.addEventListener('visibilitychange', handleResume);

    connect();

    return () => {
      cancelledRef.current = true;
      pendingResumeRef.current = false;
      window.removeEventListener('online', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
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
