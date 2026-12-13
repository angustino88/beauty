import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAuditedResourceDetails, buildSmartSubtitle } from './resourceInfo.ts';
import type { ResolvedAuditTarget } from '../types.ts';
import type {
  BenchResourceDetailRead,
  EquipmentDetailRead,
  LicenseRead,
  StationRead,
} from '../../../shared/api/generated/api.ts';

const FIXED_NOW = Date.parse('2026-12-13T12:00:00Z');

const BASE_EQUIPMENT_TARGET: ResolvedAuditTarget = {
  uid: '550e8400-e29b-41d4-a716-446655440003',
  sku: 'OSC-0118',
  name: 'Keysight InfiniiVision DSOX3024T',
  resourceType: 'equipment',
  serialNumber: 'MY61240988',
  status: 'active',
  condition: 'in_maintenance',
  location: 'Lab B204 · EMC Chamber Rig',
  expiresAt: null,
  source: 'catalog',
};

test('buildSmartSubtitle omits tokens already contained in resource name or earlier segments', () => {
  assert.equal(
    buildSmartSubtitle('Keysight InfiniiVision DSOX3024T', [
      'Keysight DSOX3024T',
      'Instrument',
      'Oscilloscope',
    ]),
    'Keysight DSOX3024T · Instrument · Oscilloscope',
  );
  assert.equal(
    buildSmartSubtitle('Keysight InfiniiVision DSOX3024T', [
      'Keysight',
      'DSOX3024T',
      'Instrument',
      'Oscilloscope',
    ]),
    'Instrument · Oscilloscope',
  );
  assert.equal(
    buildSmartSubtitle('PC-ADAS-01 Workstation', [
      'Dell Precision 7960',
      'Computing',
      'Workstation',
    ]),
    'Dell Precision 7960 · Computing',
  );
});

test('buildAuditedResourceDetails preserves offline target fields, breadcrumbs, and promotes abnormal condition', () => {
  const res = buildAuditedResourceDetails(BASE_EQUIPMENT_TARGET, null, FIXED_NOW);
  assert.equal(res.location, 'Lab B204 · EMC Chamber Rig');
  assert.deepEqual(res.locationSegments, ['Lab B204', 'EMC Chamber Rig']);
  assert.equal(res.serialNumber, 'MY61240988');
  assert.equal(res.headerStatus?.label, 'In maintenance');
  assert.equal(res.headerStatus?.isConditionOverride, true);
  assert.equal(res.highlights.length, 1);
  assert.equal(res.highlights[0].label, 'Serial');
  assert.equal(res.owner, null);
  assert.equal(res.activeLoan, null);
});

