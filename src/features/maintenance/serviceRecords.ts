/**
 * Service records (calibration, inspection, maintenance, safety test) and equipment calibration status.
 * Backend: lab-mango `core/labs/features/maintenance`, design `docs/proposals/maintenance-service-records.md`.
 */

export type ServiceKind = 'calibration' | 'inspection' | 'maintenance' | 'safety_test';
export type ServiceResult = 'pass' | 'fail' | 'adjusted' | 'unknown';
export type DueState = 'overdue' | 'due_soon';
export type ServiceResourceType = 'room' | 'station' | 'bench' | 'equipment';
export type CalibrationStatus = 'not_required' | 'needed' | 'overdue' | 'due_soon' | 'ok';

export const SERVICE_KIND_LABELS: Record<ServiceKind, string> = {
  calibration: 'Calibration',
  inspection: 'Inspection',
  maintenance: 'Maintenance',
  safety_test: 'Safety test',
};

export const SERVICE_RESULT_LABELS: Record<ServiceResult, string> = {
  pass: 'Pass',
  fail: 'Fail',
  adjusted: 'Adjusted',
  unknown: 'Not recorded',
};

export const CALIBRATION_STATUS_LABELS: Record<CalibrationStatus, string> = {
  not_required: 'Not required',
  needed: 'Calibration needed',
  overdue: 'Overdue',
  due_soon: 'Due soon',
  ok: 'Calibrated',
};

export interface ServiceRecord {
  id: number;
  resource: { id: number; name: string; type: ServiceResourceType };
  kind: ServiceKind;
  performedAt: string;
  nextDueAt: string | null;
  dueState: DueState | null;
  result: ServiceResult;
  vendor: string;
  certificateNo: string;
  hasCertificate: boolean;
  certificateDownloadUrl: string | null;
  notes: string;
  performedBy: string | null;
}

export interface ServiceRecordList {
  data: ServiceRecord[];
  total: number;
}

