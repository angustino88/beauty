import assert from 'node:assert/strict';
import test from 'node:test';
import dayjs from 'dayjs';
import { toOccurredAtBounds } from './period.ts';

test('toOccurredAtBounds sends the midnight after the last picked day as the exclusive end', () => {
  const bounds = toOccurredAtBounds([dayjs('2026-01-01T14:20:00'), dayjs('2026-01-31T09:05:00')]);
  assert.deepEqual(bounds, {
    occurred_at_gte: dayjs('2026-01-01T00:00:00').format(),
    occurred_at_lt: dayjs('2026-02-01T00:00:00').format(),
  });
});

test('toOccurredAtBounds leaves an unset range open', () => {
  assert.deepEqual(toOccurredAtBounds(undefined), { occurred_at_gte: undefined, occurred_at_lt: undefined });
});
