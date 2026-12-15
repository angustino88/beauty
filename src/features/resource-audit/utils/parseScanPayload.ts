import type { CatalogResource, SessionAuditEntry } from '../types.ts';

export type ParsedScanKind = 'uid' | 'sku' | 'empty';

export interface ParsedScanPayload {
  kind: ParsedScanKind;
  value: string;
  raw: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FORMULA_TRIGGER_PATTERN = /^[\t\r ]*[=+\-@]/;

/** Removes USB HID control characters (STX/ETX/CR/LF/NUL/TAB) and outer whitespace. */
export function sanitizeRawScan(raw: string): string {
  let cleaned = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code >= 0x20 && code !== 0x7f) {
      cleaned += raw[i];
    }
  }
  return cleaned.trim();
}

function classifyIdentifier(candidate: string, raw: string): ParsedScanPayload {
  const cleaned = sanitizeRawScan(candidate);
  if (!cleaned) return { kind: 'empty', value: '', raw };
  if (UUID_REGEX.test(cleaned)) {
    return { kind: 'uid', value: cleaned.toLowerCase(), raw };
  }
  return { kind: 'sku', value: cleaned, raw };
}

/**
 * Parses QR / barcode strings from printed Lab Mango stickers, USB handheld scanners,
 * deep-link URLs, or JSON payloads into a normalized UID or SKU identifier.
 */
