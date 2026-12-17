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

export interface CalibrationNeededUnit {
  id: number;
  name: string;
  sku: string;
  category: string;
  lastCalibratedAt: string | null;
}

export interface CalibrationNeededList {
  data: CalibrationNeededUnit[];
  total: number;
}

export function mapCalibrationNeededList(raw: unknown): CalibrationNeededList {
  const envelope = isRecord(raw) ? raw : {};
  const rows = Array.isArray(envelope.data) ? envelope.data.filter(isRecord) : [];
  const meta = isRecord(envelope.meta) ? envelope.meta : {};
  const pagination = isRecord(meta.pagination) ? meta.pagination : {};
  return {
    data: rows.map((row) => ({
      id: Number(row.id) || 0,
      name: String(row.name ?? ''),
      sku: String(row.sku ?? ''),
      category: isRecord(row.category) ? String(row.category.name ?? '') : '',
      lastCalibratedAt: optionalString(row.last_calibrated_at),
    })),
    total: Number(pagination.count ?? rows.length),
  };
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
