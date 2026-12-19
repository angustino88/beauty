/** Wire types of `/api/labs/telemetry/*` (backend: core/labs/features/telemetry/api/serializers.py). */

export type TargetType = 'room' | 'station' | 'bench' | 'equipment';

export interface Choice<T extends string = string> {
  value: T;
  label: string;
}

export interface NamedRef {
  id: number;
  name: string;
}

export interface TargetRef extends NamedRef {
  type: TargetType;
}

export interface ModbusSettings {
  network_host: string;
  port: number;
  framing: Choice<'mbap' | 'rtu_over_tcp'>;
  serial_interface: Choice<'rs485' | 'rs232'> | null;
  baud_rate: number | null;
  parity: Choice<'N' | 'E' | 'O'> | null;
  data_bits: number | null;
  stop_bits: number | null;
  request_timeout_ms: number;
  has_shared_bus: boolean;
}

export interface Channel {
  id: number;
  label: string;
  source: NamedRef;
  metric: { id: string; name: string };
  unit: string;
  is_enabled: boolean;
  unit_id: number | null;
  profile: NamedRef | null;
  measures: { target: TargetRef; started_at: string } | null;
  field_device: NamedRef | null;
  created_at: string;
  updated_at: string;
}

export type DeviceRole = 'gateway' | 'source';
export type DeviceState = 'discovered' | 'claimed' | 'retired';
export type GatewayKind = 'room_host' | 'station_pc' | 'equipment_agent';
export type SourceKind = 'modbus_tcp';
/** Derived by the backend from `last_seen_at`; separate from `state` and from the equipment's status. */
export type Connectivity = 'online' | 'stale' | 'offline' | 'unknown';

export interface Device {
  id: number;
  role: Choice<DeviceRole>;
  kind: Choice<GatewayKind | SourceKind>;
  device_uid: string;
  state: Choice<DeviceState>;
  manufacturer: string;
  model: string;
  equipment: NamedRef | null;
  install_location: TargetRef | null;
  room: NamedRef | null;
  scope: TargetRef | null;
  modbus: ModbusSettings | null;
  channel_count: number;
  config_version: number;
  config_version_applied: number | null;
  /** Gateways: seconds between polls and pushes (absent from older backends). */
  poll_interval_s?: number;
  push_interval_s?: number;
  reported_by: NamedRef | null;
  last_seen_address: string;
  first_seen_at: string | null;
  last_seen_at: string | null;
  /** Absent from backends older than the device-health change. */
  connectivity?: Choice<Connectivity>;
  created_at: string;
  updated_at: string;
}

export interface DeviceDetail extends Device {
  channels: Channel[];
}

export interface ModbusReadEntry {
  function_code: 3 | 4;
  register: number;
  words?: number;
  type: 'int16' | 'uint16' | 'int32' | 'uint32' | 'float32';
  word_order?: 'big' | 'little';
  scale?: number;
  offset?: number;
}

export interface DeviceProfile {
  id: number;
  key: string;
  version: number;
  reference: string;
  protocol: Choice<'modbus'>;
  manufacturer: string;
  model: string;
  status: Choice<'draft' | 'approved'>;
  read_map: Record<string, ModbusReadEntry>;
  comm_defaults: Record<string, unknown>;
  notes: string;
  approved_at: string | null;
  channel_count: number;
  created_by: NamedRef | null;
  updated_by: NamedRef | null;
  created_at: string;
  updated_at: string;
}

export interface Metric {
  key: string;
  name: string;
  unit: string;
  value_min: string | null;
  value_max: string | null;
  kind: Choice;
  aggregation: Choice;
  combine: Choice;
  decimals: number;
}

export interface TargetOverview {
  target: TargetRef;
  installed_devices: Device[];
  channels: Channel[];
}

export interface Page<T> {
  data: T[];
  meta?: { pagination?: { count?: number; next?: number | string | null } };
}

// ---- requests ---------------------------------------------------------------------------------

export interface ModbusSettingsInput {
  network_host: string;
  port?: number;
  framing?: 'mbap' | 'rtu_over_tcp';
  serial_interface?: '' | 'rs485' | 'rs232';
  baud_rate?: number | null;
  parity?: '' | 'N' | 'E' | 'O';
  data_bits?: number | null;
  stop_bits?: number | null;
  request_timeout_ms?: number;
  has_shared_bus?: boolean;
}

export interface SourceCreateInput {
  kind: SourceKind;
  device_uid: string;
  equipment_id: number;
  install_location_type: TargetType;
  install_location_id: number;
  modbus: ModbusSettingsInput;
  manufacturer?: string;
  model?: string;
}

export interface ChannelsFromProfileInput {
  unit_id: number;
  profile_id: number;
  metrics?: string[];
  target_type?: TargetType;
  target_id?: number;
  label?: string;
  field_device_equipment_id?: number | null;
}

