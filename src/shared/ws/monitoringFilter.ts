export interface MonitoringWsMessage {
  type?: string;
  event_type?: string;
  computer_id?: number;
  bench_id?: number;
  data?: {
    computer_id?: number;
    bench_id?: number;
  };
}

export const DEFAULT_MONITORING_RELOAD_TYPES: readonly string[] = [
  'monitoring_update',
  'computing_activity',
];

/**
 * Pure filter deciding whether an incoming WebSocket message should trigger a silent reload.
 * Supports optional event_type narrowing so unrelated signals on shared channels never cause
 * unnecessary refetches.
 */
export function shouldTriggerMonitoringReload(
  msg: MonitoringWsMessage,
  reloadTypes: ReadonlySet<string>,
  eventTypes?: ReadonlySet<string> | null,
): boolean {
  const type = msg.type ?? '';
  if (!reloadTypes.has(type)) return false;
  if (!eventTypes || eventTypes.size === 0) return true;
  if (!msg.event_type) return false;
  return eventTypes.has(msg.event_type);
}

/** Builds the WebSocket path for a monitoring/computing subscription. */
export function buildMonitoringWsPath(params: {
  computingId?: number | string;
  labId?: number | string;
}): string {
  if (params.computingId != null && params.computingId !== '') {
    return `ws/computing/${params.computingId}/`;
  }
  if (params.labId != null && params.labId !== '') {
    return `ws/monitoring/${params.labId}/`;
  }
  return 'ws/monitoring/dashboard/';
}
