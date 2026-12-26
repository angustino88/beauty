import { useAppSelector } from '@/app/store';
import { LastAuditCell } from '../../columns/sharedColumns';
import { Collapse, ConfigProvider, Descriptions, Image, Spin, Tabs, Tag } from '@/components/ui/controls';
import { InlineAlert } from '@/shared/notifications';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Button as UiButton } from '@/components/ui/button';
import { LifeBuoy, Pencil, Settings2 } from 'lucide-react';
import { AppstoreOutlined, InfoCircleOutlined } from '@/shared/icons';
import dayjs from 'dayjs';
import { Suspense, lazy, useCallback, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useGetBenchMappingQuery,
  useGetEquipmentMappingQuery,
  useGetRoomMappingQuery,
  useGetStationMappingQuery,
} from '@/features/spaces/mapping/api';
import { MappingVisualization } from '@/features/spaces/mapping/components/MappingVisualization';
import type { ResourceMappingRow } from '@/features/spaces/mapping/types';
import { SpaceDetailSummary } from '@/features/spaces/shared/components/SpaceDetailSummary';
import { EquipmentCompactSummary } from './EquipmentCompactSummary';
import { EquipmentHardwareIds } from '@/features/lab-equipment/devices/EquipmentHardwareIds';
import { LicenseObservedPanel } from '@/features/lab-equipment/license-checks';
import { BenchConnectionsTab } from '@/features/spaces/connections/BenchConnectionsTab';
import { UnitConnections } from '@/features/spaces/connections/UnitConnections';
import { DowntimeTab } from '@/features/spaces/shared/components/DowntimeTab';
import { PlaceFiveSTab } from '@/features/five-s-audit/components/PlaceFiveSTab';
import { ResourceTickets } from '@/features/service-desk/components/ResourceTickets';
import { ServiceHistory } from '@/features/maintenance/components/ServiceHistory';
import { CalibrationSummary } from '@/features/maintenance/components/CalibrationSummary';
import { calibrationStatusOf } from '@/features/maintenance/serviceRecords';
import { ChangeLifecycleModal } from '@/features/spaces/shared/components/ChangeLifecycleModal';
import type {
  LifecycleStatus,
  AccessPolicy,
} from '@/features/spaces/shared/resourceStatus';
import LicenseStatus from '../status/LicenseStatus';
import styles from '../layout/EquipmentTable.module.css';
import { buildEquipmentInfo } from '../../utils/parity';
import { equipmentStatusValue } from '../../utils/equipmentStatus';
import EquipmentStatus from '../status/EquipmentStatus';
import { useGetEquipmentDetailQuery } from '../../../api/equipmentApi';
import presentation from './EquipmentDetailsModal.module.css';
import { toUserRef } from '@/shared/utils/userRef';
import { resourcePageIcon } from '@/components/layout/pageIcons';
import { TargetTelemetryPanel } from '@/features/telemetry/components/TargetTelemetryPanel';
import { usePermission } from '@/features/auth/hooks/useCan';
import SystemInfoPanel from '../telemetry/SystemInfoPanel';
import { formatStorageGb, normalizeDiskUsageEntry } from '../../utils/telemetryFormatting';

const CreateServiceDeskTicketModal = lazy(() => import('@/features/service-desk/components/CreateServiceDeskTicketModal')
  .then((module) => ({ default: module.CreateServiceDeskTicketModal })));

type EquipmentRecord = Record<string, unknown> & { id: number | string };

interface EquipmentDetailsModalProps {
  open: boolean;
  equipmentType: string;
  record: EquipmentRecord | null;
  detailValueLabels?: Record<string, Record<string, string>>;
  onClose: () => void;
  onEdit?: () => void;
}

const NAME_FIELDS = ['name'];

type SummaryGroup = { title: string; fields: string[] };

const ASSET = ['kind', 'type', 'manufacturer', 'product_model', 'serial_number'];
const COSTS = ['acquisition_price', 'replacement_date', 'warranty_end_date'];
const LICENSES: SummaryGroup = { title: 'License assignment', fields: ['license_skus', 'license_names'] };
const EQUIPMENT_RECORD: SummaryGroup = { title: 'Record details', fields: ['log_label', 'department', 'owner', 'details'] };

