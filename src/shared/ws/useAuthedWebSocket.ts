import { useCallback, useEffect, useRef } from 'react';
import { useAppSelector } from '@/app/store';
import type { UseAuthedWebSocketOptions, WsMessage } from './types';

const BASE_RECONNECT_DELAY_MS = 1000;
const MAX_RECONNECT_DELAY_MS = 15000;

const isUnauthorizedClose = (event: CloseEvent) =>
  event.code === 4001
  || event.code === 4401
  || /auth|token|unauthorized/i.test(event.reason);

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
    // Per connection, not a shared ref: a socket closed by this cleanup can still fire onclose after the next
    // run has started, and must not reconnect (that leaked a second socket on every token refresh).
    let cancelled = false;
    clearReconnectTimer();

    if (!enabled || !accessToken) {
      wsRef.current?.close();
      wsRef.current = null;
      return () => undefined;
    }

    const scheduleReconnect = (connect: () => void) => {
      const attempt = reconnectAttemptRef.current;
      const delay = Math.min(BASE_RECONNECT_DELAY_MS * (2 ** attempt), MAX_RECONNECT_DELAY_MS);
      reconnectTimerRef.current = setTimeout(connect, delay);
      reconnectAttemptRef.current += 1;
    };

    const connect = () => {
      if (cancelled || !accessToken) return;

      const ws = new WebSocket(urlFactory(accessToken));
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
        if (cancelled) return;

        const handleReconnect = async () => {
          const handleUnauthorized = callbacksRef.current.onUnauthorized;
          if (isUnauthorizedClose(event) && handleUnauthorized) {
            const recovered = await handleUnauthorized();
            if (cancelled) return;
            if (recovered) {
              reconnectAttemptRef.current = 0;
              return;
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
        // Detach first: messages still in flight on the old socket belong to the previous connection.
        ws.onmessage = null;
        ws.onerror = null;
        ws.close();
      }
    };
  }, [accessToken, enabled, clearReconnectTimer, urlFactory]);
}