test('buildAuditedResourceDetails adapts highlights for computing equipment without repeating model', () => {
  const pcTarget: ResolvedAuditTarget = {
    uid: '550e8400-e29b-41d4-a716-446655440001',
    sku: 'CMP-0041',
    name: 'PC-ADAS-01 Workstation',
    resourceType: 'equipment',
    serialNumber: 'SN-2025-8841',
    status: 'active',
    condition: 'operational',
    location: 'Lab A102 · ADAS HIL Bench 01',
    expiresAt: null,
    source: 'catalog',
  };

  const eq = {
    id: 11,
    uid: pcTarget.uid,
    category: { id: 1, name: 'Computing' },
    kind: { id: 2, name: 'Workstation' },
    type: null,
    sku: 'CMP-0041',
    name: 'PC-ADAS-01 Workstation',
    image_url: null,
    manufacturer: { id: 1, name: 'Dell' },
    product_model: { id: 1, name: 'Precision 7960' },
    serial_number: 'SN-2025-8841',
    log_label: '',
    owner: { id: 7, username: 'alex.chen@bosch.com', display_name: 'Alex Chen' },
    department: { id: 1, name: 'ADAS Validation' },
    group: { id: 2, name: 'HIL Core' },
    placement: {
      id: 1,
      target_type: { value: 'bench', label: 'Bench' },
      room: { id: 1, uid: 'r1', name: 'Lab A102' },
      station: null,
      bench: { id: 12, uid: 'b12', name: 'ADAS HIL Bench 01' },
      location_note: '',
      role: '',
      position: 0,
      rack_unit: null,
      rack_unit_height: null,
      rack_face: '',
      placed_at: '2026-01-01T00:00:00Z',
    },
    loan: null,
    reservations: [],
    firmware_version: 'BIOS 2.14.0',
    power_draw_w: 650,
    weight_kg: null,
    warranty_end_date: '2028-09-30',
    is_calibration_required: false,
    last_calibrated_at: null,
    next_calibration_due_at: null,
    is_calibration_overdue: false,
    metadata: {},
    replacement_date: null,
    display_status: null,
    lifecycle_state: { value: 'active', label: 'Active' },
    condition: { value: 'operational', label: 'Operational' },
    acquisition_price: null,
    created_at: '',
    updated_at: '',
    mac_address: '4C:52:62:A1:19:08',
    channels: null,
    power_rating: null,
    dimensions: null,
    material: null,
    size: null,
    resolution: null,
    protocol: null,
    customer: null,
    interfaces: [],
    characteristics: [],
    computing: {
      hostname: 'pc-adas-01.lab.internal',
      ip_address: '10.42.18.41',
      os_name: 'Ubuntu 24.04 LTS',
      disk_usage: null,
      system_info: null,
      rdp_file: null,
      technical_user: null,
    },
    activity: null,
    details: 'Primary HIL host with dual CAN-FD cards',
  } as unknown as EquipmentDetailRead;

  const res = buildAuditedResourceDetails(pcTarget, { type: 'equipment', data: eq }, FIXED_NOW);
  assert.equal(res.subtitle, 'Dell Precision 7960 · Computing');
  assert.equal(res.headerStatus?.label, 'Active');
  assert.equal(res.alerts.length, 0);
  assert.deepEqual(
    res.highlights.map((h) => h.label),
    ['Serial', 'IP Address', 'OS'],
  );
  // Overflow specs must never duplicate highlights
  assert.ok(!res.extraSpecs.some((s) => s.label === 'IP Address' || s.label === 'OS'));
  assert.ok(res.extraSpecs.some((s) => s.label === 'Hostname' && s.value === 'pc-adas-01.lab.internal'));
  assert.ok(res.extraSpecs.some((s) => s.label === 'MAC'));
});

test('buildAuditedResourceDetails extracts instrument alerts, loan, calibration, and domain highlights', () => {
  const eq = {
    id: 13,
    uid: BASE_EQUIPMENT_TARGET.uid,
    category: { id: 1, name: 'Instrument' },
    kind: { id: 2, name: 'Oscilloscope' },
    type: null,
    sku: 'OSC-0118',
    name: 'Keysight InfiniiVision DSOX3024T',
    image_url: 'https://cdn.example.com/scope.png',
    manufacturer: { id: 1, name: 'Keysight' },
    product_model: { id: 1, name: 'DSOX3024T' },
    serial_number: 'MY61240988',
    log_label: 'OLD-44',
    owner: { id: 7, username: 'alex.chen@bosch.com', display_name: 'Alex Chen' },
    department: { id: 1, name: 'ADAS Validation' },
    group: { id: 2, name: 'EMC Team' },
    placement: {
      id: 1,
      target_type: { value: 'bench', label: 'Bench' },
      room: { id: 1, uid: 'r1', name: 'Lab B204' },
      station: null,
      bench: { id: 2, uid: 'b2', name: 'EMC Chamber Rig' },
      location_note: '',
      role: '',
      position: 0,
      rack_unit: 4,
      rack_unit_height: 2,
      rack_face: 'front',
      placed_at: '2026-01-01T00:00:00Z',
    },
    loan: {
      id: 5,
      batch_id: 1,
      equipment: { id: 13, uid: BASE_EQUIPMENT_TARGET.uid, name: 'Keysight' },
      borrower: { id: 9, username: 'maya.patel@bosch.com', display_name: 'Maya Patel' },
      borrower_name: 'Maya Patel',
      borrower_contact: '',
      purpose: 'EMC test',
      booking_id: null,
      handed_over_at: '2026-12-01T00:00:00Z',
      due_at: '2026-12-10T00:00:00Z',
      is_overdue: true,
      condition_out: 'good',
      returned_at: null,
      condition_in: '',
      close_reason: null,
    },
    reservations: [],
    firmware_version: '07.60.2025',
    power_draw_w: 120,
    weight_kg: null,
    warranty_end_date: '2028-06-01',
    is_calibration_required: true,
    last_calibrated_at: '2025-11-01',
    next_calibration_due_at: '2026-11-01',
    is_calibration_overdue: true,
    metadata: {},
    replacement_date: null,
    display_status: null,
    lifecycle_state: { value: 'active', label: 'Active' },
    condition: { value: 'in_maintenance', label: 'In maintenance' },
    acquisition_price: null,
    created_at: '',
    updated_at: '',
    mac_address: 'AA:BB:CC:DD:EE:FF',
    channels: 4,
    power_rating: null,
    dimensions: null,
    material: null,
    size: null,
    resolution: null,
    protocol: null,
    customer: null,
    interfaces: [],
    characteristics: [],
    computing: null,
    activity: null,
    details: 'Includes 4x passive probes',
  } as unknown as EquipmentDetailRead;

  const res = buildAuditedResourceDetails(BASE_EQUIPMENT_TARGET, { type: 'equipment', data: eq }, FIXED_NOW);
  assert.equal(res.subtitle, 'Instrument · Oscilloscope');
  assert.equal(res.location, 'Lab B204 · EMC Chamber Rig · U4');
  assert.deepEqual(res.locationSegments, ['Lab B204', 'EMC Chamber Rig', 'U4']);
  assert.equal(res.headerStatus?.label, 'In maintenance');
  assert.equal(res.owner?.display_name, 'Alex Chen');
  assert.equal(res.department, 'ADAS Validation · EMC Team');
  assert.equal(res.activeLoan?.borrowerName, 'Maya Patel');
  assert.equal(res.activeLoan?.isOverdue, true);
  assert.ok(res.alerts.some((a) => a.id === 'calibration-overdue' && a.tone === 'danger'));
  assert.ok(res.alerts.some((a) => a.id === 'active-loan' && a.tone === 'danger'));
  assert.deepEqual(
    res.highlights.map((h) => h.label),
    ['Serial', 'Channels', 'Firmware', 'Power'],
  );
  assert.ok(res.extraSpecs.some((s) => s.label === 'Legacy Label' && s.value === 'OLD-44'));
  assert.ok(!res.extraSpecs.some((s) => s.label === 'Firmware'));
  assert.equal(res.notes, 'Includes 4x passive probes');
});