/** Summary rows per detail type, using the fields each detail endpoint returns. */
const SUMMARY_GROUPS_BY_TYPE: Record<string, SummaryGroup[]> = {
  computing: [
    { title: 'Computer configuration', fields: [...ASSET, 'mac_address', 'ip_address', 'os_name', ...COSTS] },
    { title: 'Connected software and monitoring', fields: ['license_skus', 'license_names', 'disk_usage', 'system_info'] },
    EQUIPMENT_RECORD,
  ],
  display: [
    { title: 'Display specifications', fields: [...ASSET, 'size', 'resolution', 'interfaces', ...COSTS] },
    LICENSES,
    EQUIPMENT_RECORD,
  ],
  accessory: [
    { title: 'Accessory specifications', fields: [...ASSET, 'interfaces', ...COSTS] },
    LICENSES,
    EQUIPMENT_RECORD,
  ],
  networking: [
    { title: 'Network interface configuration', fields: [...ASSET, 'protocol', 'interfaces', 'mac_address', 'firmware_version', ...COSTS] },
    LICENSES,
    EQUIPMENT_RECORD,
  ],
  power: [
    { title: 'Power supply specifications', fields: [...ASSET, 'power_rating', 'channels', 'power_draw_w', ...COSTS] },
    LICENSES,
    EQUIPMENT_RECORD,
  ],
  debugging: [
    { title: 'Debug hardware specifications', fields: [...ASSET, 'interfaces', 'firmware_version', ...COSTS] },
    LICENSES,
    EQUIPMENT_RECORD,
  ],
  sample: [
    { title: 'Sample characteristics', fields: [...ASSET, 'customer', 'characteristics', 'material', 'acquisition_price'] },
    LICENSES,
    EQUIPMENT_RECORD,
  ],
  license: [
    { title: 'License entitlement', fields: ['product', 'vendor', 'type', 'category', 'restriction', 'seats', 'seats_in_use', 'max_version', 'expires_at', 'acquisition_price'] },
    { title: 'License assignment', fields: ['serial_number', 'assigned_equipment'] },
    { title: 'Record details', fields: ['department', 'group', 'owner', 'remark'] },
  ],
  room: [
    { title: 'Room location', fields: ['location_path', 'country', 'city', 'building', 'floor', 'map_url'] },
    { title: 'Capacity and layout', fields: ['layout_rows', 'layout_columns', 'slot_capacity', 'area_m2', 'length_m', 'width_m', 'usable_height_m', 'max_occupancy'] },
    { title: 'Power and connections', fields: ['power_capacity_w', 'cooling_capacity_w', 'network_port_capacity', 'utilities'] },
    { title: 'Record details', fields: ['label', 'department', 'owner', 'remark'] },
  ],
  station: [
    { title: 'Room and placement', fields: ['room', 'slot', 'location_path'] },
    { title: 'Bench occupancy', fields: ['active_bench_count', 'bench_capacity'] },
    { title: 'Power and connections', fields: ['power_capacity_w', 'allocated_power_w', 'available_power_w', 'power_reserved_w', 'network_port_capacity'] },
    { title: 'Dimensions and load', fields: ['height_mm', 'width_mm', 'depth_mm', 'max_load_kg'] },
    { title: 'Record details', fields: ['label', 'department', 'owner', 'remark'] },
  ],
  bench: [
    { title: 'Placement', fields: ['room', 'setup_location_path', 'station_slot'] },
    { title: 'Bench configuration', fields: ['bench_group', 'type', 'equipment_count', 'is_favorite', 'criticality'] },
    { title: 'Record details', fields: ['department', 'owner', 'remark'] },
  ],
};

const DEFAULT_SUMMARY_GROUPS: SummaryGroup[] = [
  { title: 'Asset details', fields: [...ASSET, ...COSTS] },
  LICENSES,
  EQUIPMENT_RECORD,
];