export function parseScanPayload(rawInput: string): ParsedScanPayload {
  const cleaned = sanitizeRawScan(rawInput);
  if (!cleaned) {
    return { kind: 'empty', value: '', raw: rawInput };
  }

  // 1. Direct UUID
  if (UUID_REGEX.test(cleaned)) {
    return { kind: 'uid', value: cleaned.toLowerCase(), raw: rawInput };
  }

  // 2. JSON payload (e.g. {"uid": "..."} or {"sku": "CMP-0041"})
  if (cleaned.startsWith('{') && cleaned.endsWith('}')) {
    try {
      const parsed = JSON.parse(cleaned) as Record<string, unknown>;
      if (typeof parsed.uid === 'string' && parsed.uid.trim()) {
        return classifyIdentifier(parsed.uid, rawInput);
      }
      if (typeof parsed.sku === 'string' && parsed.sku.trim()) {
        return classifyIdentifier(parsed.sku, rawInput);
      }
      if (typeof parsed.serial_number === 'string' && parsed.serial_number.trim()) {
        return classifyIdentifier(parsed.serial_number, rawInput);
      }
      if (typeof parsed.code === 'string' && parsed.code.trim()) {
        return classifyIdentifier(parsed.code, rawInput);
      }
    } catch {
      // Fall through to URL / plain-text parsing
    }
  }

  // 3. URL payload (e.g. https://.../resources/uid/<uuid>, .../sku/<sku>, ?sku=..., ?uid=...)
  if (/^https?:\/\//i.test(cleaned)) {
    try {
      const url = new URL(cleaned);
      const paramUid = url.searchParams.get('uid');
      if (paramUid) return classifyIdentifier(paramUid, rawInput);
      const paramSku = url.searchParams.get('sku') ?? url.searchParams.get('code');
      if (paramSku) return classifyIdentifier(paramSku, rawInput);

      const segments = url.pathname.split('/').filter(Boolean).map((segment) => {
        try {
          return decodeURIComponent(segment);
        } catch {
          return segment;
        }
      });

      for (let i = 0; i < segments.length; i += 1) {
        if (UUID_REGEX.test(segments[i])) {
          return { kind: 'uid', value: segments[i].toLowerCase(), raw: rawInput };
        }
        const lower = segments[i].toLowerCase();
        if ((lower === 'sku' || lower === 'uid') && segments[i + 1]) {
          return classifyIdentifier(segments[i + 1], rawInput);
        }
      }
    } catch {
      // Fall through to prefix / plain SKU handling
    }
  }

  // 4. Prefixed label formats (e.g. "SKU:CMP-0041", "UID:550e...", "SN:12345")
  const prefixMatch = /^(?:sku|uid|sn|serial|asset)\s*[:=#]\s*(.+)$/i.exec(cleaned);
  if (prefixMatch?.[1]) {
    return classifyIdentifier(prefixMatch[1], rawInput);
  }

  // 5. Plain SKU / barcode string
  return { kind: 'sku', value: cleaned, raw: rawInput };
}

export interface CatalogMatchResult {
  exact: CatalogResource | null;
  candidates: CatalogResource[];
  matchKind: 'uid_exact' | 'sku_exact' | 'serial_exact' | 'label_exact' | 'name_exact' | 'partial' | 'none';
}

/**
 * Matches a parsed scan payload against the locally cached audit catalog.
 * Exact UID, SKU, or serial matches resolve immediately without requiring network access.
 */
export function matchCatalogResources(
  catalog: readonly CatalogResource[],
  parsed: ParsedScanPayload,
  limit = 10,
): CatalogMatchResult {
  if (parsed.kind === 'empty' || !parsed.value) {
    return { exact: null, candidates: [], matchKind: 'none' };
  }

  const needle = parsed.value.toLowerCase();

  if (parsed.kind === 'uid') {
    const uidHit = catalog.find((item) => item.uid.toLowerCase() === needle) ?? null;
    return uidHit
      ? { exact: uidHit, candidates: [uidHit], matchKind: 'uid_exact' }
      : { exact: null, candidates: [], matchKind: 'none' };
  }

  // Exact SKU match (primary Lab Mango QR sticker encoding)
  const exactSkuMatches = catalog.filter((item) => item.sku.trim().toLowerCase() === needle);
  if (exactSkuMatches.length === 1) {
    return { exact: exactSkuMatches[0], candidates: exactSkuMatches, matchKind: 'sku_exact' };
  }
  if (exactSkuMatches.length > 1) {
    return { exact: null, candidates: exactSkuMatches.slice(0, limit), matchKind: 'sku_exact' };
  }

  // Exact serial number match (manufacturer barcode sticker on hardware)
  const exactSerialMatches = catalog.filter(
    (item) => item.serialNumber && item.serialNumber.trim().toLowerCase() === needle,
  );
  if (exactSerialMatches.length === 1) {
    return { exact: exactSerialMatches[0], candidates: exactSerialMatches, matchKind: 'serial_exact' };
  }
  if (exactSerialMatches.length > 1) {
    return { exact: null, candidates: exactSerialMatches.slice(0, limit), matchKind: 'serial_exact' };
  }

  // Exact equipment LOG label match (label that was on the asset before registration)
  const exactLabelMatches = catalog.filter(
    (item) => item.logLabel && item.logLabel.trim().toLowerCase() === needle,
  );
  if (exactLabelMatches.length === 1) {
    return { exact: exactLabelMatches[0], candidates: exactLabelMatches, matchKind: 'label_exact' };
  }
  if (exactLabelMatches.length > 1) {
    return { exact: null, candidates: exactLabelMatches.slice(0, limit), matchKind: 'label_exact' };
  }

  // Exact name match
  const exactNameMatches = catalog.filter((item) => item.name.trim().toLowerCase() === needle);
  if (exactNameMatches.length === 1) {
    return { exact: exactNameMatches[0], candidates: exactNameMatches, matchKind: 'name_exact' };
  }

  // Partial search across SKU, serial number, name, and location (for manual typing)
  const partials = catalog
    .filter((item) => {
      return (
        item.sku.toLowerCase().includes(needle)
        || item.serialNumber.toLowerCase().includes(needle)
        || item.name.toLowerCase().includes(needle)
        || item.location.toLowerCase().includes(needle)
      );
    })
    .slice(0, limit);

  if (partials.length > 0) {
    return { exact: null, candidates: partials, matchKind: 'partial' };
  }

  return { exact: null, candidates: [], matchKind: 'none' };
}

export interface UsbBurstState {
  buffer: string;
  lastKeyTime: number;
}

export const USB_SCANNER_MAX_GAP_MS = 110;
export const USB_SCANNER_MIN_LENGTH = 3;

/**
 * Pure keystroke burst accumulator for USB HID keyboard-wedge barcode/QR scanners.
 * Returns `{ nextState, scannedValue }` where `scannedValue` is non-null when a complete burst finishes.
 */
export function feedUsbScannerKey(
  state: UsbBurstState,
  key: string,
  timestampMs: number,
  options: { maxGapMs?: number; minLength?: number } = {},
): { nextState: UsbBurstState; scannedValue: string | null } {
  const maxGapMs = options.maxGapMs ?? USB_SCANNER_MAX_GAP_MS;
  const minLength = options.minLength ?? USB_SCANNER_MIN_LENGTH;
  const elapsed = state.lastKeyTime > 0 ? timestampMs - state.lastKeyTime : 0;

  if (key === 'Enter' || key === 'Tab') {
    const valid = state.buffer.length >= minLength && elapsed <= maxGapMs * 2;
    return {
      nextState: { buffer: '', lastKeyTime: 0 },
      scannedValue: valid ? state.buffer : null,
    };
  }

  if (key.length !== 1) {
    return { nextState: state, scannedValue: null };
  }

  if (state.buffer.length > 0 && elapsed > maxGapMs) {
    return {
      nextState: { buffer: key, lastKeyTime: timestampMs },
      scannedValue: null,
    };
  }

  return {
    nextState: { buffer: `${state.buffer}${key}`, lastKeyTime: timestampMs },
    scannedValue: null,
  };
}

function escapeCsvCell(raw: string): string {
  const neutralized = FORMULA_TRIGGER_PATTERN.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/**
 * Ranked instant local catalog typeahead for manual search in the scanner omnibar.
 * Prioritizes SKU / serial prefixes over substring matches in name or location.
 */
export function searchCatalogTypeahead(
  catalog: readonly CatalogResource[],
  rawQuery: string,
  limit = 6,
): CatalogResource[] {
  const needle = sanitizeRawScan(rawQuery).toLowerCase();
  if (needle.length < 2 || catalog.length === 0) return [];

  const scored: Array<{ item: CatalogResource; rank: number }> = [];
  for (const item of catalog) {
    const sku = item.sku.trim().toLowerCase();
    const serial = item.serialNumber.trim().toLowerCase();
    const label = (item.logLabel ?? '').trim().toLowerCase();
    const name = item.name.trim().toLowerCase();
    const location = item.location.trim().toLowerCase();
    const uid = item.uid.toLowerCase();

    let rank = -1;
    if (sku === needle || serial === needle || label === needle || uid === needle) {
      rank = 0;
    } else if (sku.startsWith(needle) || serial.startsWith(needle) || (label && label.startsWith(needle))) {
      rank = 1;
    } else if (name.startsWith(needle)) {
      rank = 2;
    } else if (sku.includes(needle) || serial.includes(needle)) {
      rank = 3;
    } else if (name.includes(needle)) {
      rank = 4;
    } else if (location.includes(needle) || uid.startsWith(needle)) {
      rank = 5;
    }

    if (rank >= 0) {
      scored.push({ item, rank });
    }
  }

  scored.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return (a.item.sku || a.item.name).localeCompare(b.item.sku || b.item.name);
  });

  return scored.slice(0, limit).map((entry) => entry.item);
}

