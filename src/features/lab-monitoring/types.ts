import type { MonitoringEventRead } from '@/shared/api/generated/api';

export type ILabMonitoring = MonitoringEventRead;

export interface ILabMonitoringParams {
  bench_id?: number;
  /** Computing unit (equipment id). */
  computing_id?: number;
  /** Events at or after this instant. */
  occurred_at_gte?: string;
  /** Events before this instant (exclusive). */
  occurred_at_lt?: string;
  page?: number;
  page_size?: number;
}

export interface ILabMonitoringResponse {
  value: ILabMonitoring[];
  total_count?: number;
}