const FIELD_LABELS: Record<string, string> = {
  sku: 'SKU',
  log_label: 'LOG label',
  ip_address: 'IP address',
  mac_address: 'MAC address',
  os_name: 'Operating system',
  rdp_file: 'RDP file',
  system_info: 'System information',
  lab_equipment_list: 'Assigned labs',
  current_capacity: 'Capacity used',
  setup_capacity: 'Capacity total',
  location_string: 'Location',
  location_info: 'Location details',
  lab_audit: 'Last audited',
  license_skus: 'License SKUs',
  license_names: 'License names',
  license_product: 'Product',
  license_vendor: 'Vendor',
  license_seats: 'License seats',
  license_ID: 'License ID',
  assigned_equipment: 'Assigned equipment',
  rack_list: 'Stations',
  slot_summary: 'Slot occupancy',
  active_bench_count: 'Active benches',
  bench_capacity: 'Bench capacity',
  available_power_w: 'Power remaining (W)',
  allocated_power_w: 'Allocated power (W)',
  power_capacity_w: 'Power capacity (W)',
  power_reserved_w: 'Reserved power (W)',
  network_port_count: 'Network ports',
  station_slot_name: 'Station slot',
  station_slot_id: 'Station slot ID',
  equipment_count: 'Assigned equipment',
  bench_group: 'Bench group',
  bench_type: 'Bench type',
  max_power: 'Maximum power',
  power_usage: 'Power usage',
  rack_manufacturer: 'Manufacturer',
  rack_model: 'Model',
  powersupply_type: 'Power supply type',
  powersupply_manufacturer: 'Power supply manufacturer',
  powersupply_model: 'Power supply model',
  network_protocol: 'Protocol',
  network_interface_manufacturer: 'Manufacturer',
  network_interface_model: 'Model',
  lab_group: 'Lab group',
  primary_owner: 'Owner',
  computer_class: 'Computer class',
  computer_manufacturer: 'Manufacturer',
  computer_model: 'Model',
  monitor_type: 'Monitor type',
  monitor_manufacturer: 'Manufacturer',
  monitor_model: 'Model',
  accessory_type: 'Accessory type',
  accessory_manufacturer: 'Manufacturer',
  accessory_model: 'Model',
  debug_hardware_type: 'Debug hardware type',
  debug_hardware_manufacturer: 'Manufacturer',
  debug_hardware_model: 'Model',
  sample_type: 'Sample type',
  manufacturer: 'Manufacturer',
  product_line: 'Product line',
  product_model: 'Model',
  communication_channel: 'Communication channel',
  sample_characteristic: 'Sample characteristic',
  replacement_date: 'Replacement date',
  warranty_end_date: 'Warranty until',
  acquisition_price: 'Acquisition price',
  price: 'Price',
  disk_usage: 'Disk usage',
  expiry_date: 'Expiry date',
  maximum_version: 'Maximum version',
  license_type: 'License type',
  license_category: 'Category',
  license_restriction: 'Restriction',
  current_status: 'Current status',
};

const humanize = (key: string) => key
  .replace(/_/g, ' ')
  .replace(/\b\w/g, (letter) => letter.toUpperCase());

const firstText = (record: Record<string, unknown>, keys: string[]) => {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
};

const objectLabel = (value: Record<string, unknown>) => {
  const preferred = [
    'name', 'display_name', 'username', 'label', 'sku',
  ];
  const parts = preferred
    .map((key) => value[key])
    .filter((item): item is string | number => typeof item === 'string' || typeof item === 'number');
  return [...new Set(parts.map(String))].join(' | ');
};

const isPopulated = (value: unknown) => value !== null && value !== undefined && value !== '';
const isInternalIdentifier = (key: string) => /^(id|uid)$|_(ids?|uid)$/i.test(key);

const readSummaryValue = (record: EquipmentRecord, key: string): unknown => {
  if (key === 'acquisition_price') {
    // Money is `{amount, currency}` (FMT-2).
    const price = record.acquisition_price as { amount?: number | string; currency?: string } | null | undefined;
    if (price?.amount == null) return undefined;
    const amount = Number(price.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return [price.currency, amount].filter(Boolean).join(' ');
  }
  if (key === 'replacement_date' && record.replacement_date) {
    const d = dayjs(String(record.replacement_date));
    return d.isValid() ? d.format('YYYY-[Q]Q') : String(record.replacement_date);
  }
  if (key === 'warranty_end_date' && record.warranty_end_date) {
    const d = dayjs(String(record.warranty_end_date));
    return d.isValid() ? d.format('YYYY-MM-DD') : String(record.warranty_end_date);
  }
  if (key === 'license_skus') {
    return Array.isArray(record.licenses)
      ? record.licenses
        .map((license) => typeof license === 'object' && license !== null
          ? (license as Record<string, unknown>).sku
          : undefined)
        .filter(isPopulated)
      : undefined;
  }
  if (key === 'license_names') {
    return Array.isArray(record.licenses)
      ? record.licenses
        .map((license) => typeof license === 'object' && license !== null
          ? (license as Record<string, unknown>).name
          : undefined)
        .filter(isPopulated)
      : undefined;
  }
  return record[key];
};

const renderDiskUsage = (value: unknown) => {
  if (!Array.isArray(value) || value.length === 0) {
    return <span className={styles.emptyValue}>Not specified</span>;
  }

  const drives = value
    .map((entry) => normalizeDiskUsageEntry(entry))
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .map((drive) => {
      if (drive.totalGb <= 0) return drive.name;
      return `${drive.name} - ${formatStorageGb(drive.freeGb)} free of ${formatStorageGb(drive.totalGb)} (${drive.percent}% used)`;
    })
    .filter(Boolean);

  return drives.length > 0 ? drives.join(', ') : <span className={styles.emptyValue}>Not specified</span>;
};

const renderLabeledEntries = (entries: Array<{ label: string; value: unknown }>) => {
  const populatedEntries = entries.filter(({ value }) => isPopulated(value));
  if (populatedEntries.length === 0) return <span className={styles.emptyValue}>Not specified</span>;

  return (
    <div>
      {populatedEntries.map(({ label, value }, index) => (
        <div key={`${label}-${index}`}>
          <strong>{label}:</strong> {String(value)}
        </div>
      ))}
    </div>
  );
};

const renderSystemInformation = (value: unknown) => (
  <SystemInfoPanel value={value} variant="detail" />
);

const renderAssignedLabs = (value: unknown) => {
  if (!Array.isArray(value)) return renderValue(value);

  const entries = value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const lab = item as Record<string, unknown>;
    return [
      { label: 'Bench', value: lab.name },
    ];
  });

  return renderLabeledEntries(entries);
};