/** Splits semicolon-delimited quick remarks into trimmed non-empty segments. */
function splitRemarkSegments(text: string): string[] {
  return text
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Checks whether a quick-remark chip is already present in the remarks text. */
export function hasRemarkChip(current: string, chip: string): boolean {
  const target = chip.trim().toLowerCase();
  if (!target) return false;
  return splitRemarkSegments(current).some((segment) => segment.toLowerCase() === target);
}

/**
 * Toggles a quick-remark chip inside a semicolon-delimited remarks string.
 * Clicking an active chip removes only that segment; clicking an inactive chip appends it.
 */
export function toggleRemarkChip(current: string, chip: string, maxLength = 255): string {
  const target = chip.trim();
  if (!target) return current;
  const targetLower = target.toLowerCase();
  const segments = splitRemarkSegments(current);
  const exists = segments.some((segment) => segment.toLowerCase() === targetLower);

  if (exists) {
    return segments
      .filter((segment) => segment.toLowerCase() !== targetLower)
      .join('; ');
  }

  const next = [...segments, target].join('; ');
  return next.slice(0, maxLength);
}

/**
 * Prevents single-key verdict shortcuts (1/2/3) from firing in the middle of a rapid
 * USB HID barcode scanner keystroke burst.
 */
export function isShortcutBlockedByUsbBurst(
  nowMs: number,
  lastPrintableKeyMs: number,
  maxGapMs = USB_SCANNER_MAX_GAP_MS,
): boolean {
  if (lastPrintableKeyMs <= 0) return false;
  const delta = nowMs - lastPrintableKeyMs;
  return delta >= 0 && delta <= maxGapMs;
}

/**
 * Derives the live sync status of a session entry against the current IndexedDB outbox keys.
 * Ensures entries recorded offline automatically reflect "synced" once flushed.
 */
export function resolveSessionSyncStatus(
  entry: Pick<SessionAuditEntry, 'idempotencyKey' | 'syncStatus'>,
  pendingKeys: ReadonlySet<string>,
): SessionAuditEntry['syncStatus'] {
  if (entry.syncStatus === 'queued' && !pendingKeys.has(entry.idempotencyKey)) {
    return 'synced';
  }
  return entry.syncStatus;
}

/** Exports the current audit session entries to RFC 4180 CSV with CWE-1236 formula protection. */
export function buildSessionAuditCsv(entries: readonly SessionAuditEntry[]): string {
  const header = [
    'Audited At',
    'Resource Type',
    'SKU',
    'Name',
    'Serial Number',
    'Location',
    'Result',
    'Remarks',
    'Sync Status',
    'UID',
    'Idempotency Key',
  ];
  const rows = entries.map((entry) => [
    entry.auditedAt,
    entry.target.resourceType,
    entry.target.sku,
    entry.target.name,
    entry.target.serialNumber,
    entry.target.location,
    entry.result,
    entry.remarks,
    entry.syncStatus,
    entry.target.uid ?? '',
    entry.idempotencyKey,
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export interface AuditLogCsvRow {
  id: number;
  auditedAt: string;
  resourceType: string;
  resourceName: string;
  result: string;
  auditor: string;
  remarks: string;
}

/** Exports Audit Log rows to RFC 4180 CSV with CWE-1236 formula protection. */
export function buildAuditLogCsv(entries: readonly AuditLogCsvRow[]): string {
  const header = [
    'Audit ID',
    'Audited At',
    'Resource Type',
    'Resource Name',
    'Result',
    'Auditor',
    'Remarks',
  ];
  const rows = entries.map((entry) => [
    String(entry.id),
    entry.auditedAt,
    entry.resourceType,
    entry.resourceName,
    entry.result,
    entry.auditor,
    entry.remarks,
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}


/**
 * True when `rawInput` already identifies exactly one catalog item by UID, SKU, serial number or
 * LOG label and no other item's code is a longer code starting with it, so the user cannot
 * still be typing a different code. Used to open typed codes without pressing Enter.
 */
export function isUnambiguousCatalogCode(
  catalog: readonly CatalogResource[],
  rawInput: string,
): boolean {
  const parsed = parseScanPayload(rawInput);
  if (parsed.kind === 'empty' || !parsed.value) return false;
  const needle = parsed.value.toLowerCase();
  if (parsed.kind === 'uid') {
    return catalog.some((item) => item.uid.toLowerCase() === needle);
  }
  if (needle.length < USB_SCANNER_MIN_LENGTH) return false;

  let exactUid: string | null = null;
  for (const item of catalog) {
    const codes = [item.sku, item.serialNumber, item.logLabel ?? ''].map((code) => code.trim().toLowerCase());
    if (codes.includes(needle)) {
      if (exactUid !== null && exactUid !== item.uid) return false;
      exactUid = item.uid;
    }
    if (codes.some((code) => code.length > needle.length && code.startsWith(needle))) {
      return false;
    }
  }
  return exactUid !== null;
}
