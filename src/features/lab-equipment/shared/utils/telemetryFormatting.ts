export const NO_AUTO_REFRESH_QUERY_OPTIONS = {
  refetchOnFocus: false,
  refetchOnReconnect: false,
} as const;

const GB_PER_TB = 1024;
const WARRANTY_EXPIRING_SOON_DAYS = 90;

function formatCompactDecimal(value: number): string {
  return String(Number(value.toFixed(2)));
}

function finiteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/**
 * Formats a storage quantity given in gigabytes.
 * Converts to TB once the value reaches or exceeds 1024 GB.
 */
export function formatStorageGb(gb: number): string {
  if (!Number.isFinite(gb)) return '—';
  const clamped = Math.max(gb, 0);
  if (clamped >= GB_PER_TB) {
    return `${formatCompactDecimal(clamped / GB_PER_TB)} TB`;
  }
  return `${formatCompactDecimal(clamped)} GB`;
}

export interface NormalizedDiskDrive {
  name: string;
  mountpoint?: string;
  totalGb: number;
  usedGb: number;
  freeGb: number;
  percent: number;
}

/**
 * Normalizes both the agent computing-profile disk_usage schema
 * (`capacity_gb`, `used_gb`, `free_gb`, `percent`) and legacy (`total`, `used`).
 */
export function normalizeDiskUsageEntry(raw: unknown): NormalizedDiskDrive | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const entry = raw as Record<string, unknown>;
  const name = typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim() : 'Drive';
  const mountpoint = typeof entry.mountpoint === 'string' && entry.mountpoint.trim() ? entry.mountpoint.trim() : undefined;

  const totalGb = finiteNumber(entry.capacity_gb ?? entry.total);
  const usedGbRaw = finiteNumber(entry.used_gb ?? entry.used);
  const freeGbRaw = finiteNumber(entry.free_gb);
  const percentRaw = finiteNumber(entry.percent);

  if (totalGb === null || totalGb <= 0) {
    return {
      name,
      mountpoint,
      totalGb: 0,
      usedGb: Math.max(usedGbRaw ?? 0, 0),
      freeGb: Math.max(freeGbRaw ?? 0, 0),
      percent: percentRaw !== null ? Math.min(100, Math.max(0, Math.round(percentRaw))) : 0,
    };
  }

  const usedGb = usedGbRaw !== null ? Math.max(usedGbRaw, 0) : freeGbRaw !== null ? Math.max(totalGb - freeGbRaw, 0) : 0;
  const freeGb = freeGbRaw !== null ? Math.max(freeGbRaw, 0) : Math.max(totalGb - usedGb, 0);
  const computedPercent = percentRaw !== null ? percentRaw : (usedGb / totalGb) * 100;

  return {
    name,
    mountpoint,
    totalGb,
    usedGb,
    freeGb,
    percent: Math.min(100, Math.max(0, Math.round(computedPercent))),
  };
}

export type WarrantyStatus = 'active' | 'expiring_soon' | 'expired';

export interface WarrantyClassification {
  formattedDate: string;
  status: WarrantyStatus;
  daysRemaining: number;
  tooltip: string;
}

/**
 * Classifies a warranty end date into active (>90 days), expiring_soon (0..90 days), or expired (<0 days).
 */
