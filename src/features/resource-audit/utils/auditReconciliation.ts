import type {
  AuditableResourceType,
  CatalogResource,
  SessionAuditEntry,
} from '../types.ts';

export interface AuditScopeFilter {
  location?: string;
  resourceType?: AuditableResourceType;
}

export interface ScopeLocationOption {
  value: string;
  count: number;
}

export interface TypeReconciliationSummary {
  resourceType: AuditableResourceType;
  expected: number;
  audited: number;
  missing: number;
  pass: number;
  fail: number;
  notAssessed: number;
}

export interface AuditReconciliationResult {
  expectedItems: CatalogResource[];
  missingItems: CatalogResource[];
  auditedEntries: SessionAuditEntry[];
  issueEntries: SessionAuditEntry[];
  outOfScopeEntries: SessionAuditEntry[];
  latestByUid: Map<string, SessionAuditEntry>;
  expectedTotal: number;
  auditedCount: number;
  missingCount: number;
  passCount: number;
  failCount: number;
  notAssessedCount: number;
  issueCount: number;
  outOfScopeCount: number;
  progressPct: number;
  byType: TypeReconciliationSummary[];
}

const FORMULA_TRIGGER_PATTERN = /^[\t\r ]*[=+\-@]/;

function escapeCsvCell(raw: string): string {
  const neutralized = FORMULA_TRIGGER_PATTERN.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

function catalogEntryKey(item: Pick<CatalogResource, 'uid' | 'sku' | 'name'>): string {
  return (item.uid || item.sku || item.name).trim().toLowerCase();
}

function sessionEntryKey(entry: SessionAuditEntry): string {
  return (entry.target.uid || entry.target.sku || entry.target.name).trim().toLowerCase();
}

/** Extracts sorted unique non-empty locations from the local catalog with item counts. */
export function extractScopeLocations(
  catalog: readonly CatalogResource[],
): ScopeLocationOption[] {
  const counts = new Map<string, number>();
  for (const item of catalog) {
    const loc = item.location.trim();
    if (!loc) continue;
    counts.set(loc, (counts.get(loc) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => a.value.localeCompare(b.value));
}

/**
 * Computes real-time inventory reconciliation for the selected audit scope:
 * expected items vs. audited items vs. missing (unscanned) items vs. unexpected (out-of-scope) scans.
 */
export function computeAuditReconciliation(
  catalog: readonly CatalogResource[],
  sessionEntries: readonly SessionAuditEntry[],
  scope: AuditScopeFilter = {},
): AuditReconciliationResult {
  const normalizedLocation = scope.location?.trim().toLowerCase() || '';
  const targetType = scope.resourceType;

  const expectedItems = catalog.filter((item) => {
    if (targetType && item.resourceType !== targetType) return false;
    if (normalizedLocation && item.location.trim().toLowerCase() !== normalizedLocation) {
      return false;
    }
    return true;
  });

  // Session entries are newest-first; keep latest verdict per unique resource.
  const latestByKey = new Map<string, SessionAuditEntry>();
  for (const entry of sessionEntries) {
    const key = sessionEntryKey(entry);
    if (!latestByKey.has(key)) {
      latestByKey.set(key, entry);
    }
  }

  const expectedKeySet = new Set<string>();
  const missingItems: CatalogResource[] = [];
  const auditedEntries: SessionAuditEntry[] = [];
  const issueEntries: SessionAuditEntry[] = [];

  const typeMap = new Map<AuditableResourceType, TypeReconciliationSummary>();
  const ensureTypeBucket = (type: AuditableResourceType): TypeReconciliationSummary => {
    let bucket = typeMap.get(type);
    if (!bucket) {
      bucket = {
        resourceType: type,
        expected: 0,
        audited: 0,
        missing: 0,
        pass: 0,
        fail: 0,
        notAssessed: 0,
      };
      typeMap.set(type, bucket);
    }
    return bucket;
  };

  let passCount = 0;
  let failCount = 0;
  let notAssessedCount = 0;

  for (const item of expectedItems) {
    const key = catalogEntryKey(item);
    expectedKeySet.add(key);
    const bucket = ensureTypeBucket(item.resourceType);
    bucket.expected += 1;

    const latest = latestByKey.get(key);
    if (!latest) {
      missingItems.push(item);
      bucket.missing += 1;
      continue;
    }

    auditedEntries.push(latest);
    bucket.audited += 1;

    if (latest.result === 'PASS') {
      passCount += 1;
      bucket.pass += 1;
    } else if (latest.result === 'FAIL') {
      failCount += 1;
      bucket.fail += 1;
      issueEntries.push(latest);
    } else if (latest.result === 'MISSING') {
      bucket.missing += 1;
      issueEntries.push(latest);
    } else {
      notAssessedCount += 1;
      bucket.notAssessed += 1;
      issueEntries.push(latest);
    }
  }

  // Sort audited and issue entries newest-first by auditedAt
  auditedEntries.sort((a, b) => b.auditedAt.localeCompare(a.auditedAt));
  issueEntries.sort((a, b) => b.auditedAt.localeCompare(a.auditedAt));

  // Items scanned in this session that are outside the active Location/Type scope
  const outOfScopeEntries: SessionAuditEntry[] = [];
  for (const [key, entry] of latestByKey.entries()) {
    if (!expectedKeySet.has(key)) {
      outOfScopeEntries.push(entry);
    }
  }
  outOfScopeEntries.sort((a, b) => b.auditedAt.localeCompare(a.auditedAt));

  const expectedTotal = expectedItems.length;
  const auditedCount = auditedEntries.length;
  const missingCount = missingItems.length;
  const progressPct =
    expectedTotal > 0 ? Math.round((auditedCount / expectedTotal) * 100) : 0;

  const typeOrder: AuditableResourceType[] = [
    'equipment',
    'bench',
    'station',
    'room',
    'license',
  ];
  const byType = typeOrder
    .map((type) => typeMap.get(type))
    .filter((b): b is TypeReconciliationSummary => Boolean(b && b.expected > 0));

  return {
    expectedItems,
    missingItems,
    auditedEntries,
    issueEntries,
    outOfScopeEntries,
    latestByUid: latestByKey,
    expectedTotal,
    auditedCount,
    missingCount,
    passCount,
    failCount,
    notAssessedCount,
    issueCount: issueEntries.length,
    outOfScopeCount: outOfScopeEntries.length,
    progressPct,
    byType,
  };
}

/** Exports unscanned (missing) items in the current audit scope as RFC 4180 CSV with formula protection. */
export function buildMissingItemsCsv(
  missingItems: readonly CatalogResource[],
  scopeLabel = 'All inventory',
): string {
  const header = [
    'Audit Scope',
    'Audit Status',
    'Resource Type',
    'SKU',
    'Name',
    'Serial Number',
    'Expected Location',
    'Asset Status',
    'Condition',
    'UID',
  ];
  const rows = missingItems.map((item) => [
    scopeLabel,
    'MISSING',
    item.resourceType,
    item.sku,
    item.name,
    item.serialNumber,
    item.location,
    item.status,
    item.condition,
    item.uid,
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

/** Exports full inventory reconciliation (audited + missing + out-of-scope) as RFC 4180 CSV. */
export function buildReconciliationCsv(
  reconciliation: AuditReconciliationResult,
  scopeLabel = 'All inventory',
): string {
  const header = [
    'Audit Scope',
    'Reconciliation Status',
    'Resource Type',
    'SKU',
    'Name',
    'Serial Number',
    'Location',
    'Remarks',
    'Audited At',
    'UID',
  ];

  const rows: string[][] = [];

  for (const item of reconciliation.expectedItems) {
    const key = catalogEntryKey(item);
    const latest = reconciliation.latestByUid.get(key);
    rows.push([
      scopeLabel,
      latest ? latest.result : 'MISSING',
      item.resourceType,
      item.sku,
      item.name,
      item.serialNumber,
      item.location,
      latest?.remarks ?? '',
      latest?.auditedAt ?? '',
      item.uid,
    ]);
  }

  for (const extra of reconciliation.outOfScopeEntries) {
    rows.push([
      scopeLabel,
      `OUT_OF_SCOPE (${extra.result})`,
      extra.target.resourceType,
      extra.target.sku,
      extra.target.name,
      extra.target.serialNumber,
      extra.target.location,
      extra.remarks,
      extra.auditedAt,
      extra.target.uid ?? '',
    ]);
  }

  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}
