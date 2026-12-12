import type {
  AuditableResourceType,
  CatalogResource,
  CatalogStats,
  PendingAuditRecord,
} from '../types.ts';

export interface CatalogDeltaWireItem {
  uid: string;
  resource_type?: { value?: string; label?: string } | string | null;
  sku?: string;
  name?: string;
  serial_number?: string;
  status?: string;
  condition?: string;
  location?: string;
  expires_at?: string | null;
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

export function mapWireCatalogItem(item: CatalogDeltaWireItem): CatalogResource {
  return {
    uid: item.uid,
    resourceType: normalizeCatalogResourceType(item.resource_type),
    sku: item.sku ?? '',
    name: item.name ?? '',
    serialNumber: item.serial_number ?? '',
    status: item.status ?? '',
    condition: item.condition ?? '',
    location: item.location ?? '',
    expiresAt: item.expires_at ?? null,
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

const DB_NAME = 'labmango-resource-audit-v1';
const DB_VERSION = 1;
const STORE_CATALOG = 'catalog';
const STORE_META = 'meta';
const STORE_QUEUE = 'queue';
const META_LAST_SYNC_KEY = 'lastSyncAt';

const FALLBACK_CATALOG_KEY = 'lm:audit:catalog:v1';
const FALLBACK_META_KEY = 'lm:audit:lastSyncAt:v1';
const FALLBACK_QUEUE_KEY = 'lm:audit:queue:v1';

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
