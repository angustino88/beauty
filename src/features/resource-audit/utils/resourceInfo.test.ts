import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAuditedResourceDetails } from './resourceInfo.ts';
import type { ResolvedAuditTarget } from '../types.ts';
import type { EquipmentDetailRead, LicenseRead } from '../../../shared/api/generated/api.ts';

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

test('buildAuditedResourceDetails preserves offline target fields when live detail is null', () => {
  const res = buildAuditedResourceDetails(BASE_EQUIPMENT_TARGET, null);
  assert.equal(res.location, 'Lab B204 · EMC Chamber Rig');
  assert.equal(res.serialNumber, 'MY61240988');
  assert.equal(res.owner, null);
  assert.equal(res.activeLoan, null);
});

test('buildAuditedResourceDetails extracts equipment model, owner, loan, calibration, and specs', () => {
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
    computing: null,
    activity: null,
    details: 'Includes 4x passive probes',
  } as unknown as EquipmentDetailRead;

  const res = buildAuditedResourceDetails(BASE_EQUIPMENT_TARGET, { type: 'equipment', data: eq });
  assert.equal(res.subtitle, 'Keysight · DSOX3024T · Instrument · Oscilloscope');
  assert.equal(res.location, 'Lab B204 · EMC Chamber Rig · U4');
  assert.equal(res.owner?.display_name, 'Alex Chen');
  assert.equal(res.department, 'ADAS Validation · EMC Team');
  assert.equal(res.activeLoan?.borrowerName, 'Maya Patel');
  assert.equal(res.activeLoan?.isOverdue, true);
  assert.equal(res.calibrationBadge?.tone, 'danger');
  assert.ok(res.extraSpecs.some((s) => s.label === 'Firmware' && s.value === '07.60.2025'));
  assert.equal(res.notes, 'Includes 4x passive probes');
});

test('buildAuditedResourceDetails extracts license seats, vendor, and version specs', () => {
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
    product: { id: 1, name: 'MATLAB' },
    vendor: { id: 1, name: 'MathWorks' },
    type: { id: 1, name: 'Floating' },
    category: { id: 1, name: 'Simulation' },
    restriction: null,
    seats: 10,
    seats_in_use: 7,
    assigned_equipment: [],
    max_version: 'R2026b',
    serial_number: 'MW-9912',
    expires_at: '2026-12-28T00:00:00Z',
    status: { value: 'active', label: 'Active' },
    acquisition_price: null,
    created_at: '',
    updated_at: '',
  } as unknown as LicenseRead;

  const res = buildAuditedResourceDetails(licTarget, { type: 'license', data: lic });
  assert.equal(res.primaryMetric?.value, '7 / 10 in use');
  assert.equal(res.secondaryMetric?.value, 'MathWorks');
  assert.equal(res.serialNumber, 'MW-9912');
  assert.equal(res.owner?.display_name, 'Maya Patel');
});
