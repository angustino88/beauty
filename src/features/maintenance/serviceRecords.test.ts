import assert from 'node:assert/strict';
import test from 'node:test';
import {
  attachmentName,
  calibrationStatusOf,
  isCalibrationWarning,
  daysUntil,
  dueLabel,
  mapCalibrationUnitList,
  mapServiceRecord,
  mapServiceRecordList,
  resourcePagePath,
} from './serviceRecords.ts';

const RAW = {
  id: 7,
  resource: { id: 3, name: 'Oscilloscope 01', type: { value: 'equipment', label: 'Equipment' } },
  kind: { value: 'calibration', label: 'Calibration' },
  performed_at: '2026-11-01T08:00:00Z',
  next_due_at: '2027-11-01T08:00:00Z',
  due_state: null,
  result: { value: 'pass', label: 'Pass' },
  vendor: 'Metrology Co',
  certificate_no: 'C-1',
  has_certificate: true,
  certificate_download_url: '/api/labs/service-records/7/certificate',
  notes: '',
  performed_by: { id: 1, name: 'Le Van C' },
};

test('a service record maps choice references to their values', () => {
  const record = mapServiceRecord(RAW);
  assert.equal(record.kind, 'calibration');
  assert.equal(record.result, 'pass');
  assert.deepEqual(record.resource, { id: 3, name: 'Oscilloscope 01', type: 'equipment' });
  assert.equal(record.hasCertificate, true);
  assert.equal(record.performedBy, 'Le Van C');
  assert.equal(record.dueState, null);
});

test('a record without a due date or recorder keeps nulls', () => {
  const record = mapServiceRecord({ ...RAW, next_due_at: null, performed_by: null, has_certificate: false, certificate_download_url: null });
  assert.equal(record.nextDueAt, null);
  assert.equal(record.performedBy, null);
  assert.equal(record.certificateDownloadUrl, null);
});

test('lists read the total from the pagination meta', () => {
  const list = mapServiceRecordList({ data: [RAW, RAW], meta: { pagination: { count: 40 } } });
  assert.equal(list.data.length, 2);
  assert.equal(list.total, 40);
  assert.deepEqual(mapServiceRecordList(null), { data: [], total: 0 });
});

test('calibration equipment carries its status, last calibration and next due date', () => {
  const list = mapCalibrationUnitList({
    data: [
      {
        id: 1,
        name: 'DMM',
        sku: 'EQ-1',
        category: { id: 2, name: 'Instruments' },
        calibration_status: { value: 'due_soon', label: 'Due soon' },
        last_calibrated_at: '2025-12-20T08:00:00Z',
        next_calibration_due_at: '2026-12-20T08:00:00Z',
        calibration_interval_months: 12,
      },
      { id: 2, name: 'Never', sku: 'EQ-2', category: null, calibration_status: { value: 'needed' }, last_calibrated_at: null },
    ],
    meta: { pagination: { count: 9 } },
  });
  assert.equal(list.total, 9);
  assert.deepEqual(list.data[0], {
    id: 1,
    name: 'DMM',
    sku: 'EQ-1',
    category: { id: 2, name: 'Instruments' },
    status: 'due_soon',
    lastCalibratedAt: '2025-12-20T08:00:00Z',
    nextDueAt: '2026-12-20T08:00:00Z',
    intervalMonths: 12,
  });
  assert.equal(list.data[1].status, 'needed');
  assert.equal(list.data[1].category, null);
  assert.equal(list.data[1].nextDueAt, null);
  assert.equal(list.data[1].intervalMonths, null);
});

test('due dates read as whole days late or ahead', () => {
  const now = new Date(2026, 11, 18, 15, 0);
  assert.equal(daysUntil(new Date(2026, 11, 18, 1, 0).toISOString(), now), 0);
  assert.equal(daysUntil(new Date(2026, 11, 28, 9, 0).toISOString(), now), 10);
  assert.equal(daysUntil(new Date(2026, 10, 18, 9, 0).toISOString(), now), -30);
  assert.equal(daysUntil(null, now), null);
  assert.equal(dueLabel(-1), '1 day late');
  assert.equal(dueLabel(-30), '30 days late');
  assert.equal(dueLabel(0), 'Due today');
  assert.equal(dueLabel(5), 'In 5 days');
  assert.equal(dueLabel(null), null);
});

test('resources link to their register page, filtered to them', () => {
  assert.equal(resourcePagePath('room', 'Lab Room 005'), '/spaces/room?q=Lab%20Room%20005');
  assert.equal(resourcePagePath('bench', 'B-1'), '/spaces/bench?q=B-1');
  assert.equal(resourcePagePath('equipment', 'LAB-EQ-INS-004', 'instrument'), '/lab-equipment/instrument?q=LAB-EQ-INS-004');
  assert.equal(resourcePagePath('equipment', 'LAB-EQ-INS-004', null), null);
  assert.equal(resourcePagePath('station', '  '), null);
});

test('calibration status reads the choice value; only needed and due soon are warnings', () => {
  assert.equal(calibrationStatusOf({ calibration_status: { value: 'needed', label: 'Calibration needed' } }), 'needed');
  assert.equal(calibrationStatusOf({}), null);
  assert.equal(calibrationStatusOf(null), null);
  assert.equal(isCalibrationWarning('needed'), true);
  assert.equal(isCalibrationWarning('due_soon'), true);
  assert.equal(isCalibrationWarning('overdue'), false);
  assert.equal(isCalibrationWarning('ok'), false);
});

test('the certificate file name comes from Content-Disposition', () => {
  assert.equal(attachmentName('attachment; filename="service-record-7-certificate.pdf"'), 'service-record-7-certificate.pdf');
  assert.equal(attachmentName('attachment; filename=cert.png'), 'cert.png');
  assert.equal(attachmentName(null), null);
  assert.equal(attachmentName('inline'), null);
});
