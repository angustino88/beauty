import { useMonitoringReload } from '@/shared/ws/useMonitoringReload';

interface UseLabMonitoringWebSocketParams {
  computingId?: number;
  labId?: number;
  eventTypes?: readonly string[];
  enabled?: boolean;
  onReload: () => void;
}

export function useLabMonitoringWebSocket({
  computingId,
  labId,
  eventTypes,
  enabled = true,
  onReload,
}: UseLabMonitoringWebSocketParams): void {
  useMonitoringReload({ computingId, labId, eventTypes, enabled, onReload });
}