export interface RecordServiceRequest {
  resource_type: ServiceResourceType;
  resource_id: number;
  kind: ServiceKind;
  performed_at: string;
  result: ServiceResult;
  next_due_at: string | null;
  vendor: string;
  certificate_no: string;
  notes: string;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const choiceValue = (raw: unknown): string | null => {
  if (isRecord(raw) && typeof raw.value === 'string') return raw.value;
  return typeof raw === 'string' ? raw : null;
};

const optionalString = (raw: unknown): string | null => (typeof raw === 'string' && raw.trim() ? raw : null);

export function unwrapData(raw: unknown): unknown {
  return isRecord(raw) && 'data' in raw ? raw.data : raw;
}

export function mapServiceRecord(raw: unknown): ServiceRecord {
  const r = isRecord(raw) ? raw : {};
  const resource = isRecord(r.resource) ? r.resource : {};
  const performedBy = isRecord(r.performed_by) ? r.performed_by : null;
  return {
    id: Number(r.id) || 0,
    resource: {
      id: Number(resource.id) || 0,
      name: String(resource.name ?? ''),
      type: (choiceValue(resource.type) as ServiceResourceType) || 'equipment',
    },
    kind: (choiceValue(r.kind) as ServiceKind) || 'maintenance',
    performedAt: String(r.performed_at ?? ''),
    nextDueAt: optionalString(r.next_due_at),
    dueState: (choiceValue(r.due_state) as DueState | null) ?? null,
    result: (choiceValue(r.result) as ServiceResult) || 'unknown',
    vendor: String(r.vendor ?? ''),
    certificateNo: String(r.certificate_no ?? ''),
    hasCertificate: r.has_certificate === true,
    certificateDownloadUrl: optionalString(r.certificate_download_url),
    notes: String(r.notes ?? ''),
    performedBy: performedBy ? String(performedBy.name ?? performedBy.username ?? '') || null : null,
  };
}

export function mapServiceRecordList(raw: unknown): ServiceRecordList {
  const envelope = isRecord(raw) ? raw : {};
  const rows = Array.isArray(envelope.data) ? envelope.data : [];
  const meta = isRecord(envelope.meta) ? envelope.meta : {};
  const pagination = isRecord(meta.pagination) ? meta.pagination : {};
  const total = Number(pagination.count ?? rows.length);
  return { data: rows.map(mapServiceRecord), total: Number.isFinite(total) ? total : rows.length };
}

/** One equipment unit as the calibration list shows it (from the equipment collection). */
export interface CalibrationUnit {
  id: number;
  name: string;
  sku: string;
  category: { id: number; name: string } | null;
  status: CalibrationStatus | null;
  lastCalibratedAt: string | null;
  nextDueAt: string | null;
  /** Months between calibrations; null when calibrated only when needed. */
  intervalMonths: number | null;
}

export interface CalibrationUnitList {
  data: CalibrationUnit[];
  total: number;
}

export function mapCalibrationUnitList(raw: unknown): CalibrationUnitList {
  const envelope = isRecord(raw) ? raw : {};
  const rows = Array.isArray(envelope.data) ? envelope.data.filter(isRecord) : [];
  const meta = isRecord(envelope.meta) ? envelope.meta : {};
  const pagination = isRecord(meta.pagination) ? meta.pagination : {};
  const total = Number(pagination.count ?? rows.length);
  return {
    data: rows.map((row) => ({
      id: Number(row.id) || 0,
      name: String(row.name ?? ''),
      sku: String(row.sku ?? ''),
      category: isRecord(row.category)
        ? { id: Number(row.category.id) || 0, name: String(row.category.name ?? '') }
        : null,
      status: calibrationStatusOf(row),
      lastCalibratedAt: optionalString(row.last_calibrated_at),
      nextDueAt: optionalString(row.next_calibration_due_at),
      intervalMonths: typeof row.calibration_interval_months === 'number' ? row.calibration_interval_months : null,
    })),
    total: Number.isFinite(total) ? total : rows.length,
  };
}

/** Whole days from today to `value` (negative when it has passed), or null without a date. */
export function daysUntil(value: string | null, now: Date = new Date()): number | null {
  if (!value) return null;
  const due = new Date(value);
  if (Number.isNaN(due.getTime())) return null;
  const startOf = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((startOf(due) - startOf(now)) / 86_400_000);
}

/** "12 days late", "Due today", "In 1 day"; null without a date. */
export function dueLabel(days: number | null): string | null {
  if (days === null) return null;
  const plural = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
  if (days < 0) return `${plural(-days)} late`;
  if (days === 0) return 'Due today';
  return `In ${plural(days)}`;
}

const RESOURCE_PAGES: Record<Exclude<ServiceResourceType, 'equipment'>, string> = {
  room: '/spaces/room',
  station: '/spaces/station',
  bench: '/spaces/bench',
};

/**
 * The register page that lists the resource, filtered to it (`?q=`), or null when unknown.
 * Equipment pages are per category, so equipment needs its category key.
 */
export function resourcePagePath(
  type: ServiceResourceType,
  token: string,
  equipmentCategoryKey?: string | null,
): string | null {
  const search = token.trim();
  if (!search) return null;
  const base = type === 'equipment' ? (equipmentCategoryKey ? `/lab-equipment/${equipmentCategoryKey}` : null) : RESOURCE_PAGES[type];
  return base ? `${base}?q=${encodeURIComponent(search)}` : null;
}

/** The calibration status the equipment payload carries (`calibration_status.value`), or null when absent. */
export function calibrationStatusOf(record: unknown): CalibrationStatus | null {
  if (!isRecord(record)) return null;
  return (choiceValue(record.calibration_status) as CalibrationStatus | null) ?? null;
}

/** Status that only warns (owner decision D1): needed or due soon. Overdue is the one that limits use. */
export function isCalibrationWarning(status: CalibrationStatus | null): boolean {
  return status === 'needed' || status === 'due_soon';
}

/** The server's attachment file name (it carries the right extension), if any. */
export function attachmentName(disposition: string | null): string | null {
  const match = disposition?.match(/filename="?([^";]+)"?/i);
  return match ? match[1].trim() : null;
}