export function classifyWarrantyExpiry(value: string | null | undefined, now: Date = new Date()): WarrantyClassification | null {
  if (!value) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;

  // Parse YYYY-MM-DD as a local calendar day to avoid UTC off-by-one shifts.
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  let target: Date;
  if (dateOnlyMatch) {
    target = new Date(Number(dateOnlyMatch[1]), Number(dateOnlyMatch[2]) - 1, Number(dateOnlyMatch[3]));
  } else {
    target = new Date(trimmed);
  }
  if (Number.isNaN(target.getTime())) return null;

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const daysRemaining = Math.round((startOfTarget.getTime() - startOfToday.getTime()) / 86_400_000);

  const yyyy = String(startOfTarget.getFullYear()).padStart(4, '0');
  const mm = String(startOfTarget.getMonth() + 1).padStart(2, '0');
  const dd = String(startOfTarget.getDate()).padStart(2, '0');
  const formattedDate = `${yyyy}-${mm}-${dd}`;

  if (daysRemaining < 0) {
    const daysAgo = Math.abs(daysRemaining);
    return {
      formattedDate,
      status: 'expired',
      daysRemaining,
      tooltip: `Warranty expired ${daysAgo} ${daysAgo === 1 ? 'day' : 'days'} ago`,
    };
  }
  if (daysRemaining === 0) {
    return {
      formattedDate,
      status: 'expiring_soon',
      daysRemaining: 0,
      tooltip: 'Warranty expires today',
    };
  }
  if (daysRemaining <= WARRANTY_EXPIRING_SOON_DAYS) {
    return {
      formattedDate,
      status: 'expiring_soon',
      daysRemaining,
      tooltip: `Warranty expires in ${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'}`,
    };
  }
  return {
    formattedDate,
    status: 'active',
    daysRemaining,
    tooltip: `Warranty active (${daysRemaining.toLocaleString()} days remaining)`,
  };
}

/**
 * Toggles a status filter when clicking a status in Status overview.
 * - If the clicked status is already the sole active status filter, clears it (`null`).
 * - Otherwise activates the status filter for that clicked status (`[clickedKey]`).
 */
export function toggleStatusOverviewFilter(
  current: readonly (string | number)[] | null | undefined,
  clickedKey: string,
  normalize: (value: unknown) => string = (value) => String(value ?? '').trim().toLowerCase(),
): string[] | null {
  const normalizedTarget = normalize(clickedKey);
  if (!normalizedTarget || normalizedTarget === '__unknown') {
    return current?.length ? current.map(String) : null;
  }
  const activeNormalized = (current ?? []).map((item) => normalize(item)).filter(Boolean);
  if (activeNormalized.length === 1 && activeNormalized[0] === normalizedTarget) {
    return null;
  }
  return [clickedKey];
}

export type SystemInfoSectionId = 'os' | 'hardware' | 'memory' | 'gpu' | 'network' | 'battery' | 'agent' | 'other';
export type SystemInfoTone = 'info' | 'primary' | 'reserved' | 'warning' | 'success' | 'neutral';

export interface SystemInfoRow {
  key: string;
  label: string;
  value: string;
  mono?: boolean;
}

export interface SystemInfoMeter {
  label: string;
  percent: number;
  detail: string;
}

export interface SystemInfoSection {
  id: SystemInfoSectionId;
  title: string;
  tone: SystemInfoTone;
  meter?: SystemInfoMeter;
  rows: SystemInfoRow[];
}

export interface ParsedSystemInfo {
  headline?: string;
  subtitle?: string;
  sections: SystemInfoSection[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || trimmed === '—' || trimmed === '-') return null;
    return trimmed;
  }
  return null;
}

function humanizeKey(key: string): string {
  const leaf = key.includes('.') ? key.slice(key.lastIndexOf('.') + 1) : key;
  return leaf
    .replace(/_/g, ' ')
    .replace(/\b(os|ip|mac|cpu|gpu|gpus|bios|sku|mhz|gb|mb|ram|id)\b/gi, (m) => m.toUpperCase())
    .replace(/^\w/, (c) => c.toUpperCase());
}

function formatDurationSeconds(seconds: number): string {
  if (seconds === -2) return 'Unlimited (AC power)';
  if (seconds === -1) return 'Calculating';
  if (seconds < 0) return 'Unknown';
  const totalMinutes = Math.round(seconds / 60);
  if (totalMinutes < 1) return '< 1m';
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

function formatMhz(mhz: number): string {
  if (mhz >= 1000) return `${formatCompactDecimal(mhz / 1000)} GHz`;
  return `${Math.round(mhz)} MHz`;
}

function formatVramMb(mb: number): string {
  if (mb >= 1024) return formatStorageGb(mb / 1024);
  return `${Math.round(mb)} MB`;
}

function parseBooleanValue(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'true' || lower === 'yes') return true;
    if (lower === 'false' || lower === 'no') return false;
  }
  return null;
}

