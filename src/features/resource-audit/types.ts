export type AuditResult = 'PASS' | 'FAIL' | 'NOT_ASSESSED';

export type AuditableResourceType =
  | 'equipment'
  | 'bench'
  | 'station'
  | 'room'
  | 'license';

export interface CatalogResource {
  uid: string;
  resourceType: AuditableResourceType;
  sku: string;
  name: string;
  serialNumber: string;
  status: string;
  condition: string;
  location: string;
  expiresAt: string | null;
  updatedAt: string;
}

export interface ResolvedAuditTarget {
  /** System UUID when known (catalog & resource lookup always provide this). */
  uid: string | null;
  /** Database ID when resolved via live lookup. */
  id?: number;
  sku: string;
  name: string;
  resourceType: AuditableResourceType | 'unknown';
  serialNumber: string;
  status: string;
  condition: string;
  location: string;
  expiresAt: string | null;
  source: 'catalog' | 'lookup' | 'manual';
  matchKind?: string;
}

export interface PendingAuditRecord {
  idempotencyKey: string;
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
];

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
  NOT_ASSESSED: [
    'In use during audit',
    'Room or cabinet locked',
    'Temporarily loaned out',
    'Label unreachable',
  ],
};