const decodeReferenceValues = (value: unknown, labels?: Record<string, string>): unknown => {
  if (!labels) return value;
  if (typeof value === 'number' || typeof value === 'string') {
    return labels[String(value)] ?? value;
  }
  if (!Array.isArray(value)) return value;
  const decoded = value
    .map((item) => {
      if (typeof item === 'number' || typeof item === 'string') return labels[String(item)];
      if (typeof item === 'object' && item !== null) {
        const record = item as Record<string, unknown>;
        const label = objectLabel(record);
        if (label) return label;
        return labels[String(record.id ?? record.value ?? '')];
      }
      return undefined;
    })
    .filter(isPopulated);
  return decoded.length > 0 ? decoded : undefined;
};

const renderValue = (value: unknown) => {
  if (value === null || value === undefined || value === '') {
    return <span className={styles.emptyValue}>Not specified</span>;
  }
  if (typeof value === 'boolean') {
    return <Tag color={value ? 'green' : 'default'}>{value ? 'Yes' : 'No'}</Tag>;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return <span className={styles.emptyValue}>None</span>;
    return <div className={presentation.valueList}>{value.map((item, index) => <div key={index}>{renderValue(item)}</div>)}</div>;
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const entries = Object.entries(record).filter(([key, item]) => !isInternalIdentifier(key) && isPopulated(item));
    if (entries.length === 0) return <span className={styles.emptyValue}>Not specified</span>;
    // Reference objects such as category/kind often contain only an ID and name.
    // The outer field already provides context; avoid "Category → Name → Computing".
    // Some reference objects repeat their name under prefixed keys (product_name, license_type_name),
    // so a record made only of name-like entries also shows its first name.
    const isNameKey = (key: string) => ['name', 'display_name', 'label'].includes(key) || key.endsWith('_name');
    if (entries.every(([key]) => isNameKey(key))) {
      return renderValue(entries[0][1]);
    }
    return <dl className={presentation.nestedValues}>{entries.map(([key, item]) => <div key={key}><dt>{humanize(key)}</dt><dd>{renderValue(item)}</dd></div>)}</dl>;
  }
  return String(value);
};

const renderInformation = (value: string) => {
  const lines = value.split('\n').map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return <span className={styles.emptyValue}>Not specified</span>;

  return (
    <ul className={presentation.informationList}>
      {lines.map((line, index) => <li key={`${line}-${index}`}>{line}</li>)}
    </ul>
  );
};