function flattenToMap(value: unknown): { flat: Map<string, unknown>; gpus: Array<Record<string, unknown>> } {
  const flat = new Map<string, unknown>();
  const gpus: Array<Record<string, unknown>> = [];

  if (Array.isArray(value)) {
    for (const item of value) {
      if (!isPlainObject(item)) continue;
      const k = typeof item.item === 'string' ? item.item.trim() : '';
      if (!k) continue;
      flat.set(k, item.value);
    }
    return { flat, gpus };
  }

  if (!isPlainObject(value)) return { flat, gpus };

  for (const [key, entryValue] of Object.entries(value)) {
    if (key === 'gpus') {
      if (Array.isArray(entryValue)) {
        for (const gpu of entryValue) {
          if (isPlainObject(gpu)) gpus.push(gpu);
        }
      } else {
        const text = cleanText(entryValue);
        if (text) flat.set('gpus', text);
      }
      continue;
    }

    if (isPlainObject(entryValue)) {
      for (const [nestedKey, nestedValue] of Object.entries(entryValue)) {
        flat.set(`${key}.${nestedKey}`, nestedValue);
      }
    } else {
      flat.set(key, entryValue);
    }
  }

  return { flat, gpus };
}

/**
 * Parses agent `system_info` (nested object, dot-notated flat object, or legacy `{item, value}[]`)
 * into structured, deduplicated, color-coded sections for display.
 */
