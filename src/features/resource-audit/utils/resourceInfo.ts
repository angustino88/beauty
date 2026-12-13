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
import { getLicenseExpiryMeta, type ExpiryBadgeMeta } from './auditPresentation.ts';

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

export interface ActiveLoanInfo {
  borrowerName: string;
  borrowerUser: UserReferenceRead | null;
  dueLabel: string | null;
  isOverdue: boolean;
}

export interface AuditedResourceDetails {
  imageUrl: string | null;
  subtitle: string;
  location: string;
  serialNumber: string;
  status: string;
  condition: string;
  owner: UserReferenceRead | null;
  department: string;
  primaryMetric: { label: string; value: string; mono?: boolean } | null;
  secondaryMetric: { label: string; value: string; mono?: boolean } | null;
  calibrationBadge: { label: string; tone: StatusTone; detail: string } | null;
  expiryBadge: ExpiryBadgeMeta | null;
  activeLoan: ActiveLoanInfo | null;
  extraSpecs: ResourceSpecItem[];
  notes: string;
}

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

function resolveEquipmentLocation(eq: EquipmentDetailRead, fallback: string): string {
  const p = eq.placement;
  if (!p) return fallback;
  const parts = [p.room?.name, p.station?.name, p.bench?.name];
  if (p.rack_unit != null) {
    parts.push(`U${p.rack_unit}`);
  }
  if (p.location_note?.trim()) {
    parts.push(p.location_note.trim());
  }
  const built = joinParts(parts);
  return built || fallback;
}

/**
 * Normalizes the offline catalog target + optional live detail payload into a
 * concise, structured view-model for the scanner inspection card.
 */