export default function EquipmentDetailsModal({
  open,
  equipmentType,
  record: selectedRecord,
  detailValueLabels,
  onClose,
  onEdit,
}: EquipmentDetailsModalProps) {
  const [mappingExpanded, setMappingExpanded] = useState(true);
  const [lifecycleModalOpen, setLifecycleModalOpen] = useState(false);
  // shared overlays opened from inside this sheet (modals, drawers, dropdowns, tooltips) must be mounted
  // inside the sheet's DOM (so Radix's focus and pointer trap allows interacting with them) but outside
  // overflow:hidden labels, table cells, and the scrolling body so popups are never clipped.
  const overlayHost = useRef<HTMLDivElement>(null);
  const getPopupContainer = useCallback((trigger?: HTMLElement) => (
    overlayHost.current ?? trigger?.closest<HTMLElement>('[data-slot="sheet-content"]') ?? document.body
  ), []);
  const canManageLabOperations = usePermission('lab_operations.manage');
  const myId = useAppSelector((state) => state.me.id);
  const canConductFiveS = usePermission('five_s_audit.conduct');
  const navigate = useNavigate();
  const [reportOpen, setReportOpen] = useState(false);

  const isEquipment = ['computing', 'display', 'debugging', 'networking', 'power', 'accessory', 'sample', 'furniture', 'instrument', 'laboratory', 'mechanical', 'other'].includes(equipmentType);
  const selectedId = Number(selectedRecord?.id);
  const detailQuery = useGetEquipmentDetailQuery({ category: equipmentType, id: selectedId }, { skip: !open || !isEquipment || !Number.isFinite(selectedId) });
  const record = selectedRecord ? { ...selectedRecord, ...(isEquipment ? detailQuery.currentData : undefined) } : null;
  const summaryType = equipmentType;
  const recordId = record ? Number(record.id) : NaN;

  const normalizedSpaceType: 'room' | 'station' | 'bench' | null =
    summaryType === 'room'
      ? 'room'
      : summaryType === 'station'
        ? 'station'
        : summaryType === 'bench'
          ? 'bench'
          : null;

  const currentLifecycle: LifecycleStatus | undefined =
    typeof record?.lifecycle_status === 'object' && record?.lifecycle_status !== null
      ? ((record.lifecycle_status as { value?: LifecycleStatus }).value)
      : typeof record?.lifecycle_status === 'string'
        ? (record.lifecycle_status as LifecycleStatus)
        : undefined;

  const currentAccessPolicy: AccessPolicy | undefined =
    typeof record?.access_policy === 'object' && record?.access_policy !== null
      ? ((record.access_policy as { value?: AccessPolicy }).value)
      : typeof record?.access_policy === 'string'
        ? (record.access_policy as AccessPolicy)
        : undefined;

  // A license's mapping is shown for the (first) equipment it is assigned to.
  const assigned = summaryType === 'license' && Array.isArray(record?.assigned_equipment) ? record.assigned_equipment : [];
  const carrierId = Number((assigned[0] as { id?: unknown } | undefined)?.id);
  const mappingQuery = useGetBenchMappingQuery(recordId, {
    skip: !open || normalizedSpaceType !== 'bench' || !Number.isFinite(recordId),
  });
  const stationMappingQuery = useGetStationMappingQuery(recordId, {
    skip: !open || normalizedSpaceType !== 'station' || !Number.isFinite(recordId),
  });
  const roomMappingQuery = useGetRoomMappingQuery(recordId, {
    skip: !open || normalizedSpaceType !== 'room' || !Number.isFinite(recordId),
  });
  const equipmentMappingQuery = useGetEquipmentMappingQuery(
    summaryType === 'license' ? carrierId : recordId,
    {
      skip:
        !open ||
        (summaryType === 'license'
          ? !Number.isFinite(carrierId) || carrierId <= 0
          : !isEquipment || !Number.isFinite(recordId)),
    },
  );

  const connectedMappingRows = useMemo(() => {
    if (!open || !Number.isFinite(recordId)) return [];
    if (normalizedSpaceType === 'station') {
      return stationMappingQuery.currentData ?? [];
    }
    if (normalizedSpaceType === 'bench') {
      return mappingQuery.currentData ? [mappingQuery.currentData] : [];
    }
    if (summaryType === 'license') {
      if (!carrierId) return [];
      return (equipmentMappingQuery.currentData ?? []).filter((r: ResourceMappingRow) =>
        r.equipment.some((e) => e.id === carrierId),
      );
    }
    return (equipmentMappingQuery.currentData ?? []).filter((r: ResourceMappingRow) =>
      r.equipment.some((e) => e.id === recordId),
    );
  }, [
    mappingQuery.currentData,
    stationMappingQuery.currentData,
    equipmentMappingQuery.currentData,
    normalizedSpaceType,
    open,
    recordId,
    summaryType,
    carrierId,
  ]);

  const spaceConnectedLoading =
    normalizedSpaceType === 'bench'
      ? mappingQuery.isFetching
      : normalizedSpaceType === 'station'
        ? stationMappingQuery.isFetching
        : normalizedSpaceType === 'room'
          ? roomMappingQuery.isFetching
          : false;

  if (!record) return null;

  const displayType = humanize(equipmentType);
  // The service desk's name for this kind of resource; null when tickets cannot be linked to it.
  const ticketResourceType = isEquipment ? 'equipment' as const : summaryType === 'license' ? 'license' as const : normalizedSpaceType;
  const canReport = ticketResourceType !== null && Number.isFinite(recordId);
  const ticketHistory = canReport && (
    <ResourceTickets resourceType={ticketResourceType} resourceId={String(recordId)} />
  );
  const name = firstText(record, NAME_FIELDS) ?? `${displayType} equipment`;
  const sku = firstText(record, ['sku', 'asset_tag', 'serial_number']);
  const image = typeof record.image_url === 'string' && record.image_url ? record.image_url : undefined;
  const displayStatus = record.display_status ?? record.status;
  const statusType = equipmentStatusValue(displayStatus);
  const overviewItems = [
    ['Owner', record.owner],
  ] as Array<readonly [string, unknown]>;
  const summaryGroups = (SUMMARY_GROUPS_BY_TYPE[summaryType] ?? DEFAULT_SUMMARY_GROUPS)
    .map(({ title, fields }) => ({
      title,
      items: fields
        .filter((key) => !isInternalIdentifier(key))
        .map((key) => [key, readSummaryValue(record, key)] as const)
        .map(([key, value]) => [FIELD_LABELS[key] ?? humanize(key), value] as const),
    }))
    .map((group) => ({
      ...group,
      items: group.items.filter(([, value]) => isPopulated(value)),
    }))
    .filter((group) => group.items.length > 0);
  const informationParts = [
    buildEquipmentInfo(record),
    ...connectedMappingRows.flatMap((row) => {
      const benchName = row.bench.name || row.bench.sku || 'Unnamed bench';
      const location = row.room?.name ? ` [Room: ${row.room.name}]` : '';
      return [`Bench: ${benchName}${location}`];
    }),
  ].filter(Boolean);
  const information = [...new Set(informationParts)].join('\n');
  const canonicalItems = ['kind', 'type', 'manufacturer', 'product_model', 'department', 'storage_room', 'serial_number']
    .filter((key) => isPopulated(record[key]))
    .map((key) => [humanize(key), record[key]] as const);
  if (canonicalItems.length) summaryGroups.unshift({ title: 'Equipment details', items: canonicalItems });
  let allGroups = information
    ? [{ title: 'Information', items: [['Information', information] as const] }, ...summaryGroups]
    : summaryGroups;
  if (isEquipment) {
    const groups: SummaryGroup[] = [
      { title: 'Identification & classification', fields: ['sku', 'category', 'kind', 'type', 'manufacturer', 'product_model', 'serial_number', 'log_label'] },
      { title: 'Ownership & location', fields: ['owner', 'department', 'group', 'storage_room', 'technical_user'] },
      { title: 'Lifecycle & acquisition', fields: ['status', 'acquisition_price', 'warranty_end_date', 'replacement_date'] },
      { title: 'Licenses & audit', fields: ['licenses', 'lab_audit'] },
      { title: 'Computing & telemetry', fields: ['hostname', 'ip_address', 'mac_address', 'os_name', 'rdp_file', 'disk_usage', 'system_info', 'activity'] },
      { title: 'Notes & record history', fields: ['information', 'details', 'remark', 'created_at', 'updated_at'] },
    ];
    const usedKeys = new Set(groups.flatMap((group) => group.fields));
    usedKeys.add('name');
    usedKeys.add('image');
    const remainingKeys = Object.keys(record).filter((key) => !usedKeys.has(key) && !isInternalIdentifier(key));
    if (remainingKeys.length) groups.splice(groups.length - 1, 0, { title: 'Additional specifications', fields: remainingKeys });
    allGroups = groups.map((group) => ({ title: group.title, items: group.fields
      .filter((key) => key in record)
      .map((key) => [FIELD_LABELS[key] ?? humanize(key), ['acquisition_price', 'replacement_date', 'warranty_end_date'].includes(key) ? readSummaryValue(record, key) : record[key]] as const)
    })).filter((group) => group.items.length > 0);
  }

  return (
    <Sheet open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <SheetContent
        className={presentation.sheet}
        onEscapeKeyDown={(event) => {
          // Escape inside a nested shared modal or drawer closes that overlay only, not the whole sheet.
          if ((event.target as Element | null)?.closest?.('.lm-ui-modal-wrap, .lm-ui-drawer')) event.preventDefault();
        }}
      >
        <header className="tw:shrink-0 tw:border-0 tw:border-b tw:border-solid tw:border-border tw:px-6 tw:py-5 tw:pr-16">
          <SheetTitle className="tw:m-0 tw:text-xl tw:font-strong">{isEquipment ? 'Equipment details' : `${displayType} summary`}</SheetTitle>
          <SheetDescription className="tw:mt-1 tw:text-xs tw:text-muted-foreground">{name}{sku && name !== sku ? ` · ${sku}` : ''}</SheetDescription>
          <div className="tw:mt-3 tw:flex tw:flex-wrap tw:gap-2">
          {canManageLabOperations && normalizedSpaceType && (
            <UiButton variant="outline" size="sm" onClick={() => setLifecycleModalOpen(true)}><Settings2 />Change lifecycle</UiButton>
          )}
          {canReport && (
            <UiButton variant="outline" size="sm" onClick={() => setReportOpen(true)}><LifeBuoy />Report a problem</UiButton>
          )}
          {onEdit && (
            <UiButton size="sm" onClick={onEdit}><Pencil />Edit {displayType}</UiButton>
          )}
          </div>
        </header>
        <ConfigProvider getPopupContainer={getPopupContainer}>
        <div className="tw:min-h-0 tw:flex-1 tw:overflow-y-auto tw:bg-background tw:p-6">
      {!normalizedSpaceType && !isEquipment && (
        <div className={styles.detailsHero}>
          {statusType && (
            <span className={styles.detailsStatus}>
              <LicenseStatus status={statusType} />
            </span>
          )}
          <div className={styles.equipmentImage}>
            {image ? (
              <Image src={image} alt={name} preview={{ mask: 'View image' }} />
            ) : (
              <span role="img" aria-label="No image">{resourcePageIcon(equipmentType)}</span>
            )}
          </div>
          <div className={styles.detailsIdentity}>
            <span className={styles.detailsEyebrow}>{displayType} asset</span>
            <h2>{name}</h2>
            {sku && <div className={styles.identifierLine}>
              <span className={styles.detailsSku}>{sku}</span>
            </div>}
          </div>
        </div>
      )}

      {!isEquipment && !normalizedSpaceType && overviewItems.length > 0 && (
        <div className={styles.overviewStrip}>
          {overviewItems.map(([label, value]) => (
            <div className={styles.overviewItem} key={label}>
              <span>{label}</span>
              <strong>
                {label === 'Last audited'
                  ? <LastAuditCell resourceUid={typeof record.uid === 'string' ? record.uid : null} />
                  : renderValue(value)}
              </strong>
            </div>
          ))}
        </div>
      )}

      <div className={`${styles.detailsBody} ${presentation.flushBody}`}>
        {normalizedSpaceType ? (
          <Tabs
            defaultActiveKey="overview"
            items={[
              {
                key: 'overview',
                label: 'Overview',
                children: (
                  <SpaceDetailSummary
                    spaceKind={normalizedSpaceType}
                    record={record}
                    connectedRows={connectedMappingRows}
                    roomStations={normalizedSpaceType === 'room' ? roomMappingQuery.currentData : undefined}
                    connectedLoading={spaceConnectedLoading}
                    onNavigate={onClose}
                  />
                ),
              },
              ...(normalizedSpaceType === 'bench' && canManageLabOperations && Number.isFinite(recordId)
                ? [{
                    key: 'connections',
                    label: 'Connections',
                    children: <BenchConnectionsTab benchId={recordId} benchName={name} />,
                  }]
                : []),
              {
                key: 'downtime',
                label: 'Downtime',
                children: (
                  <DowntimeTab
                    resourceType={normalizedSpaceType}
                    resourceId={recordId}
                    resourceName={name}
                  />
                ),
              },
              {
                key: 'service',
                label: 'Service history',
                children: (
                  <ServiceHistory
                    resourceType={normalizedSpaceType}
                    resourceId={recordId}
                    resourceName={name}
                    canManage={canManageLabOperations}
                  />
                ),
              },
              {
                key: 'five-s',
                label: '5S',
                children: <PlaceFiveSTab type={normalizedSpaceType} id={recordId} name={name} canStart={canConductFiveS || (myId !== null && toUserRef(record.primary_owner ?? record.owner)?.id === myId)} />,
              },
              ...(ticketHistory ? [{ key: 'tickets', label: 'Tickets', children: ticketHistory }] : []),
              ...(canManageLabOperations && Number.isFinite(recordId)
                ? [{
                    key: 'telemetry',
                    label: 'Telemetry',
                    children: <TargetTelemetryPanel type={normalizedSpaceType} id={recordId} name={name} />,
                  }]
                : []),
            ]}
          />
        ) : isEquipment ? (
          <>
            {detailQuery.isFetching && (
              <div className={presentation.feedback}>
                <Spin size="small" /> Loading full equipment details
              </div>
            )}
            {detailQuery.isError && (
              <InlineAlert
                variant="warning"
                style={{ marginBottom: 12 }}
                title="Full equipment details could not be loaded"
                description="Showing the summary from the table record."
                onRetry={() => void detailQuery.refetch()}
              />
            )}
            <EquipmentCompactSummary
              equipmentType={equipmentType}
              record={record}
              connectedRows={connectedMappingRows}
              displayStatus={displayStatus}
              mappingLoading={equipmentMappingQuery.isFetching}
              mappingError={equipmentMappingQuery.isError}
              onRetryMapping={() => void equipmentMappingQuery.refetch()}
            />
            {canManageLabOperations && Number.isFinite(recordId) && (
              <UnitConnections key={recordId} unit={{ id: recordId, sku: sku ?? '', name }} benchId={connectedMappingRows[0]?.bench.id} />
            )}
            {Number.isFinite(recordId) && (
              <CalibrationSummary
                record={record}
                equipmentId={recordId}
                equipmentName={name}
                canManage={canManageLabOperations}
              />
            )}
            {equipmentType !== 'computing' && Number.isFinite(recordId) && (
              <EquipmentHardwareIds equipmentId={recordId} canEdit={canManageLabOperations} />
            )}
            {Number.isFinite(recordId) && (
              <ServiceHistory
                resourceType="equipment"
                resourceId={recordId}
                resourceName={name}
                canManage={canManageLabOperations}
                calibrationStatus={calibrationStatusOf(record)}
                calibrationIntervalMonths={
                  typeof record.calibration_interval_months === 'number' ? record.calibration_interval_months : null
                }
              />
            )}
            {ticketHistory}
          </>
        ) : (
          <>
            {isEquipment && detailQuery.isFetching && <div className={presentation.feedback}><Spin size="small" /> Loading full equipment details</div>}
            {isEquipment && detailQuery.isError && (
              <InlineAlert
                variant="warning"
                title="Full equipment details could not be loaded"
                description="Showing the summary from the table record."
                onRetry={() => void detailQuery.refetch()}
              />
            )}
            {isEquipment && <section className={styles.detailsSection}>
                    <div className={styles.sectionHeading}>
                <div className={presentation.sectionTitle}><AppstoreOutlined /><h3>Equipment relationships</h3></div>
                <span>{connectedMappingRows.length} {connectedMappingRows.length === 1 ? 'assignment' : 'assignments'}</span>
              </div>
              {equipmentMappingQuery.isFetching ? <div className={presentation.feedback}><Spin size="small" /> Loading mapping</div> : equipmentMappingQuery.isError ?
                <InlineAlert variant="warning" title="Equipment mapping could not be loaded" onRetry={() => void equipmentMappingQuery.refetch()} /> : connectedMappingRows.length === 0 ?
                <div className={presentation.emptyMapping}>No bench assignment for this equipment.</div> : (
                  <div className={presentation.connectedGraph} role="region" aria-label="Connected equipment relationship graph">
                    <p className={presentation.graphHint}>Room → Station / Bench → Equipment → Licenses. The selected equipment is highlighted.</p>
                    <MappingVisualization
                      rows={connectedMappingRows}
                      loading={false}
                      showPagination={false}
                      compact
                      selectedDeviceType={equipmentType}
                      selectedDeviceId={recordId}
                    />
                  </div>
                )}
            </section>}
            {!isEquipment && connectedMappingRows.length > 0 ? (
              <section className={styles.detailsSection}>
                <Collapse
                  className={styles.mappingCollapse}
                  activeKey={mappingExpanded ? ['mapping'] : []}
                  onChange={(keys) => setMappingExpanded(keys.includes('mapping'))}
                  items={[{
                    key: 'mapping',
                    label: 'Connected equipment',
                    children: (
                      <MappingVisualization
                        rows={connectedMappingRows}
                        loading={mappingQuery.isLoading || mappingQuery.isFetching}
                        page={1}
                        pageSize={1}
                        total={connectedMappingRows.length}
                        onPageChange={() => undefined}
                        showPagination={false}
                        compact
                        selectedDeviceId={recordId}
                      />
                    ),
                  }]}
                />
              </section>
            ) : null}
            {summaryType === 'license' && Number.isFinite(recordId) && <LicenseObservedPanel licenseId={recordId} />}
            {allGroups.map((group) => (
              <section className={`${styles.detailsSection} ${presentation.detailSection}`} key={group.title}>
                <div className={styles.sectionHeading}>
                  <div className={presentation.sectionTitle}><InfoCircleOutlined /><h3>{group.title}</h3></div>
                </div>
                <Descriptions className={presentation.detailsDescriptions} column={{ xs: 1, sm: 2 }} size="small" bordered>
                  {group.items.map(([label, value]) => <Descriptions.Item label={label} key={label}>
                    {label === 'Information'
                      ? renderInformation(String(value ?? ''))
                      : label === 'Status'
                        ? <EquipmentStatus status={displayStatus} />
                        : label === 'Disk usage' || label === 'Disk usage'
                          ? renderDiskUsage(value)
                          : label === 'System information' || label === 'System info'
                            ? renderSystemInformation(value)
                            : label === 'Assigned labs'
                              ? renderAssignedLabs(value)
                              : renderValue(decodeReferenceValues(value, detailValueLabels?.[label]))}
                  </Descriptions.Item>)}
                </Descriptions>
              </section>
            ))}
            {ticketHistory}
          </>
        )}
      </div>

        </div>
        </ConfigProvider>
        <div ref={overlayHost} />
      {normalizedSpaceType && (
        <ChangeLifecycleModal
          open={lifecycleModalOpen}
          resourceType={normalizedSpaceType}
          resourceId={recordId}
          resourceName={name}
          currentLifecycle={currentLifecycle}
          currentAccessPolicy={currentAccessPolicy}
          onClose={() => setLifecycleModalOpen(false)}
        />
      )}
      {reportOpen && canReport && (
        <Suspense fallback={null}>
          <CreateServiceDeskTicketModal
            open
            affectedResource={{ type: ticketResourceType, id: String(recordId), name }}
            onCancel={() => setReportOpen(false)}
            onSuccess={(key) => {
              setReportOpen(false);
              onClose();
              navigate(`/service-desk/${encodeURIComponent(key)}`);
            }}
          />
        </Suspense>
      )}
      </SheetContent>
    </Sheet>
  );
}