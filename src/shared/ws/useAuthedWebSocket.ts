import { useCallback, useEffect, useRef } from 'react';
import { useAppSelector } from '@/app/store';
import { computeReconnectDelayMs } from './reconnectPolicy';
import type { UseAuthedWebSocketOptions, WsMessage } from './types';

const isUnauthorizedClose = (event: CloseEvent) =>
  event.code === 4001
  || event.code === 4401
  || /auth|token|unauthorized/i.test(event.reason);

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

  // Keep latest callbacks in refs so identity changes (e.g. React Router's useNavigate on
  // route transitions) never tear down and reconnect an active WebSocket.
  const callbacksRef = useRef({
    onMessage,
    onUnauthorized,
    onOpen,
    onClose,
    onError,
  });
  useEffect(() => {
    callbacksRef.current = {
      onMessage,
      onUnauthorized,
      onOpen,
      onClose,
      onError,
    };
  }, [onMessage, onUnauthorized, onOpen, onClose, onError]);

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
        callbacksRef.current.onOpen?.();
      };

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data) as WsMessage;
          callbacksRef.current.onMessage(parsed);
        } catch {
          // Ignore malformed messages; keep socket alive.
        }
      };

      ws.onerror = (event) => {
        callbacksRef.current.onError?.(event);
      };

      ws.onclose = (event) => {
        callbacksRef.current.onClose?.(event);
        if (cancelledRef.current) return;

        const handleReconnect = async () => {
          const handleUnauthorized = callbacksRef.current.onUnauthorized;
          if (isUnauthorizedClose(event) && handleUnauthorized) {
            const recovered = await handleUnauthorized();
            if (recovered) {
              reconnectAttemptRef.current = 0;
              // If the token changed, this effect re-runs automatically. If the same token
              // was returned (e.g. concurrent refresh race), schedule a fresh attempt instead of stalling.
              if (!cancelledRef.current && accessTokenRef.current === accessToken) {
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
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [accessToken, enabled, clearReconnectTimer, urlFactory]);
}
