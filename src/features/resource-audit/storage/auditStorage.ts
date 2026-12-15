import type {
  AuditNamedRef,
  AuditOwnerRef,
  AuditUidRef,
  AuditableResourceType,
  CatalogHierarchy,
  CatalogLastAudit,
  CatalogResource,
  CatalogStats,
  PendingAuditRecord,
} from '../types.ts';

export interface CatalogDeltaWireItem {
  id?: number;
  uid: string;
  resource_type?: { value?: string; label?: string } | string | null;
  sku?: string;
  name?: string;
  serial_number?: string;
  log_label?: string;
  status?: string;
  condition?: string;
  category?: { id: number; name: string } | null;
  kind?: { id: number; name: string } | null;
  department?: { id: number; name: string } | null;
  group?: { id: number; name: string } | null;
  owner?: {
    id: number;
    username: string;
    display_name?: string | null;
    avatar_url?: string | null;
  } | null;
  hierarchy?: {
    building?: { id: number; name: string } | null;
    room?: { id: number; uid: string; name: string } | null;
    station?: { id: number; uid: string; name: string } | null;
    bench?: { id: number; uid: string; name: string } | null;
    parent_uid?: string | null;
    location_path?: string;
  } | null;
  location?: string;
  expires_at?: string | null;
  last_audit?: {
    audited_at?: string;
    result?: { value?: string; label?: string } | string | null;
  } | null;
  updated_at?: string;
  is_deleted?: boolean;
}

const VALID_TYPES: ReadonlySet<string> = new Set([
  'equipment',
  'bench',
  'station',
  'room',
  'license',
]);

export function normalizeCatalogResourceType(
  raw: CatalogDeltaWireItem['resource_type'],
): AuditableResourceType {
  const value = (typeof raw === 'string' ? raw : raw?.value ?? '').trim().toLowerCase();
  return VALID_TYPES.has(value) ? (value as AuditableResourceType) : 'equipment';
}

function mapNamedRef(raw?: { id: number; name: string } | null): AuditNamedRef | null {
  if (!raw || typeof raw.id !== 'number') return null;
  return { id: raw.id, name: raw.name ?? '' };
}

function mapUidRef(raw?: { id: number; uid: string; name: string } | null): AuditUidRef | null {
  if (!raw || typeof raw.id !== 'number' || !raw.uid) return null;
  return { id: raw.id, uid: raw.uid, name: raw.name ?? '' };
}

function mapOwnerRef(raw?: CatalogDeltaWireItem['owner']): AuditOwnerRef | null {
  if (!raw || typeof raw.id !== 'number') return null;
  return {
    id: raw.id,
    username: raw.username ?? '',
    display_name: raw.display_name ?? null,
    avatar_url: raw.avatar_url ?? null,
  };
}

function mapHierarchy(raw?: CatalogDeltaWireItem['hierarchy'], fallbackLocation = ''): CatalogHierarchy | undefined {
  if (!raw) return undefined;
  return {
    building: mapNamedRef(raw.building),
    room: mapUidRef(raw.room),
    station: mapUidRef(raw.station),
    bench: mapUidRef(raw.bench),
    parentUid: raw.parent_uid ?? null,
    locationPath: raw.location_path ?? fallbackLocation,
  };
}

function mapLastAudit(raw?: CatalogDeltaWireItem['last_audit']): CatalogLastAudit | null {
  if (!raw || !raw.audited_at) return null;
  const resultRaw = raw.result;
  const resultVal = typeof resultRaw === 'string' ? resultRaw : resultRaw?.value ?? '';
  const resultLabel = typeof resultRaw === 'string' ? resultRaw : resultRaw?.label ?? resultVal;
  return {
    auditedAt: raw.audited_at,
    result: resultVal,
    resultLabel,
  };
}

export function mapWireCatalogItem(item: CatalogDeltaWireItem): CatalogResource {
  const location = item.location ?? item.hierarchy?.location_path ?? '';
  return {
    id: item.id,
    uid: item.uid,
    resourceType: normalizeCatalogResourceType(item.resource_type),
    sku: item.sku ?? '',
    name: item.name ?? '',
    serialNumber: item.serial_number ?? '',
    logLabel: item.log_label ?? '',
    status: item.status ?? '',
    condition: item.condition ?? '',
    category: mapNamedRef(item.category),
    kind: mapNamedRef(item.kind),
    department: mapNamedRef(item.department),
    group: mapNamedRef(item.group),
    owner: mapOwnerRef(item.owner),
    hierarchy: mapHierarchy(item.hierarchy, location),
    location,
    expiresAt: item.expires_at ?? null,
    lastAudit: mapLastAudit(item.last_audit),
    updatedAt: item.updated_at ?? '',
  };
}

/**
 * Pure incremental delta merge matching `GET /api/labs/audit-catalog`:
 * removes tombstones (`is_deleted: true`) and upserts active items keyed by `uid`.
 */
export function mergeCatalogDelta(
  existing: ReadonlyMap<string, CatalogResource>,
  incoming: readonly CatalogDeltaWireItem[],
): Map<string, CatalogResource> {
  const next = new Map(existing);
  for (const row of incoming) {
    if (!row.uid) continue;
    if (row.is_deleted) {
      next.delete(row.uid);
    } else {
      next.set(row.uid, mapWireCatalogItem(row));
    }
  }
  return next;
}

export function computeCatalogStats(
  items: readonly CatalogResource[],
  lastSyncAt: string | null,
): CatalogStats {
  const byType: Record<AuditableResourceType, number> = {
    equipment: 0,
    bench: 0,
    station: 0,
    room: 0,
    license: 0,
  };
  for (const item of items) {
    byType[item.resourceType] = (byType[item.resourceType] ?? 0) + 1;
  }
  return {
    total: items.length,
    byType,
    lastSyncAt,
  };
}

