import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { useAppSelector } from '@/app/store';
import { attemptRefreshAccessToken } from '@/shared/lib/api';
import { getWsBaseUrl } from '@/shared/lib/backendTarget';
import { useAuthedWebSocket } from './useAuthedWebSocket';
import {
  DEFAULT_MONITORING_RELOAD_TYPES,
  buildMonitoringWsPath,
  shouldTriggerMonitoringReload,
  type MonitoringWsMessage,
} from './monitoringFilter';

interface Options {
  /** Scope subscription to a single computing unit (`ws/computing/{computingId}/`). */
  computingId?: number | string;
  /** Scope subscription to a single bench (`ws/monitoring/{labId}/`). */
  labId?: number | string;
  onReload: () => void;
  enabled?: boolean;
  /** Message `type` values that trigger a reload. */
  reloadTypes?: readonly string[];
  /** Optional `event_type` allowlist within matching message types. */
  eventTypes?: readonly string[];
  /** Silently resync once on socket reconnect after a drop (default: true). */
  resyncOnReconnect?: boolean;
}

export function useMonitoringReload({
  computingId,
  labId,
  onReload,
  enabled = true,
  reloadTypes = DEFAULT_MONITORING_RELOAD_TYPES,
  eventTypes,
  resyncOnReconnect = true,
}: Options): void {
  const dispatch = useDispatch();
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasConnectedOnceRef = useRef(false);

  const reloadTypesKey = reloadTypes.join('|');
  const reloadTypeSet = useMemo(() => new Set(reloadTypesKey ? reloadTypesKey.split('|') : []), [reloadTypesKey]);
  const eventTypesKey = eventTypes?.join('|') ?? '';
  const eventTypeSet = useMemo(
    () => (eventTypesKey ? new Set(eventTypesKey.split('|')) : null),
    [eventTypesKey],
  );

  useEffect(() => {
    hasConnectedOnceRef.current = false;
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
    };
  }, [computingId, labId, enabled]);

  const scheduleReload = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      onReload();
      debounceRef.current = null;
    }, 500);
  }, [onReload]);

  const urlFactory = useCallback(
    (token: string) => `${getWsBaseUrl()}/${buildMonitoringWsPath({ computingId, labId })}?token=${encodeURIComponent(token)}`,
    [computingId, labId],
  );

  const handleOpen = useCallback(() => {
    if (hasConnectedOnceRef.current && resyncOnReconnect) {
      scheduleReload();
      return;
    }
    hasConnectedOnceRef.current = true;
  }, [resyncOnReconnect, scheduleReload]);

  const handleMessage = useCallback(
    (msg: MonitoringWsMessage) => {
      if (!shouldTriggerMonitoringReload(msg, reloadTypeSet, eventTypeSet)) return;
      scheduleReload();
    },
    [eventTypeSet, reloadTypeSet, scheduleReload],
  );

  const handleUnauthorized = useCallback(async () => {
    const token = await attemptRefreshAccessToken(
      dispatch as (a: { type: string; payload?: string }) => void,
    );
    return Boolean(token);
  }, [dispatch]);

  useAuthedWebSocket({
    enabled: Boolean(accessToken) && enabled,
    urlFactory,
    onOpen: handleOpen,
    onMessage: handleMessage,
    onUnauthorized: handleUnauthorized,
  });
}