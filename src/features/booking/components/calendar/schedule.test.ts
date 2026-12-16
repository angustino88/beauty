import test from 'node:test';
import assert from 'node:assert/strict';
import { benchSchedule, openings } from './schedule.ts';

const at = (time: string) => '2026-12-16T' + time + ':00Z';
const windowAt = (start: string, end: string) => ({ start: at(start), end: at(end) });

test('openings ignore elapsed time, merge overlapping windows and omit sub-ten-minute gaps', () => {
  const events = [
    windowAt('11:00', '12:00'),
    windowAt('10:00', '11:30'),
    windowAt('12:05', '13:00'),
    windowAt('13:00', '13:30'),
  ];
  const gaps = openings(events, at('08:00'), at('14:00'), Date.parse(at('09:00')));
  assert.deepEqual(gaps.map(({start, end}) => [start, end]), [
    [new Date(at('09:00')), new Date(at('10:00'))],
    [new Date(at('13:30')), new Date(at('14:00'))],
  ]);
});

test('each bench includes only its own bookings and applicable downtime', () => {
  const outage = { extendedProps: { isDowntime: true, benchIds: [2, 3] } };
  const booking = { booking: { bench: { id: 2 } }, allDay: true, releasedAt: at('11:00') };
  const events = [outage, booking];
  assert.deepEqual(benchSchedule(events, 1), []);
  assert.deepEqual(benchSchedule(events, 3), [outage]);
  const result = benchSchedule(events, 2);
  assert.equal(result.length, 2);
  assert.equal(result[1].allDay, false);
  assert.equal(result[1].end, booking.releasedAt);
});

test('a window spanning the whole day leaves no availability', () => {
  assert.deepEqual(openings([windowAt('07:00', '20:00')], at('08:00'), at('18:00'), 0), []);
});