export function buildAuditedResourceDetails(
  target: ResolvedAuditTarget,
  detail: RawResourceDetail | null,
): AuditedResourceDetails {
  const base: AuditedResourceDetails = {
    imageUrl: null,
    subtitle: '',
    location: target.location || '',
    serialNumber: target.serialNumber || '',
    status: target.status || '',
    condition: target.condition || '',
    owner: null,
    department: '',
    primaryMetric: null,
    secondaryMetric: null,
    calibrationBadge: null,
    expiryBadge: getLicenseExpiryMeta(target.expiresAt),
    activeLoan: null,
    extraSpecs: [],
    notes: '',
  };

  if (!detail) return base;

  if (detail.type === 'equipment') {
    const eq = detail.data;
    const modelLine = joinParts([eq.manufacturer?.name, eq.product_model?.name]);
    const categoryLine = joinParts([eq.category?.name, eq.kind?.name]);
    const subtitle = joinParts([modelLine, categoryLine]);
    const department = joinParts([eq.department?.name, eq.group?.name]);
    const location = resolveEquipmentLocation(eq, base.location);

    let calibrationBadge: AuditedResourceDetails['calibrationBadge'] = null;
    if (eq.is_calibration_required) {
      const dueStr = formatDateShort(eq.next_calibration_due_at);
      if (eq.is_calibration_overdue) {
        calibrationBadge = {
          label: 'Cal overdue',
          tone: 'danger',
          detail: dueStr ? `Calibration overdue (due ${dueStr})` : 'Calibration overdue',
        };
      } else if (dueStr) {
        calibrationBadge = {
          label: `Cal due ${dueStr}`,
          tone: 'info',
          detail: `Next calibration due ${dueStr}`,
        };
      }
    }

    let activeLoan: ActiveLoanInfo | null = null;
    if (eq.loan && !eq.loan.returned_at) {
      activeLoan = {
        borrowerName:
          eq.loan.borrower?.display_name
          || eq.loan.borrower?.username
          || eq.loan.borrower_name
          || 'Borrower',
        borrowerUser: eq.loan.borrower ?? null,
        dueLabel: formatDateShort(eq.loan.due_at),
        isOverdue: Boolean(eq.loan.is_overdue),
      };
    }

    const extraSpecs: ResourceSpecItem[] = [];
    if (eq.computing?.hostname) {
      extraSpecs.push({ label: 'Hostname', value: eq.computing.hostname, mono: true });
    }
    if (eq.computing?.ip_address) {
      extraSpecs.push({ label: 'IP Address', value: eq.computing.ip_address, mono: true });
    }
    if (eq.mac_address) {
      extraSpecs.push({ label: 'MAC', value: eq.mac_address, mono: true });
    }
    if (eq.firmware_version) {
      extraSpecs.push({ label: 'Firmware', value: eq.firmware_version, mono: true });
    }
    if (eq.log_label) {
      extraSpecs.push({ label: 'Legacy Label', value: eq.log_label, mono: true });
    }
    const warranty = formatDateShort(eq.warranty_end_date);
    if (warranty) {
      extraSpecs.push({ label: 'Warranty Until', value: warranty });
    }
    if (eq.power_draw_w != null) {
      extraSpecs.push({ label: 'Power Draw', value: `${eq.power_draw_w} W` });
    }
    if (eq.computing?.os_name) {
      extraSpecs.push({ label: 'OS', value: eq.computing.os_name });
    }

    return {
      ...base,
      imageUrl: resolveImageUrl(eq.image_url),
      subtitle,
      location,
      serialNumber: eq.serial_number || base.serialNumber,
      status: eq.lifecycle_state?.label || eq.lifecycle_state?.value || base.status,
      condition: eq.condition?.label || eq.condition?.value || base.condition,
      owner: eq.owner ?? null,
      department,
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
    const subtitle = joinParts([b.type?.name, b.bench_group?.name]);
    const location =
      b.setup_location_path
      || joinParts([b.room?.name, b.setup_location?.name, b.station_slot?.name])
      || base.location;
    const extraSpecs: ResourceSpecItem[] = [];
    if (b.station_slot?.name) {
      extraSpecs.push({ label: 'Slot', value: b.station_slot.name, mono: true });
    }
    if (b.criticality) {
      extraSpecs.push({ label: 'Criticality', value: b.criticality });
    }
    if (b.requested_power_w != null) {
      extraSpecs.push({ label: 'Power', value: `${b.requested_power_w} W` });
    }
    if (b.surface_width_mm && b.surface_depth_mm) {
      extraSpecs.push({
        label: 'Surface',
        value: `${b.surface_width_mm} × ${b.surface_depth_mm} mm`,
      });
    }

    return {
      ...base,
      imageUrl: resolveImageUrl(b.image_url),
      subtitle,
      location,
      status: b.lifecycle_status?.label || b.lifecycle_status?.value || base.status,
      condition: b.condition?.label || b.condition?.value || base.condition,
      owner: b.owner ?? null,
      department: joinParts([b.department?.name, b.group?.name]),
      primaryMetric: {
        label: 'Equipment',
        value: `${b.equipment_count} assigned`,
      },
      secondaryMetric: b.bench_group?.name
        ? { label: 'Group', value: b.bench_group.name }
        : null,
      extraSpecs,
      notes: joinParts([b.description, b.remark]),
    };
  }

  if (detail.type === 'station') {
    const st = detail.data;
    const subtitle = joinParts([st.type?.name, st.label ? `Label ${st.label}` : null]);
    const location =
      st.location_path
      || joinParts([st.room?.name, st.slot?.name])
      || base.location;
    const extraSpecs: ResourceSpecItem[] = [];
    if (st.access_policy?.label) {
      extraSpecs.push({ label: 'Access', value: st.access_policy.label });
    }
    if (st.power_capacity_w != null) {
      extraSpecs.push({
        label: 'Power',
        value: `${st.allocated_power_w} / ${st.power_capacity_w} W`,
      });
    }
    if (st.rack_units != null) {
      extraSpecs.push({ label: 'Rack Height', value: `${st.rack_units}U` });
    }
    if (st.safety_classification) {
      extraSpecs.push({ label: 'Safety', value: st.safety_classification });
    }

    return {
      ...base,
      imageUrl: resolveImageUrl(st.image_url),
      subtitle,
      location,
      status: st.lifecycle_status?.label || st.lifecycle_status?.value || base.status,
      condition: st.condition?.label || st.condition?.value || base.condition,
      owner: st.owner ?? null,
      department: joinParts([st.department?.name, st.group?.name]),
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
    const subtitle = joinParts([rm.building?.name, rm.floor ? `Floor ${rm.floor}` : null, rm.city?.name]);
    const location = rm.location_path || subtitle || base.location;
    const extraSpecs: ResourceSpecItem[] = [];
    if (rm.access_policy?.label) {
      extraSpecs.push({ label: 'Access', value: rm.access_policy.label });
    }
    if (rm.max_occupancy != null) {
      extraSpecs.push({ label: 'Max Occupancy', value: `${rm.max_occupancy}` });
    }
    if (rm.power_capacity_w != null) {
      extraSpecs.push({ label: 'Power Capacity', value: `${rm.power_capacity_w} W` });
    }

    return {
      ...base,
      imageUrl: resolveImageUrl(rm.image_url),
      subtitle,
      location,
      status: rm.lifecycle_status?.label || rm.lifecycle_status?.value || base.status,
      condition: rm.condition?.label || rm.condition?.value || base.condition,
      owner: rm.owner ?? null,
      department: joinParts([rm.department?.name, rm.group?.name]),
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
  const subtitle = joinParts([lic.vendor?.name, lic.product?.name, lic.type?.name]);
  const extraSpecs: ResourceSpecItem[] = [];
  if (lic.category?.name) {
    extraSpecs.push({ label: 'Category', value: lic.category.name });
  }
  if (lic.max_version) {
    extraSpecs.push({ label: 'Max Version', value: lic.max_version, mono: true });
  }
  if (lic.restriction?.name) {
    extraSpecs.push({ label: 'Restriction', value: lic.restriction.name });
  }
  if (lic.assigned_equipment?.length) {
    extraSpecs.push({
      label: 'Assigned Equipment',
      value: `${lic.assigned_equipment.length} asset${lic.assigned_equipment.length === 1 ? '' : 's'}`,
    });
  }

  return {
    ...base,
    imageUrl: resolveImageUrl(lic.image_url),
    subtitle,
    serialNumber: lic.serial_number || base.serialNumber,
    status: lic.status?.label || lic.status?.value || base.status,
    owner: lic.owner ?? null,
    department: joinParts([lic.department?.name, lic.group?.name]),
    primaryMetric: {
      label: 'Seats',
      value: `${lic.seats_in_use} / ${lic.seats} in use`,
    },
    secondaryMetric: lic.vendor?.name ? { label: 'Vendor', value: lic.vendor.name } : null,
    expiryBadge: getLicenseExpiryMeta(lic.expires_at ?? target.expiresAt),
    extraSpecs,
    notes: (lic.remark || '').trim(),
  };
}
