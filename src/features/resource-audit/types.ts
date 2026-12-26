export type AuditResult = 'PASS' | 'FAIL' | 'MISSING' | 'NOT_ASSESSED';

export type AuditableResourceType =
  | 'equipment'
  | 'bench'
  | 'station'
  | 'room'
  | 'license';

export type AuditSessionStatus = 'in_progress' | 'completed' | 'cancelled';

export type AuditScopeKind = 'container' | 'filter' | 'custom' | 'all';

export type AuditContainerKind = 'building' | 'room' | 'station' | 'bench';

export type AuditSessionItemMembership = 'expected' | 'unexpected';

export type AuditSessionItemStatus =
  | 'pending'
  | 'pass'
  | 'fail'
  | 'missing'
  | 'not_assessed';

export interface AuditNamedRef {
  id: number;
  name: string;
}

export interface AuditUidRef {
  id: number;
  uid: string;
  name: string;
}

export interface AuditOwnerRef {
  id: number;
  username: string;
  display_name?: string | null;
  avatar_url?: string | null;
}

export interface CatalogHierarchy {
  building: AuditNamedRef | null;
  room: AuditUidRef | null;
  station: AuditUidRef | null;
  bench: AuditUidRef | null;
  parentUid: string | null;
  locationPath: string;
}

export interface CatalogLastAudit {
  auditedAt: string;
  result: string;
  resultLabel: string;
}

export interface CatalogResource {
  id?: number;
  uid: string;
  resourceType: AuditableResourceType;
  sku: string;
  name: string;
  serialNumber: string;
  /** Equipment LOG label printed on the asset (empty for other types or old cached rows). */
  logLabel?: string;
  status: string;
  condition: string;
  category?: AuditNamedRef | null;
  kind?: AuditNamedRef | null;
  department?: AuditNamedRef | null;
  group?: AuditNamedRef | null;
  owner?: AuditOwnerRef | null;
  hierarchy?: CatalogHierarchy;
  location: string;
  expiresAt: string | null;
  lastAudit?: CatalogLastAudit | null;
  updatedAt: string;
}

export interface ResolvedAuditTarget {
  /** System UUID when known (catalog & resource lookup always provide this). */
  uid: string | null;
  /** Database ID when known from Catalog v2 or live lookup. */
  id?: number;
  sku: string;
  name: string;
  resourceType: AuditableResourceType | 'unknown';
  serialNumber: string;
  status: string;
  condition: string;
  location: string;
  expiresAt: string | null;
  source: 'catalog' | 'lookup' | 'session' | 'manual';
  matchKind?: string;
}

export interface PendingAuditRecord {
  idempotencyKey: string;
  /** When set, replay via POST /api/labs/audit-sessions/{sessionId}/scans. */
  sessionId?: number | null;
  sessionTitle?: string;
  target: ResolvedAuditTarget;
  result: AuditResult;
  remarks: string;
  auditedAt: string;
  createdAt: string;
  attempts: number;
  lastError: string | null;
}

export interface SessionAuditEntry {
  localId: string;
  idempotencyKey: string;
  serverId?: number;
  sessionId?: number | null;
  target: ResolvedAuditTarget;
  result: AuditResult;
  remarks: string;
  auditedAt: string;
  syncStatus: 'synced' | 'replayed' | 'queued' | 'error';
  errorMessage?: string;
}

export interface CatalogStats {
  total: number;
  byType: Record<AuditableResourceType, number>;
  lastSyncAt: string | null;
}

export const AUDIT_RESULT_OPTIONS: ReadonlyArray<{
  value: AuditResult;
  label: string;
  shortcut: string;
}> = [
  { value: 'PASS', label: 'Pass', shortcut: '1' },
  { value: 'FAIL', label: 'Fail', shortcut: '2' },
  { value: 'NOT_ASSESSED', label: 'Not assessed', shortcut: '3' },
  { value: 'MISSING', label: 'Missing', shortcut: '4' },
];

/** Physical scan verdicts shown when an auditor has scanned a physical tag. */
export const PHYSICAL_SCAN_RESULT_OPTIONS: ReadonlyArray<{
  value: AuditResult;
  label: string;
  shortcut: string;
}> = AUDIT_RESULT_OPTIONS.filter((opt) => opt.value !== 'MISSING');

export const AUDIT_RESOURCE_TYPE_OPTIONS: ReadonlyArray<{
  value: AuditableResourceType;
  label: string;
}> = [
  { value: 'equipment', label: 'Equipment' },
  { value: 'bench', label: 'Bench' },
  { value: 'station', label: 'Station' },
  { value: 'room', label: 'Room' },
  { value: 'license', label: 'License' },
];

export const QUICK_AUDIT_REMARKS: ReadonlyArray<string> = [
  'Verified in place',
  'Label damaged or unreadable',
  'Location mismatch',
  'Physical damage noted',
  'Missing accessory or cable',
  'Needs calibration',
];

export const QUICK_REMARKS_BY_RESULT: Record<AuditResult, ReadonlyArray<string>> = {
  PASS: [
    'Verified in place',
    'Label readable & intact',
    'Calibration current',
    'Location confirmed',
  ],
  FAIL: [
    'Label damaged or unreadable',
    'Location mismatch',
    'Physical damage noted',
    'Missing accessory or cable',
    'Needs calibration',
  ],
  MISSING: [
    'Not found at expected location',
    'Suspected relocated without update',
    'Loaned out without record',
    'Decommissioned or disposed',
  ],
  NOT_ASSESSED: [
    'In use during audit',
    'Room or cabinet locked',
    'Temporarily loaned out',
    'Label unreachable',
  ],
};

/** One heading of the session switcher, with the sessions under it. */
export interface SessionSwitcherGroup {
  label: string;
  options: Array<{ value: number | 'adhoc'; label: string }>;
}
