import dayjs from 'dayjs';
import type {
  BenchResourceDetailRead,
  EquipmentDetailRead,
  LicenseRead,
  RoomRead,
  StationRead,
  UserReferenceRead,
} from '../../../shared/api/generated/api.ts';
import type { StatusTone } from '../../../shared/status/statusTone.ts';
import type { ResolvedAuditTarget } from '../types.ts';
import {
  formatAssetStateLabel,
  getLicenseExpiryMeta,
  type ExpiryBadgeMeta,
} from './auditPresentation.ts';

function resolveImageUrl(url?: string | null): string | null {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return trimmed;
  return `/${trimmed}`;
}

export type RawResourceDetail =
  | { type: 'equipment'; data: EquipmentDetailRead }
  | { type: 'bench'; data: BenchResourceDetailRead }
  | { type: 'station'; data: StationRead }
  | { type: 'room'; data: RoomRead }
  | { type: 'license'; data: LicenseRead };

export interface ResourceSpecItem {
  label: string;
  value: string;
  mono?: boolean;
}

export type ResourceAlertTone = 'danger' | 'warning' | 'reserved' | 'info';
export type ResourceAlertIcon = 'alert' | 'calendar' | 'loan' | 'users' | 'wrench';

export interface ResourceAlertSignal {
  id: string;
  tone: ResourceAlertTone;
  icon: ResourceAlertIcon;
  label: string;
  detail?: string;
}

export interface ResourceHighlight {
  key: string;
  label: string;
  value: string;
  mono?: boolean;
  copyable?: boolean;
  tone?: 'default' | 'danger' | 'warning' | 'success' | 'info';
  /** Optional 0–100 capacity ratio rendered as an inline mini bar (e.g., seats, benches, power). */
  meterPercent?: number;
  detail?: string;
}

export interface ActiveLoanInfo {
  borrowerName: string;
  borrowerUser: UserReferenceRead | null;
  dueLabel: string | null;
  isOverdue: boolean;
}

export interface HeaderStatusMeta {
  rawStatus: string;
  label: string;
  isConditionOverride: boolean;
}

export interface AuditedResourceDetails {
  imageUrl: string | null;
  subtitle: string;
  location: string;
  locationSegments: string[];
  serialNumber: string;
  status: string;
  condition: string;
  /** Single smartest primary status pill for the card header (promotes abnormal condition over "Active"). */
  headerStatus: HeaderStatusMeta | null;
  owner: UserReferenceRead | null;
  department: string;
  /** Adaptive top-priority non-redundant specs tailored to resource type and populated data (max 4). */
  highlights: ResourceHighlight[];
  /** Exception-first actionable alerts (overdue loan, calibration due/overdue, license expiry, seat pressure). */
  alerts: ResourceAlertSignal[];
  /** Kept for backwards compatibility and targeted inspection. */
  primaryMetric: { label: string; value: string; mono?: boolean } | null;
  secondaryMetric: { label: string; value: string; mono?: boolean } | null;
  calibrationBadge: { label: string; tone: StatusTone; detail: string } | null;
  expiryBadge: ExpiryBadgeMeta | null;
  activeLoan: ActiveLoanInfo | null;
  /** True overflow specs only — never duplicates items already promoted into `highlights`. */
  extraSpecs: ResourceSpecItem[];
  notes: string;
}

const HEALTHY_LIFECYCLE_VALUES = new Set(['active', 'in_service', 'in service', 'available', 'operational']);
const HEALTHY_CONDITION_VALUES = new Set(['operational', 'good', 'normal', 'healthy', 'ok', 'active']);

function joinParts(parts: Array<string | null | undefined>, sep = ' · '): string {
  return parts
    .map((p) => (p ?? '').trim())
    .filter(Boolean)
    .join(sep);
}

