import assert from 'node:assert/strict';
import test from 'node:test';
import dayjs from 'dayjs';
import { filterByPreset, periodDays, periodLastInstant } from './period.ts';

test('filterByPreset sends tomorrow as the exclusive end so today stays included', () => {
  const now = dayjs('2026-12-17T15:00:00');
  assert.deepEqual(filterByPreset('monthly', now), { date_gte: '2026-12-01', date_lt: '2026-12-18' });
  assert.deepEqual(filterByPreset('weekly', now), { date_gte: '2026-12-14', date_lt: '2026-12-18' });
  assert.deepEqual(filterByPreset('monthly', dayjs('2026-12-31T09:00:00')), { date_gte: '2026-12-01', date_lt: '2027-01-01' });
  assert.deepEqual(filterByPreset('all-time', now), {});
});

test('an assessment period ending at the exclusive midnight shows its last included day', () => {
  assert.equal(periodLastInstant('2026-04-11T00:00:00').format('YYYY-MM-DD'), '2026-04-10');
  assert.equal(periodDays({ starts_at: '2026-04-06T00:00:00', ends_at: '2026-04-11T00:00:00' }), 5);
});
