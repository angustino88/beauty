import type { MonitoringEventRead } from '@/shared/api/generated/api';

export type ILabMonitoring = MonitoringEventRead;

export interface ILabMonitoringParams {
  bench_id?: number;
  /** Computing unit (equipment id). */
  computing_id?: number;
  /** Events at or after this time, RFC 3339 with offset. */
  occurred_at_after?: string;
  /** Events before this time (exclusive), RFC 3339 with offset. */
  occurred_at_before?: string;
  page?: number;
  page_size?: number;
}

export interface ILabMonitoringResponse {
  value: ILabMonitoring[];
  total_count?: number;
}
