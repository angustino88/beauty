import assert from 'node:assert/strict';
import test from 'node:test';
import { lastDays, mapNoShowReport } from './noShows.ts';

test('no-show rows name a person or a bench', () => {
  const report = mapNoShowReport({
    data: {
      total_bookings: 10,
      total_no_shows: 3,
      rows: [
        { user: { id: 1, display_name: 'Le Van C' }, bench: null, bookings: 4, no_shows: 2, no_show_rate: 0.5 },
        { user: null, bench: { id: 7, name: 'Bench 07' }, bookings: 2, no_shows: 1, no_show_rate: 0.5 },
      ],
    },
  });
  assert.equal(report.totalNoShows, 3);
  assert.deepEqual(report.rows.map((r) => [r.key, r.name, r.noShows]), [['user-1', 'Le Van C', 2], ['bench-7', 'Bench 07', 1]]);
  assert.deepEqual(mapNoShowReport(null), { totalBookings: 0, totalNoShows: 0, rows: [] });
});

test('lastDays gives an ISO window ending now', () => {
  const now = new Date('2027-01-31T00:00:00Z');
  assert.deepEqual(lastDays(30, now), { from_date_time: '2027-01-01T00:00:00.000Z', to_date_time: '2027-01-31T00:00:00.000Z' });
});
