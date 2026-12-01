import { useCallback, useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { attemptRefreshAccessToken } from '@/shared/lib/api';
import { useAuthedWebSocket } from '@/shared/ws/useAuthedWebSocket';
import { dashboardApi } from '../api';
import { getWsBaseUrl } from '@/shared/lib/backendTarget';

interface UseDashboardRealtimeParams {
  isAnyFilterOpen: () => boolean;
}

export function useDashboardRealtime({ isAnyFilterOpen }: UseDashboardRealtimeParams): void {
  const dispatch = useDispatch();
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasConnectedOnceRef = useRef(false);

  useEffect(() => () => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
  }, []);

  const invalidate = useCallback(() => {
    dispatch(dashboardApi.util.invalidateTags(['LabDevice', 'DashboardStats']));
  }, [dispatch]);

  const scheduleInvalidate = useCallback(() => {
    if (isAnyFilterOpen()) return;
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      invalidate();
      debounceTimer.current = null;
    }, 500);
  }, [invalidate, isAnyFilterOpen]);

  const urlFactory = useCallback(
    (token: string) => `${getWsBaseUrl()}/ws/monitoring/dashboard/?token=${encodeURIComponent(token)}`,
    [],
  );

  const handleOpen = useCallback(() => {
    if (hasConnectedOnceRef.current) {
      scheduleInvalidate();
      return;
    }
    hasConnectedOnceRef.current = true;
  }, [scheduleInvalidate]);

  const handleMessage = useCallback((msg: { type?: string; event_type?: string }) => {
    if (msg.type !== 'monitoring_update') return;
    // Only computing status changes affect the bench dashboard; ignore device/agent/license signals.
    if (msg.event_type && msg.event_type !== 'computer_status_change') return;
    scheduleInvalidate();
  }, [scheduleInvalidate]);

  const handleUnauthorized = useCallback(
    async () => {
      const token = await attemptRefreshAccessToken(dispatch as (action: { type: string; payload?: string }) => void);
      return Boolean(token);
    },
    [dispatch],
  );

  useAuthedWebSocket({
    enabled: true,
    urlFactory,
    onOpen: handleOpen,
    onMessage: handleMessage,
    onUnauthorized: handleUnauthorized,
  });
}