test('buildAuditedResourceDetails extracts license seats meter, expiry alert, and deduplicated subtitle', () => {
  const licTarget: ResolvedAuditTarget = {
    uid: '550e8400-e29b-41d4-a716-446655440005',
    sku: 'LIC-MATLAB-09',
    name: 'MATLAB Embedded Coder Floating',
    resourceType: 'license',
    serialNumber: '',
    status: 'active',
    condition: '',
    location: 'License Server EU-1',
    expiresAt: '2026-12-28T00:00:00Z',
    source: 'catalog',
  };
  const lic = {
    id: 15,
    uid: licTarget.uid,
    sku: licTarget.sku,
    name: licTarget.name,
    owner: { id: 9, username: 'maya.patel@bosch.com', display_name: 'Maya Patel' },
    department: { id: 1, name: 'Tooling' },
    group: null,
    remark: 'Floating pool',
    image_url: null,
    product: { id: 1, name: 'MATLAB Embedded Coder' },
    vendor: { id: 1, name: 'MathWorks' },
    type: { id: 1, name: 'Floating' },
    category: { id: 1, name: 'Simulation' },
    restriction: null,
    seats: 10,
    seats_in_use: 9,
    assigned_equipment: [],
    max_version: 'R2026b',
    serial_number: 'MW-9912',
    expires_at: '2026-12-28T00:00:00Z',
    status: { value: 'active', label: 'Active' },
    acquisition_price: null,
    created_at: '',
    updated_at: '',
  } as unknown as LicenseRead;

  const res = buildAuditedResourceDetails(licTarget, { type: 'license', data: lic }, FIXED_NOW);
  assert.equal(res.subtitle, 'MathWorks · Simulation');
  assert.equal(res.highlights[0].label, 'Seats');
  assert.equal(res.highlights[0].meterPercent, 90);
  assert.ok(res.alerts.some((a) => a.id === 'license-expiry' && a.tone === 'warning'));
  assert.ok(res.alerts.some((a) => a.id === 'seat-pressure' && a.tone === 'warning'));
  assert.equal(res.serialNumber, 'MW-9912');
});

