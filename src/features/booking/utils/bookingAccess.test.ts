import test from 'node:test';
import assert from 'node:assert/strict';
import { departmentScopeFrom, holdsIn, permissionSetFrom, type LabsPermission } from '../../auth/permissions.ts';
import { mapBookingItem } from '../mapper.ts';
import { canChangeBooking, canDecideBooking } from './bookingAccess.ts';

const coordinator = permissionSetFrom({ labs: ['bench_booking.manage_any', 'bench_booking.approve'] });
const alphaOnly = departmentScopeFrom({ has_all_departments: false, is_enforced: true, departments: [{ id: 1, name: 'Alpha' }] });
const canIn = (permission: LabsPermission, departmentId: number | null | undefined) =>
  holdsIn(coordinator, alphaOnly, permission, departmentId);

const booking = (departmentId: number | null, creatorId = 50) =>
  mapBookingItem({
    id: 9,
    creator: { id: creatorId, username: 'someone' },
    department: departmentId === null ? null : { id: departmentId, name: 'Dept' },
  });

test('bookings carry the bench department', () => {
  assert.deepEqual(booking(1).department, { id: 1, name: 'Dept' });
  assert.equal(booking(null).department, null);
  assert.equal(mapBookingItem({ id: 1 }).department, null);
});

test('a coordinator decides bookings of their departments only', () => {
  assert.equal(canDecideBooking(booking(1), canIn), true);
  assert.equal(canDecideBooking(booking(2), canIn), false);
  assert.equal(canDecideBooking(booking(null), canIn), false);
});

test('anyone changes their own booking; others need manage_any in its department', () => {
  assert.equal(canChangeBooking(booking(2, 7), 7, canIn), true);
  assert.equal(canChangeBooking(booking(1), 7, canIn), true);
  assert.equal(canChangeBooking(booking(2), 7, canIn), false);
});