function formatDateShort(raw?: string | null): string | null {
  if (!raw) return null;
  const parsed = dayjs(raw);
  return parsed.isValid() ? parsed.format('MMM D, YYYY') : null;
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function isTokenInText(token: string, haystack: string): boolean {
  const normToken = normalizeToken(token);
  const normHaystack = normalizeToken(haystack);
  if (!normToken || !normHaystack) return false;
  return ` ${normHaystack} `.includes(` ${normToken} `);
}

/**
 * Builds a clean subtitle that omits segments already present in the resource name
 * or duplicated across sibling fields (e.g. avoids repeating "Keysight · DSOX3024T"
 * when the resource title is already "Keysight InfiniiVision DSOX3024T").
 */
export function buildSmartSubtitle(
  resourceName: string,
  segments: Array<string | null | undefined>,
): string {
  const seen: string[] = [];
  const kept: string[] = [];

  for (const raw of segments) {
    const trimmed = (raw ?? '').trim();
    if (!trimmed) continue;
    if (isTokenInText(trimmed, resourceName)) continue;
    if (seen.some((prev) => isTokenInText(trimmed, prev) || isTokenInText(prev, trimmed))) {
      continue;
    }
    seen.push(trimmed);
    kept.push(trimmed);
  }

  return kept.join(' · ');
}

function buildCombinedModel(
  resourceName: string,
  manufacturer?: string | null,
  model?: string | null,
): string {
  const mRaw = (manufacturer ?? '').trim();
  const pRaw = (model ?? '').trim();
  const m = mRaw && !isTokenInText(mRaw, resourceName) ? mRaw : '';
  const p = pRaw && !isTokenInText(pRaw, resourceName) ? pRaw : '';
  if (m && p) {
    return isTokenInText(m, p) ? p : `${m} ${p}`;
  }
  return m || p;
}

function splitLocationSegments(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const parts = trimmed
    .split(/\s*(?:·|›|>|\/|->)\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  const deduped: string[] = [];
  for (const part of parts) {
    if (!deduped.some((existing) => existing.toLowerCase() === part.toLowerCase())) {
      deduped.push(part);
    }
  }
  return deduped;
}

function buildLocationSegments(
  parts: Array<string | null | undefined>,
  fallback: string,
): { location: string; segments: string[] } {
  const cleaned: string[] = [];
  for (const raw of parts) {
    const trimmed = (raw ?? '').trim();
    if (!trimmed) continue;
    if (!cleaned.some((existing) => existing.toLowerCase() === trimmed.toLowerCase())) {
      cleaned.push(trimmed);
    }
  }
  if (cleaned.length > 0) {
    return { location: cleaned.join(' · '), segments: cleaned };
  }
  const fallbackSegments = splitLocationSegments(fallback);
  return {
    location: fallbackSegments.join(' · '),
    segments: fallbackSegments,
  };
}

function resolveHeaderStatus(status: string, condition: string): HeaderStatusMeta | null {
  const statusLabel = formatAssetStateLabel(status);
  const conditionLabel = formatAssetStateLabel(condition);
  const statusNorm = status.trim().toLowerCase();
  const conditionNorm = condition.trim().toLowerCase();

  const statusIsHealthy = !statusNorm || HEALTHY_LIFECYCLE_VALUES.has(statusNorm);
  const conditionIsAbnormal = Boolean(conditionNorm) && !HEALTHY_CONDITION_VALUES.has(conditionNorm);

  // When lifecycle is healthy ("Active") but condition is abnormal ("In maintenance", "Damaged"),
  // promote the abnormal condition as the single truthful header status pill.
  if (statusIsHealthy && conditionIsAbnormal && conditionLabel) {
    return {
      rawStatus: condition,
      label: conditionLabel,
      isConditionOverride: true,
    };
  }

  if (statusLabel) {
    return {
      rawStatus: status,
      label: statusLabel,
      isConditionOverride: false,
    };
  }

  if (conditionLabel) {
    return {
      rawStatus: condition,
      label: conditionLabel,
      isConditionOverride: true,
    };
  }

  return null;
}

function clampPercent(used: number, total: number): number | undefined {
  if (!Number.isFinite(used) || !Number.isFinite(total) || total <= 0) return undefined;
  return Math.max(0, Math.min(100, Math.round((used / total) * 100)));
}

function formatWatts(value: number): string {
  return `${Math.round(value).toLocaleString()} W`;
}

interface CandidateSpec {
  key: string;
  label: string;
  value: string;
  mono?: boolean;
  copyable?: boolean;
  tone?: ResourceHighlight['tone'];
  meterPercent?: number;
  detail?: string;
  /** Higher priority specs are promoted into the visible Smart Highlights strip (max 4). */
  priority: number;
}

function partitionSmartSpecs(
  candidates: CandidateSpec[],
  maxHighlights = 4,
): { highlights: ResourceHighlight[]; extraSpecs: ResourceSpecItem[] } {
  const seenKeys = new Set<string>();
  const unique: CandidateSpec[] = [];

  for (const item of candidates) {
    if (!item.value.trim()) continue;
    if (seenKeys.has(item.key)) continue;
    seenKeys.add(item.key);
    unique.push(item);
  }

  const ordered = [...unique].sort((a, b) => b.priority - a.priority);
  const promoted = ordered.slice(0, maxHighlights);
  const overflow = ordered.slice(maxHighlights);

  const highlights: ResourceHighlight[] = promoted.map(
    ({ key, label, value, mono, copyable, tone, meterPercent, detail }) => ({
      key,
      label,
      value,
      mono,
      copyable,
      tone,
      meterPercent,
      detail,
    }),
  );

  const extraSpecs: ResourceSpecItem[] = overflow.map(({ label, value, mono }) => ({
    label,
    value,
    mono,
  }));

  return { highlights, extraSpecs };
}

/**
 * Normalizes the offline catalog target + optional live detail payload into a
 * smart, adaptive, deduplicated view-model for the scanner inspection card.
 */
export function buildAuditedResourceDetails(
  target: ResolvedAuditTarget,
  detail: RawResourceDetail | null,
  nowMs: number = Date.now(),
): AuditedResourceDetails {
  const baseLocation = buildLocationSegments([], target.location || '');
  const baseExpiry = getLicenseExpiryMeta(target.expiresAt, nowMs);
  const baseHeaderStatus = resolveHeaderStatus(target.status || '', target.condition || '');

  const baseAlerts: ResourceAlertSignal[] = [];
  if (baseExpiry && (baseExpiry.tone === 'danger' || baseExpiry.tone === 'warning')) {
    baseAlerts.push({
      id: 'license-expiry',
      tone: baseExpiry.tone,
      icon: 'calendar',
      label: baseExpiry.detail,
      detail: baseExpiry.detail,
    });
  }

  const baseHighlights: ResourceHighlight[] = [];
  if (target.serialNumber) {
    baseHighlights.push({
      key: 'serial',
      label: 'Serial',
      value: target.serialNumber,
      mono: true,
      copyable: true,
    });
  }
  if (baseExpiry && target.resourceType === 'license') {
    baseHighlights.push({
      key: 'expires',
      label: 'Expires',
      value: formatDateShort(target.expiresAt) ?? baseExpiry.label,
      tone: baseExpiry.tone === 'danger' ? 'danger' : baseExpiry.tone === 'warning' ? 'warning' : 'default',
      detail: baseExpiry.detail,
    });
  }

  const base: AuditedResourceDetails = {
    imageUrl: null,
    subtitle: '',
    location: baseLocation.location,
    locationSegments: baseLocation.segments,
    serialNumber: target.serialNumber || '',
    status: target.status || '',
    condition: target.condition || '',
    headerStatus: baseHeaderStatus,
    owner: null,
    department: '',
    highlights: baseHighlights,
    alerts: baseAlerts,
    primaryMetric: null,
    secondaryMetric: null,
    calibrationBadge: null,
    expiryBadge: baseExpiry,
    activeLoan: null,
    extraSpecs: [],
    notes: '',
  };

  if (!detail) return base;

  const displayName = target.name || target.sku || '';

  if (detail.type === 'equipment') {
    const eq = detail.data;
    const eqName = eq.name || displayName;
    const combinedModel = buildCombinedModel(eqName, eq.manufacturer?.name, eq.product_model?.name);
    const modelLine = joinParts([eq.manufacturer?.name, eq.product_model?.name]);
    const categoryLine = joinParts([eq.category?.name, eq.kind?.name]);
    const subtitle = buildSmartSubtitle(eqName, [
      combinedModel,
      eq.category?.name,
      eq.kind?.name,
    ]);
    const department = joinParts([eq.department?.name, eq.group?.name]);

    const p = eq.placement;
    const loc = buildLocationSegments(
      p
        ? [
            p.room?.name,
            p.station?.name,
            p.bench?.name,
            p.rack_unit != null ? `U${p.rack_unit}` : null,
            p.location_note,
          ]
        : [],
      base.location,
    );

    const status = eq.lifecycle_state?.label || eq.lifecycle_state?.value || base.status;
    const condition = eq.condition?.label || eq.condition?.value || base.condition;
    const headerStatus = resolveHeaderStatus(status, condition);
    const alerts: ResourceAlertSignal[] = [];

    // If both lifecycle and condition are abnormal (e.g. Retired + Damaged), keep condition visible as alert
    const statusNorm = (eq.lifecycle_state?.value || status).toLowerCase();
    const conditionNorm = (eq.condition?.value || condition).toLowerCase();
    if (
      !HEALTHY_LIFECYCLE_VALUES.has(statusNorm)
      && conditionNorm
      && !HEALTHY_CONDITION_VALUES.has(conditionNorm)
      && !headerStatus?.isConditionOverride
    ) {
      alerts.push({
        id: 'condition',
        tone: 'warning',
        icon: 'wrench',
        label: `Condition: ${formatAssetStateLabel(condition)}`,
      });
    }

    let calibrationBadge: AuditedResourceDetails['calibrationBadge'] = null;
    if (eq.is_calibration_required) {
      const dueStr = formatDateShort(eq.next_calibration_due_at);
      if (eq.is_calibration_overdue) {
        const detailText = dueStr ? `Calibration overdue (due ${dueStr})` : 'Calibration overdue';
        calibrationBadge = {
          label: 'Cal overdue',
          tone: 'danger',
          detail: detailText,
        };
        alerts.push({
          id: 'calibration-overdue',
          tone: 'danger',
          icon: 'calendar',
          label: detailText,
          detail: detailText,
        });
      } else if (dueStr && eq.next_calibration_due_at) {
        const daysLeft = Math.ceil((dayjs(eq.next_calibration_due_at).valueOf() - nowMs) / 86400000);
        if (daysLeft <= 30) {
          const soonLabel = daysLeft <= 0
            ? `Calibration due today (${dueStr})`
            : `Calibration due in ${daysLeft}d (${dueStr})`;
          calibrationBadge = {
            label: `Cal due ${dueStr}`,
            tone: 'warning',
            detail: soonLabel,
          };
          alerts.push({
            id: 'calibration-soon',
            tone: 'warning',
            icon: 'calendar',
            label: soonLabel,
          });
        } else {
          calibrationBadge = {
            label: `Cal due ${dueStr}`,
            tone: 'info',
            detail: `Next calibration due ${dueStr}`,
          };
        }
      }
    }

    let activeLoan: ActiveLoanInfo | null = null;
    if (eq.loan && !eq.loan.returned_at) {
      const borrowerName =
        eq.loan.borrower?.display_name
        || eq.loan.borrower?.username
        || eq.loan.borrower_name
        || 'Borrower';
      const dueLabel = formatDateShort(eq.loan.due_at);
      const isOverdue = Boolean(eq.loan.is_overdue);
      activeLoan = {
        borrowerName,
        borrowerUser: eq.loan.borrower ?? null,
        dueLabel,
        isOverdue,
      };
      alerts.push({
        id: 'active-loan',
        tone: isOverdue ? 'danger' : 'reserved',
        icon: 'loan',
        label: isOverdue
          ? `Loan overdue · ${borrowerName}${dueLabel ? ` (due ${dueLabel})` : ''}`
          : `On loan · ${borrowerName}${dueLabel ? ` (due ${dueLabel})` : ''}`,
      });
    }

    const candidates: CandidateSpec[] = [];
    const serial = eq.serial_number || base.serialNumber;
    if (serial) {
      candidates.push({
        key: 'serial',
        label: 'Serial',
        value: serial,
        mono: true,
        copyable: true,
        priority: 100,
      });
    }

    // Computing-specific priority facts
    if (eq.computing?.ip_address) {
      candidates.push({
        key: 'ip',
        label: 'IP Address',
        value: eq.computing.ip_address,
        mono: true,
        copyable: true,
        priority: 92,
      });
    }
    if (eq.computing?.os_name) {
      candidates.push({
        key: 'os',
        label: 'OS',
        value: eq.computing.os_name,
        priority: 86,
      });
    }
    if (eq.computing?.hostname) {
      candidates.push({
        key: 'hostname',
        label: 'Hostname',
        value: eq.computing.hostname,
        mono: true,
        copyable: true,
        priority: eq.computing.ip_address ? 55 : 90,
      });
    }

    // Display-specific facts
    const displaySpec = joinParts([eq.size?.name, eq.resolution?.name]);
    if (displaySpec) {
      candidates.push({
        key: 'display',
        label: 'Display',
        value: displaySpec,
        priority: 88,
      });
    }

    // Instrument / Power domain facts
    if (eq.channels != null) {
      candidates.push({
        key: 'channels',
        label: 'Channels',
        value: `${eq.channels} ch`,
        priority: 84,
      });
    }
    if (eq.power_rating != null) {
      candidates.push({
        key: 'power-rating',
        label: 'Output',
        value: formatWatts(eq.power_rating),
        priority: 82,
      });
    }
    if (eq.is_calibration_required && !eq.is_calibration_overdue) {
      const dueStr = formatDateShort(eq.next_calibration_due_at);
      if (dueStr) {
        candidates.push({
          key: 'calibration-due',
          label: 'Next Cal',
          value: dueStr,
          tone: calibrationBadge?.tone === 'warning' ? 'warning' : 'info',
          priority: 80,
        });
      }
    }
    if (eq.firmware_version) {
      candidates.push({
        key: 'firmware',
        label: 'Firmware',
        value: eq.firmware_version,
        mono: true,
        priority: eq.computing ? 48 : 76,
      });
    }
    if (eq.power_draw_w != null) {
      candidates.push({
        key: 'power',
        label: 'Power',
        value: formatWatts(eq.power_draw_w),
        priority: eq.computing ? 42 : 70,
      });
    }
    if (eq.protocol?.name) {
      candidates.push({
        key: 'protocol',
        label: 'Protocol',
        value: eq.protocol.name,
        priority: 65,
      });
    }
    if (eq.log_label) {
      candidates.push({
        key: 'legacy-label',
        label: 'Legacy Label',
        value: eq.log_label,
        mono: true,
        priority: 60,
      });
    }
    if (eq.mac_address) {
      candidates.push({
        key: 'mac',
        label: 'MAC',
        value: eq.mac_address,
        mono: true,
        copyable: true,
        priority: 45,
      });
    }
    const lastCal = formatDateShort(eq.last_calibrated_at);
    if (lastCal) {
      candidates.push({
        key: 'last-calibrated',
        label: 'Last Calibrated',
        value: lastCal,
        priority: 40,
      });
    }
    const warranty = formatDateShort(eq.warranty_end_date);
    if (warranty) {
      candidates.push({
        key: 'warranty',
        label: 'Warranty Until',
        value: warranty,
        priority: 35,
      });
    }
    if (eq.interfaces?.length) {
      candidates.push({
        key: 'interfaces',
        label: 'Interfaces',
        value: eq.interfaces.map((i) => i.name).filter(Boolean).join(', '),
        priority: 30,
      });
    }

    // For computing items with 3 high-signal specs (Serial, IP, OS), keep strip at 3 columns
    // unless a 4th high-priority spec (>=70) exists so the layout feels crisp and uncrowded.
    const highPriorityCount = candidates.filter((c) => c.priority >= 70).length;
    const maxHighlights = highPriorityCount >= 4 ? 4 : Math.max(3, highPriorityCount);
    const { highlights, extraSpecs } = partitionSmartSpecs(candidates, Math.min(4, maxHighlights));

    return {
      ...base,
      imageUrl: resolveImageUrl(eq.image_url),
      subtitle,
      location: loc.location,
      locationSegments: loc.segments,
      serialNumber: serial,
      status,
      condition,
      headerStatus,
      owner: eq.owner ?? null,
      department,
      highlights,
      alerts,
      primaryMetric: modelLine ? { label: 'Model', value: modelLine } : null,
      secondaryMetric: eq.computing?.ip_address
        ? { label: 'IP Address', value: eq.computing.ip_address, mono: true }
        : categoryLine
          ? { label: 'Category', value: categoryLine }
          : null,
      calibrationBadge,
      activeLoan,
      extraSpecs,
      notes: (eq.details || '').trim(),
    };
  }

  if (detail.type === 'bench') {
    const b = detail.data;
    const subtitle = buildSmartSubtitle(b.name || displayName, [b.type?.name, b.bench_group?.name]);
    const loc = buildLocationSegments(
      b.setup_location_path
        ? splitLocationSegments(b.setup_location_path)
        : [b.room?.name, b.setup_location?.name, b.station_slot?.name],
      base.location,
    );
    const status = b.lifecycle_status?.label || b.lifecycle_status?.value || base.status;
    const condition = b.condition?.label || b.condition?.value || base.condition;
    const headerStatus = resolveHeaderStatus(status, condition);

    const candidates: CandidateSpec[] = [];
    if (typeof b.equipment_count === 'number') {
      candidates.push({
        key: 'equipment-count',
        label: 'Equipment',
        value: `${b.equipment_count} assigned`,
        priority: 100,
      });
    }
    if (b.station_slot?.name) {
      candidates.push({
        key: 'slot',
        label: 'Slot',
        value: b.station_slot.name,
        mono: true,
        priority: 90,
      });
    }
    if (b.criticality) {
      candidates.push({
        key: 'criticality',
        label: 'Criticality',
        value: b.criticality,
        priority: 82,
      });
    }
    if (b.requested_power_w != null) {
      candidates.push({
        key: 'power',
        label: 'Power',
        value: formatWatts(b.requested_power_w),
        priority: 76,
      });
    }
    if (b.surface_width_mm && b.surface_depth_mm) {
      candidates.push({
        key: 'surface',
        label: 'Surface',
        value: `${b.surface_width_mm} × ${b.surface_depth_mm} mm`,
        priority: 50,
      });
    }
    if (b.shelf_count > 0) {
      candidates.push({
        key: 'shelves',
        label: 'Shelves',
        value: `${b.shelf_count}`,
        priority: 40,
      });
    }

    const { highlights, extraSpecs } = partitionSmartSpecs(candidates, 4);

    return {
      ...base,
      imageUrl: resolveImageUrl(b.image_url),
      subtitle,
      location: loc.location,
      locationSegments: loc.segments,
      status,
      condition,
      headerStatus,
      owner: b.owner ?? null,
      department: joinParts([b.department?.name, b.group?.name]),
      highlights,
      alerts: [],
      primaryMetric:
        typeof b.equipment_count === 'number'
          ? {
              label: 'Equipment',
              value: `${b.equipment_count} assigned`,
            }
          : null,
      secondaryMetric: b.bench_group?.name
        ? { label: 'Group', value: b.bench_group.name }
        : null,
      extraSpecs,
      notes: joinParts([b.description, b.remark]),
    };
  }

  if (detail.type === 'station') {
    const st = detail.data;
    const subtitle = buildSmartSubtitle(st.name || displayName, [
      st.type?.name,
      st.label ? `Label ${st.label}` : null,
    ]);
    const loc = buildLocationSegments(
      st.location_path ? splitLocationSegments(st.location_path) : [st.room?.name, st.slot?.name],
      base.location,
    );
    const status = st.lifecycle_status?.label || st.lifecycle_status?.value || base.status;
    const condition = st.condition?.label || st.condition?.value || base.condition;
    const headerStatus = resolveHeaderStatus(status, condition);

    const benchPercent = st.bench_capacity != null
      ? clampPercent(st.active_bench_count, st.bench_capacity)
      : undefined;
    const powerPercent = st.power_capacity_w != null
      ? clampPercent(st.allocated_power_w, st.power_capacity_w)
      : undefined;

    const candidates: CandidateSpec[] = [
      {
        key: 'benches',
        label: 'Benches',
        value:
          st.bench_capacity != null
            ? `${st.active_bench_count} / ${st.bench_capacity}`
            : `${st.active_bench_count} active`,
        meterPercent: benchPercent,
        priority: 100,
      },
      {
        key: 'slots',
        label: 'Free Slots',
        value: `${st.available_slot_count} / ${st.slot_count}`,
        priority: 92,
      },
    ];
    if (st.power_capacity_w != null) {
      candidates.push({
        key: 'power',
        label: 'Power',
        value: `${Math.round(st.allocated_power_w).toLocaleString()} / ${formatWatts(st.power_capacity_w)}`,
        meterPercent: powerPercent,
        priority: 85,
      });
    }
    if (st.rack_units != null) {
      candidates.push({
        key: 'rack',
        label: 'Rack Height',
        value: `${st.rack_units}U`,
        mono: true,
        priority: 80,
      });
    }
    if (st.access_policy?.label) {
      candidates.push({
        key: 'access',
        label: 'Access',
        value: st.access_policy.label,
        priority: 50,
      });
    }
    if (st.safety_classification) {
      candidates.push({
        key: 'safety',
        label: 'Safety',
        value: st.safety_classification,
        priority: 45,
      });
    }

    const { highlights, extraSpecs } = partitionSmartSpecs(candidates, 4);

    return {
      ...base,
      imageUrl: resolveImageUrl(st.image_url),
      subtitle,
      location: loc.location,
      locationSegments: loc.segments,
      status,
      condition,
      headerStatus,
      owner: st.owner ?? null,
      department: joinParts([st.department?.name, st.group?.name]),
      highlights,
      alerts: [],
      primaryMetric: {
        label: 'Benches',
        value:
          st.bench_capacity != null
            ? `${st.active_bench_count} / ${st.bench_capacity}`
            : `${st.active_bench_count} active`,
      },
      secondaryMetric: {
        label: 'Slots',
        value: `${st.available_slot_count} free of ${st.slot_count}`,
      },
      extraSpecs,
      notes: (st.remark || '').trim(),
    };
  }

  if (detail.type === 'room') {
    const rm = detail.data;
    const rawGeo = [rm.building?.name, rm.floor ? `Floor ${rm.floor}` : null, rm.city?.name];
    const loc = buildLocationSegments(
      rm.location_path ? splitLocationSegments(rm.location_path) : rawGeo,
      base.location,
    );
    const subtitle = buildSmartSubtitle(rm.name || displayName, [
      rm.access_policy?.label,
      rm.city?.name,
    ]);
    const status = rm.lifecycle_status?.label || rm.lifecycle_status?.value || base.status;
    const condition = rm.condition?.label || rm.condition?.value || base.condition;
    const headerStatus = resolveHeaderStatus(status, condition);

    const candidates: CandidateSpec[] = [];
    if (rm.area_m2) {
      candidates.push({ key: 'area', label: 'Area', value: `${rm.area_m2} m²`, priority: 100 });
    }
    if (rm.max_occupancy != null) {
      candidates.push({ key: 'occupancy', label: 'Max Occupancy', value: `${rm.max_occupancy}`, priority: 92 });
    }
    if (rm.slot_capacity != null) {
      candidates.push({ key: 'slots', label: 'Slot Capacity', value: `${rm.slot_capacity}`, priority: 86 });
    }
    if (rm.power_capacity_w != null) {
      candidates.push({ key: 'power', label: 'Power Capacity', value: formatWatts(rm.power_capacity_w), priority: 78 });
    }
    if (rm.access_policy?.label) {
      candidates.push({ key: 'access', label: 'Access', value: rm.access_policy.label, priority: 60 });
    }
    if (rm.cooling_capacity_w != null) {
      candidates.push({ key: 'cooling', label: 'Cooling', value: formatWatts(rm.cooling_capacity_w), priority: 40 });
    }

    const { highlights, extraSpecs } = partitionSmartSpecs(candidates, 4);

    return {
      ...base,
      imageUrl: resolveImageUrl(rm.image_url),
      subtitle,
      location: loc.location,
      locationSegments: loc.segments,
      status,
      condition,
      headerStatus,
      owner: rm.owner ?? null,
      department: joinParts([rm.department?.name, rm.group?.name]),
      highlights,
      alerts: [],
      primaryMetric: rm.area_m2 ? { label: 'Area', value: `${rm.area_m2} m²` } : null,
      secondaryMetric:
        rm.slot_capacity != null
          ? { label: 'Slot Capacity', value: `${rm.slot_capacity}` }
          : null,
      extraSpecs,
      notes: (rm.remark || '').trim(),
    };
  }

  // License
  const lic = detail.data;
  const licName = lic.name || displayName;
  const subtitle = buildSmartSubtitle(licName, [
    lic.vendor?.name,
    lic.product?.name,
    lic.type?.name,
    lic.category?.name,
  ]);
  const status = lic.status?.label || lic.status?.value || base.status;
  const headerStatus = resolveHeaderStatus(status, '');
  const expiryBadge = getLicenseExpiryMeta(lic.expires_at ?? target.expiresAt, nowMs);
  const seatPercent = clampPercent(lic.seats_in_use, lic.seats);

  const alerts: ResourceAlertSignal[] = [];
  if (expiryBadge && (expiryBadge.tone === 'danger' || expiryBadge.tone === 'warning')) {
    alerts.push({
      id: 'license-expiry',
      tone: expiryBadge.tone,
      icon: 'calendar',
      label: expiryBadge.detail,
      detail: expiryBadge.detail,
    });
  }
  if (lic.seats > 0 && seatPercent != null && seatPercent >= 90) {
    alerts.push({
      id: 'seat-pressure',
      tone: seatPercent >= 100 ? 'danger' : 'warning',
      icon: 'users',
      label: seatPercent >= 100
        ? `All seats in use (${lic.seats_in_use}/${lic.seats})`
        : `High seat usage (${lic.seats_in_use}/${lic.seats})`,
    });
  }

  const serial = lic.serial_number || base.serialNumber;
  const expiryDateStr = formatDateShort(lic.expires_at ?? target.expiresAt);
  const candidates: CandidateSpec[] = [
    {
      key: 'seats',
      label: 'Seats',
      value: `${lic.seats_in_use} / ${lic.seats} in use`,
      meterPercent: seatPercent,
      tone: seatPercent != null && seatPercent >= 100 ? 'danger' : seatPercent != null && seatPercent >= 90 ? 'warning' : 'default',
      priority: 100,
    },
  ];
  if (expiryDateStr) {
    candidates.push({
      key: 'expires',
      label: 'Expires',
      value: expiryDateStr,
      tone: expiryBadge?.tone === 'danger' ? 'danger' : expiryBadge?.tone === 'warning' ? 'warning' : 'default',
      detail: expiryBadge?.detail,
      priority: 94,
    });
  }
  if (lic.max_version) {
    candidates.push({
      key: 'version',
      label: 'Max Version',
      value: lic.max_version,
      mono: true,
      priority: 86,
    });
  }
  if (serial) {
    candidates.push({
      key: 'serial',
      label: 'License ID',
      value: serial,
      mono: true,
      copyable: true,
      priority: 80,
    });
  }
  if (lic.assigned_equipment?.length) {
    candidates.push({
      key: 'assigned-equipment',
      label: 'Assigned Assets',
      value: `${lic.assigned_equipment.length} asset${lic.assigned_equipment.length === 1 ? '' : 's'}`,
      priority: 55,
    });
  }
  if (lic.restriction?.name) {
    candidates.push({
      key: 'restriction',
      label: 'Restriction',
      value: lic.restriction.name,
      priority: 45,
    });
  }
  if (lic.category?.name && !isTokenInText(lic.category.name, subtitle)) {
    candidates.push({
      key: 'category',
      label: 'Category',
      value: lic.category.name,
      priority: 40,
    });
  }

  const { highlights, extraSpecs } = partitionSmartSpecs(candidates, 4);

  return {
    ...base,
    imageUrl: resolveImageUrl(lic.image_url),
    subtitle,
    serialNumber: serial,
    status,
    headerStatus,
    owner: lic.owner ?? null,
    department: joinParts([lic.department?.name, lic.group?.name]),
    highlights,
    alerts,
    primaryMetric: {
      label: 'Seats',
      value: `${lic.seats_in_use} / ${lic.seats} in use`,
    },
    secondaryMetric: lic.vendor?.name ? { label: 'Vendor', value: lic.vendor.name } : null,
    expiryBadge,
    extraSpecs,
    notes: (lic.remark || '').trim(),
  };
}