const DB_NAME = 'labmango-resource-audit-v2';
const DB_VERSION = 1;
const STORE_CATALOG = 'catalog';
const STORE_META = 'meta';
const STORE_QUEUE = 'queue';
// Bump the watermark key when the catalog row gains fields: without a watermark the next sync
// downloads every row again, refreshing caches made before the change (v3: equipment LOG label).
const META_LAST_SYNC_KEY = 'lastSyncAt:v3';

const FALLBACK_CATALOG_KEY = 'lm:audit:catalog:v2';
const FALLBACK_META_KEY = 'lm:audit:lastSyncAt:v3';
const FALLBACK_QUEUE_KEY = 'lm:audit:queue:v2';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openAuditDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_CATALOG)) {
          db.createObjectStore(STORE_CATALOG, { keyPath: 'uid' });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META);
        }
        if (!db.objectStoreNames.contains(STORE_QUEUE)) {
          db.createObjectStore(STORE_QUEUE, { keyPath: 'idempotencyKey' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

function reqDone<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
}

export interface CatalogSnapshot {
  items: CatalogResource[];
  lastSyncAt: string | null;
}

export async function loadCatalogSnapshot(): Promise<CatalogSnapshot> {
  const db = await openAuditDb();
  if (!db) {
    return {
      items: readLocalJson<CatalogResource[]>(FALLBACK_CATALOG_KEY, []),
      lastSyncAt: readLocalJson<string | null>(FALLBACK_META_KEY, null),
    };
  }
  const tx = db.transaction([STORE_CATALOG, STORE_META], 'readonly');
  const [items, lastSyncAt] = await Promise.all([
    reqDone(tx.objectStore(STORE_CATALOG).getAll()) as Promise<CatalogResource[]>,
    reqDone(tx.objectStore(STORE_META).get(META_LAST_SYNC_KEY)) as Promise<string | undefined>,
  ]);
  return { items: items ?? [], lastSyncAt: lastSyncAt ?? null };
}

export async function saveCatalogDelta(
  incoming: readonly CatalogDeltaWireItem[],
  syncStartedAt: string | null,
  options: { replaceAll?: boolean } = {},
): Promise<CatalogSnapshot> {
  const db = await openAuditDb();
  if (!db) {
    const existing = options.replaceAll
      ? new Map<string, CatalogResource>()
      : new Map(readLocalJson<CatalogResource[]>(FALLBACK_CATALOG_KEY, []).map((item) => [item.uid, item]));
    const merged = mergeCatalogDelta(existing, incoming);
    const items = Array.from(merged.values());
    writeLocalJson(FALLBACK_CATALOG_KEY, items);
    if (syncStartedAt) writeLocalJson(FALLBACK_META_KEY, syncStartedAt);
    return { items, lastSyncAt: syncStartedAt ?? readLocalJson<string | null>(FALLBACK_META_KEY, null) };
  }

  const tx = db.transaction([STORE_CATALOG, STORE_META], 'readwrite');
  const catalogStore = tx.objectStore(STORE_CATALOG);
  const metaStore = tx.objectStore(STORE_META);

  if (options.replaceAll) {
    catalogStore.clear();
  }

  for (const row of incoming) {
    if (!row.uid) continue;
    if (row.is_deleted) {
      catalogStore.delete(row.uid);
    } else {
      catalogStore.put(mapWireCatalogItem(row));
    }
  }

  if (syncStartedAt) {
    metaStore.put(syncStartedAt, META_LAST_SYNC_KEY);
  }

  await txDone(tx);
  return loadCatalogSnapshot();
}

export async function clearCatalogStorage(): Promise<void> {
  const db = await openAuditDb();
  if (!db) {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(FALLBACK_CATALOG_KEY);
      window.localStorage.removeItem(FALLBACK_META_KEY);
    }
    return;
  }
  const tx = db.transaction([STORE_CATALOG, STORE_META], 'readwrite');
  tx.objectStore(STORE_CATALOG).clear();
  tx.objectStore(STORE_META).delete(META_LAST_SYNC_KEY);
  await txDone(tx);
}

export async function loadPendingAuditQueue(): Promise<PendingAuditRecord[]> {
  const db = await openAuditDb();
  const rows = !db
    ? readLocalJson<PendingAuditRecord[]>(FALLBACK_QUEUE_KEY, [])
    : ((await reqDone(
        db.transaction([STORE_QUEUE], 'readonly').objectStore(STORE_QUEUE).getAll(),
      )) as PendingAuditRecord[]);
  return [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function putPendingAudit(record: PendingAuditRecord): Promise<void> {
  const db = await openAuditDb();
  if (!db) {
    const current = readLocalJson<PendingAuditRecord[]>(FALLBACK_QUEUE_KEY, []);
    const next = current.filter((item) => item.idempotencyKey !== record.idempotencyKey);
    next.push(record);
    writeLocalJson(FALLBACK_QUEUE_KEY, next);
    return;
  }
  const tx = db.transaction([STORE_QUEUE], 'readwrite');
  tx.objectStore(STORE_QUEUE).put(record);
  await txDone(tx);
}

export async function removePendingAudit(idempotencyKey: string): Promise<void> {
  const db = await openAuditDb();
  if (!db) {
    const current = readLocalJson<PendingAuditRecord[]>(FALLBACK_QUEUE_KEY, []);
    writeLocalJson(
      FALLBACK_QUEUE_KEY,
      current.filter((item) => item.idempotencyKey !== idempotencyKey),
    );
    return;
  }
  const tx = db.transaction([STORE_QUEUE], 'readwrite');
  tx.objectStore(STORE_QUEUE).delete(idempotencyKey);
  await txDone(tx);
}