export function parseSystemInfoSections(value: unknown): ParsedSystemInfo {
  const { flat, gpus } = flattenToMap(value);
  const consumed = new Set<string>();

  const take = (...keys: string[]): unknown => {
    let found: unknown = undefined;
    for (const key of keys) {
      if (flat.has(key)) {
        consumed.add(key);
        if (found === undefined || cleanText(found) === null) {
          found = flat.get(key);
        }
      }
    }
    return found;
  };

  const sections: SystemInfoSection[] = [];

  // 1. Operating System
  const osRows: SystemInfoRow[] = [];
  const osName = cleanText(take('os_name'));
  const osVersion = cleanText(take('os_version'));
  const osBuild = cleanText(take('os_build'));
  const osManufacturer = cleanText(take('os_manufacturer'));
  const architecture = cleanText(take('architecture'));
  const bootTime = cleanText(take('boot_time'));

  if (osName) osRows.push({ key: 'os_name', label: 'OS', value: osName });
  if (osVersion) osRows.push({ key: 'os_version', label: 'Version', value: osVersion, mono: true });
  if (osBuild) osRows.push({ key: 'os_build', label: 'Build', value: osBuild, mono: true });
  if (osManufacturer) osRows.push({ key: 'os_manufacturer', label: 'Vendor', value: osManufacturer });
  if (architecture) osRows.push({ key: 'architecture', label: 'Architecture', value: architecture, mono: true });
  if (bootTime) osRows.push({ key: 'boot_time', label: 'Last boot', value: bootTime, mono: true });
  if (osRows.length > 0) {
    sections.push({ id: 'os', title: 'Operating System', tone: 'info', rows: osRows });
  }

  // 2. Hardware & CPU
  const hwRows: SystemInfoRow[] = [];
  const systemManufacturer = cleanText(take('system_manufacturer'));
  const systemModel = cleanText(take('system_model'));
  const systemName = cleanText(take('system_name'));
  const systemType = cleanText(take('system_type'));
  const systemSku = cleanText(take('system_sku'));
  const platformRole = cleanText(take('platform_role'));
  const processorName = cleanText(take('processor_name'));
  const processorSpeed = finiteNumber(take('processor_speed_mhz'));
  const processorCores = finiteNumber(take('processor_cores'));
  const processorLogical = finiteNumber(take('processor_logical'));
  const baseboardManufacturer = cleanText(take('baseboard_manufacturer'));
  const baseboardProduct = cleanText(take('baseboard_product'));
  const baseboardVersion = cleanText(take('baseboard_version'));
  const biosVersion = cleanText(take('bios_version'));
  const biosReleaseDate = cleanText(take('bios_release_date'));
  const secureBoot = parseBooleanValue(take('secure_boot_state'));

  const deviceSummary = [systemManufacturer, systemModel].filter(Boolean).join(' ');
  if (deviceSummary) hwRows.push({ key: 'device', label: 'Device', value: deviceSummary });
  if (systemName && systemName !== cleanText(flat.get('hostname')) && systemName !== cleanText(flat.get('network.hostname'))) {
    hwRows.push({ key: 'system_name', label: 'System name', value: systemName, mono: true });
  }
  if (systemType) hwRows.push({ key: 'system_type', label: 'System type', value: systemType });
  if (systemSku) hwRows.push({ key: 'system_sku', label: 'System SKU', value: systemSku, mono: true });
  if (platformRole) hwRows.push({ key: 'platform_role', label: 'Role', value: platformRole });
  if (processorName) hwRows.push({ key: 'processor_name', label: 'Processor', value: processorName });
  if (processorCores !== null || processorLogical !== null) {
    const parts: string[] = [];
    if (processorCores !== null) parts.push(`${processorCores} ${processorCores === 1 ? 'core' : 'cores'}`);
    if (processorLogical !== null) parts.push(`${processorLogical} ${processorLogical === 1 ? 'thread' : 'threads'}`);
    hwRows.push({ key: 'cpu_topology', label: 'Topology', value: parts.join(' / ') });
  }
  if (processorSpeed !== null && processorSpeed > 0) {
    hwRows.push({ key: 'processor_speed_mhz', label: 'Clock speed', value: formatMhz(processorSpeed), mono: true });
  }
  const boardSummary = [baseboardManufacturer, baseboardProduct, baseboardVersion].filter(Boolean).join(' ');
  if (boardSummary) hwRows.push({ key: 'baseboard', label: 'Baseboard', value: boardSummary });
  if (biosVersion) {
    hwRows.push({
      key: 'bios_version',
      label: 'BIOS',
      value: biosReleaseDate ? `${biosVersion} (${biosReleaseDate})` : biosVersion,
      mono: true,
    });
  } else if (biosReleaseDate) {
    hwRows.push({ key: 'bios_release_date', label: 'BIOS date', value: biosReleaseDate, mono: true });
  }
  if (secureBoot !== null) {
    hwRows.push({ key: 'secure_boot_state', label: 'Secure Boot', value: secureBoot ? 'Enabled' : 'Disabled' });
  }
  if (hwRows.length > 0) {
    sections.push({ id: 'hardware', title: 'Hardware & CPU', tone: 'primary', rows: hwRows });
  }

  // 3. Memory
  const memPercent = finiteNumber(take('memory.percent'));
  const memUsed = finiteNumber(take('memory.used_gb'));
  const memCapacity = finiteNumber(take('memory.capacity_gb'));
  const memAvailable = finiteNumber(take('memory.available_gb'));
  const memRows: SystemInfoRow[] = [];
  if (memCapacity !== null) memRows.push({ key: 'memory.capacity_gb', label: 'Capacity', value: formatStorageGb(memCapacity), mono: true });
  if (memUsed !== null) memRows.push({ key: 'memory.used_gb', label: 'Used', value: formatStorageGb(memUsed), mono: true });
  if (memAvailable !== null) memRows.push({ key: 'memory.available_gb', label: 'Available', value: formatStorageGb(memAvailable), mono: true });

  const memMeter: SystemInfoMeter | undefined = memPercent !== null
    ? {
        label: 'Usage',
        percent: Math.min(100, Math.max(0, Math.round(memPercent))),
        detail: memUsed !== null && memCapacity !== null
          ? `${formatStorageGb(memUsed)} / ${formatStorageGb(memCapacity)} (${formatCompactDecimal(memPercent)}%)`
          : `${formatCompactDecimal(memPercent)}%`,
      }
    : undefined;

  if (memMeter || memRows.length > 0) {
    sections.push({ id: 'memory', title: 'Memory', tone: 'reserved', meter: memMeter, rows: memRows });
  }

  // 4. Graphics (GPUs)
  const gpuRows: SystemInfoRow[] = [];
  if (gpus.length > 0) {
    gpus.forEach((gpu, index) => {
      const name = cleanText(gpu.name) ?? cleanText(gpu.video_processor) ?? `GPU ${index + 1}`;
      const vramMb = finiteNumber(gpu.memory_mb);
      const driver = cleanText(gpu.driver_version);
      const details: string[] = [];
      if (vramMb !== null && vramMb > 0) details.push(formatVramMb(vramMb));
      if (driver) details.push(`Driver ${driver}`);
      gpuRows.push({
        key: `gpu_${index}`,
        label: gpus.length > 1 ? `GPU ${index + 1}` : 'Adapter',
        value: details.length > 0 ? `${name} (${details.join(' · ')})` : name,
      });
    });
  } else {
    const gpuFallback = cleanText(take('gpus'));
    if (gpuFallback) {
      gpuRows.push({ key: 'gpus', label: 'Adapter', value: gpuFallback });
    }
  }
  if (gpuRows.length > 0) {
    sections.push({ id: 'gpu', title: 'Graphics', tone: 'warning', rows: gpuRows });
  }

  // 5. Network (deduplicates network.* and top-level aliases)
  const netRows: SystemInfoRow[] = [];
  const hostname = cleanText(take('network.hostname', 'hostname'));
  const ipAddress = cleanText(take('network.ip_address', 'ip_address'));
  const macAddress = cleanText(take('network.mac_address', 'mac_address'));
  if (hostname) netRows.push({ key: 'hostname', label: 'Hostname', value: hostname, mono: true });
  if (ipAddress) netRows.push({ key: 'ip_address', label: 'IP address', value: ipAddress, mono: true });
  if (macAddress) netRows.push({ key: 'mac_address', label: 'MAC address', value: macAddress, mono: true });
  if (netRows.length > 0) {
    sections.push({ id: 'network', title: 'Network', tone: 'success', rows: netRows });
  }

  // 6. Power & Battery
  const batPercent = finiteNumber(take('battery.percent'));
  const batPlugged = parseBooleanValue(take('battery.plugged_in'));
  const batSecsLeft = finiteNumber(take('battery.secs_left'));
  const batRows: SystemInfoRow[] = [];
  if (batPlugged !== null) {
    batRows.push({ key: 'battery.plugged_in', label: 'Power source', value: batPlugged ? 'Plugged in (AC)' : 'On battery' });
  }
  if (batSecsLeft !== null) {
    batRows.push({ key: 'battery.secs_left', label: 'Time left', value: formatDurationSeconds(batSecsLeft) });
  }
  const batMeter: SystemInfoMeter | undefined = batPercent !== null
    ? {
        label: 'Charge',
        percent: Math.min(100, Math.max(0, Math.round(batPercent))),
        detail: `${formatCompactDecimal(batPercent)}%`,
      }
    : undefined;
  if (batMeter || batRows.length > 0) {
    sections.push({ id: 'battery', title: 'Power & Battery', tone: 'warning', meter: batMeter, rows: batRows });
  }

  // 7. Agent & Sync
  const agentRows: SystemInfoRow[] = [];
  const agentVersion = cleanText(take('agent_version'));
  const lastUpdated = cleanText(take('last_updated'));
  if (agentVersion) agentRows.push({ key: 'agent_version', label: 'Agent version', value: agentVersion, mono: true });
  if (lastUpdated) agentRows.push({ key: 'last_updated', label: 'Last updated', value: lastUpdated, mono: true });
  if (agentRows.length > 0) {
    sections.push({ id: 'agent', title: 'Agent & Sync', tone: 'neutral', rows: agentRows });
  }

  // 8. Any remaining custom / legacy entries
  const otherRows: SystemInfoRow[] = [];
  for (const [key, rawVal] of flat.entries()) {
    if (consumed.has(key)) continue;
    const text = cleanText(rawVal);
    if (!text) continue;
    otherRows.push({ key, label: humanizeKey(key), value: text });
  }
  if (otherRows.length > 0) {
    sections.push({ id: 'other', title: 'Additional Details', tone: 'neutral', rows: otherRows });
  }

  return {
    headline: hostname ?? systemName ?? undefined,
    subtitle: osName ?? undefined,
    sections,
  };
}