export interface DeviceListParams {
  role?: DeviceRole;
  state?: DeviceState;
  room_id?: number;
  q?: string;
  page?: number;
  page_size?: number;
}

export interface ProfileCreateInput {
  key: string;
  protocol: 'modbus';
  manufacturer?: string;
  model?: string;
  read_map: Record<string, ModbusReadEntry>;
  comm_defaults?: Record<string, unknown>;
  notes?: string;
}

// ---- measurements, levels and thresholds (§7.2, §7.5) ------------------------------------------

export type Level = 'ok' | 'warning' | 'critical' | 'unknown';
export type MetricKey = 'temperature_c' | 'humidity_percent' | 'power_w' | (string & {});

export interface LatestReading {
  channel: NamedRef;
  target: TargetRef;
  metric: { id: MetricKey; name: string };
  unit: string;
  value: string | null;
  status: Choice<'ok' | 'no_response' | 'error'>;
  observed_at: string;
  is_stale: boolean;
}

export interface LatestReadings {
  target: TargetRef;
  readings: LatestReading[];
}

export type HistoryResolution = 'raw' | '1m' | '1h';

export interface HistoryPoint {
  observed_at: string;
  value: string;
  min: string;
  max: string;
}

export interface HistorySeries {
  target: TargetRef;
  metric: { id: MetricKey; name: string };
  unit: string;
  channel: NamedRef | null;
  points: HistoryPoint[];
}

export interface History {
  target: TargetRef;
  resolution: Choice<HistoryResolution>;
  starts_at: string;
  ends_at: string;
  series: HistorySeries[];
}

export interface HistoryParams {
  type: TargetType;
  id: number;
  /** Start (inclusive), RFC 3339 with offset. */
  observed_at_after?: string;
  /** End (exclusive), RFC 3339 with offset. */
  observed_at_before?: string;
  resolution?: HistoryResolution;
  metrics?: string;
  include_descendants?: boolean;
}

/** Metered consumption of a counter metric (`energy_wh` by default) over a period; no cost. */
export interface Energy {
  target: TargetRef;
  metric: { id: MetricKey; name: string };
  unit: string;
  interval: Choice<'hour' | 'day'>;
  starts_at: string;
  ends_at: string;
  /** Decimal string in `unit`. */
  consumption: string;
  channel_count: number;
  buckets: Array<{ starts_at: string; value: string }>;
  targets: Array<{ target: TargetRef | null; value: string }>;
}

export interface EnergyParams {
  type: TargetType;
  id: number;
  interval?: 'hour' | 'day';
  /** Start (inclusive), RFC 3339 with offset. */
  observed_at_after?: string;
  /** End (exclusive), RFC 3339 with offset. */
  observed_at_before?: string;
  include_descendants?: boolean;
}

export interface MetricState {
  value: string | null;
  observed_at: string | null;
  is_stale: boolean;
  level: Choice<Level>;
  capacity: string | null;
  channel_count: number;
}

export interface SceneTarget {
  id: number;
  name: string;
  metrics: Partial<Record<MetricKey, MetricState>>;
  level: Choice<Level>;
}

export interface SceneStation extends SceneTarget {
  children: {
    benches_with_telemetry: number;
    equipment_with_telemetry: number;
    worst_level: Choice<Level>;
  };
}

export interface RoomScene {
  room: SceneTarget;
  stations: SceneStation[];
  devices: Device[];
  gateway: Device | null;
  thresholds_version: number;
}

export type ThresholdRelativeTo = '' | 'power_capacity';

export interface Threshold {
  id: number;
  metric: { id: MetricKey; name: string };
  target: TargetRef | null;
  relative_to: Choice<'power_capacity'> | null;
  critical_low: string | null;
  warning_low: string | null;
  warning_high: string | null;
  critical_high: string | null;
  created_at: string;
  updated_at: string;
}

export interface ThresholdBounds {
  relative_to?: ThresholdRelativeTo;
  critical_low?: string | null;
  warning_low?: string | null;
  warning_high?: string | null;
  critical_high?: string | null;
}

export interface ThresholdCreateInput extends ThresholdBounds {
  metric_id: MetricKey;
  target_type?: TargetType;
  target_id?: number;
}

/** Messages on ws/telemetry/{type}/{id} (backend: core/websocket/features/telemetry/handler.py). */
export type TelemetrySocketMessage =
  | { type: 'telemetry.latest'; data: { target: { type: TargetType; id: number }; channel_id: number; metric: MetricKey; observed_at: string; value: string | null; status: string } }
  | { type: 'telemetry.status_changed'; data: { target: { type: TargetType; id: number }; level: Level; previous_level: Level } }
  | { type: 'telemetry.connectivity'; data: { device: { id: number; uid: string }; connectivity: Connectivity; previous: Connectivity } }
  | { type: 'heartbeat' };