test('buildAuditedResourceDetails computes station capacity meters and bench highlights', () => {
  const stationTarget: ResolvedAuditTarget = {
    uid: '550e8400-e29b-41d4-a716-446655440004',
    sku: 'STN-NORTH-01',
    name: 'Station North HIL Cluster',
    resourceType: 'station',
    serialNumber: '',
    status: 'active',
    condition: 'operational',
    location: 'Lab A102',
    expiresAt: null,
    source: 'catalog',
  };
  const station = {
    id: 14,
    uid: stationTarget.uid,
    sku: stationTarget.sku,
    name: stationTarget.name,
    department: { id: 1, name: 'ADAS Validation' },
    group: null,
    owner: null,
    remark: '',
    label: 'R1C1',
    type: { id: 1, name: 'Rack Station' },
    room: { id: 1, uid: 'r1', name: 'Lab A102' },
    slot: null,
    position: null,
    height_mm: null,
    width_mm: null,
    depth_mm: null,
    orientation_degrees: 0,
    max_load_kg: null,
    bench_capacity: 4,
    rack_units: 42,
    max_concurrent_users: null,
    usable_surface_mm2: null,
    power_capacity_w: 3000,
    power_reserved_w: 0,
    cooling_capacity_w: null,
    network_port_capacity: null,
    utilities: {},
    lifecycle_status: { value: 'active', label: 'Active' },
    access_policy: { value: 'badge', label: 'Badge Required' },
    condition: { value: 'operational', label: 'Operational' },
    availability: { value: 'available', label: 'Available' },
    activity_status: { value: 'idle', label: 'Idle' },
    safety_classification: 'ESD Safe',
    image_url: null,
    active_bench_count: 3,
    allocated_power_w: 1800,
    available_power_w: 1200,
    available_slot_count: 2,
    location_path: 'Building 4 / Lab A102',
    slot_count: 6,
    slots_url: '',
    created_at: '',
    updated_at: '',
  } as unknown as StationRead;

  const stRes = buildAuditedResourceDetails(stationTarget, { type: 'station', data: station }, FIXED_NOW);
  assert.deepEqual(stRes.locationSegments, ['Building 4', 'Lab A102']);
  assert.equal(stRes.highlights[0].label, 'Benches');
  assert.equal(stRes.highlights[0].meterPercent, 75);
  assert.equal(stRes.highlights[2].label, 'Power');
  assert.equal(stRes.highlights[2].meterPercent, 60);

  const benchTarget: ResolvedAuditTarget = {
    uid: '550e8400-e29b-41d4-a716-446655440002',
    sku: 'BCH-ADAS-01',
    name: 'ADAS HIL Bench 01',
    resourceType: 'bench',
    serialNumber: '',
    status: 'active',
    condition: 'operational',
    location: 'Station North · Lab A102',
    expiresAt: null,
    source: 'catalog',
  };
  const bench = {
    id: 12,
    uid: benchTarget.uid,
    sku: benchTarget.sku,
    name: benchTarget.name,
    group: null,
    department: { id: 1, name: 'ADAS Validation' },
    owner: null,
    remark: '',
    image_url: null,
    type: { id: 1, name: 'HIL Bench' },
    bench_group: { id: 1, name: 'Perception' },
    description: '',
    documentation_url: '',
    setup_location: null,
    station_slot: { id: 1, name: 'Slot B1' },
    surface_width_mm: 1600,
    surface_depth_mm: 800,
    shelf_count: 2,
    layout_version: 1,
    room: { id: 1, uid: 'r1', name: 'Lab A102' },
    lifecycle_status: { value: 'active', label: 'Active' },
    condition: { value: 'operational', label: 'Operational' },
    availability: { value: 'available', label: 'Available' },
    activity_status: { value: 'idle', label: 'Idle' },
    criticality: 'High',
    requested_power_w: 1200,
    requested_load_kg: null,
    requested_cooling_w: null,
    required_utilities: {},
    commissioning_date: null,
    created_at: '',
    updated_at: '',
    setup_location_path: 'Lab A102 / Station North / Slot B1',
    is_favorite: false,
    equipment_count: 8,
    equipment_url: '',
  } as unknown as BenchResourceDetailRead;

  const bRes = buildAuditedResourceDetails(benchTarget, { type: 'bench', data: bench }, FIXED_NOW);
  assert.deepEqual(bRes.locationSegments, ['Lab A102', 'Station North', 'Slot B1']);
  assert.deepEqual(
    bRes.highlights.map((h) => h.label),
    ['Equipment', 'Slot', 'Criticality', 'Power'],
  );
});
