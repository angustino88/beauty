import test from 'node:test';
import assert from 'node:assert/strict';
import { mapLabEfficiency, mapSessionLogEntry, mapUserBookingEfficiency, toSessionLogBounds } from './mapper.ts';

test('mapSessionLogEntry maps the verified booking with its project and slot', () => {
  const row = mapSessionLogEntry({
    id: 1,
    login_at: '2026-11-10T08:05:00Z',
    logout_at: '2026-11-10T11:50:00Z',
    booking_code: 'BK-9',
    booking: {
      id: 9,
      booking_code: 'BK-9',
      starts_at: '2026-11-10T08:00:00Z',
      ends_at: '2026-11-10T12:00:00Z',
      status: { value: 'completed', label: 'Completed' },
      project: { id: 3, name: 'Apollo' },
    },
  });

  assert.deepEqual(row.booking, {
    id: 9,
    booking_code: 'BK-9',
    starts_at: '2026-11-10T08:00:00Z',
    ends_at: '2026-11-10T12:00:00Z',
    status: { value: 'completed', label: 'Completed' },
    project: { id: 3, name: 'Apollo' },
  });
});

test('mapSessionLogEntry leaves booking null for ad hoc and unverified sessions', () => {
  assert.equal(mapSessionLogEntry({ id: 2, booking_code: 'TYPO-1', booking: null }).booking, null);
  assert.equal(mapSessionLogEntry({ id: 3 }).booking, null);
});

test('toSessionLogBounds sends the day after the last picked login day as the exclusive end', () => {
  assert.deepEqual(toSessionLogBounds('2026-01-01', '2026-01-31'), { login_at_gte: '2026-01-01', login_at_lt: '2026-02-01' });
  assert.deepEqual(toSessionLogBounds('2026-11-10', '2026-11-10'), { login_at_gte: '2026-11-10', login_at_lt: '2026-11-11' });
});

test('efficiency fractions from the server become the percentages the charts and exports show', () => {
  const lab = (efficiency: number) => mapLabEfficiency({
    data: [{ name: 'HIL-03', lab_name: 'HIL-03', computer_name: 'WS-1', efficiency, duration: 47.7, booking: 26 }],
  })[0].efficiency;
  const user = (efficiency: number) => mapUserBookingEfficiency({ data: [{ remote_user: 'carol', efficiency }] })[0].efficiency;

  // 0.29 and 0.57 are not whole when multiplied by 100 in floating point.
  for (const [fraction, percent] of [[0, 0], [0.29, 29], [0.43, 43], [0.57, 57], [1, 100]]) {
    assert.equal(lab(fraction), percent);
    assert.equal(user(fraction), percent);
  }
});
