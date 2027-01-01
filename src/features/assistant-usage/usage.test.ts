import test from 'node:test';
import assert from 'node:assert/strict';
import { chartRows, formatSeconds, formatUsd, hasUsage, spendToday, unanswered, userName } from './usage.ts';
import type { UsageDay } from './types.ts';

const day = (over: Partial<UsageDay> = {}): UsageDay => ({
  date: '2026-12-31', turns: 0, input_tokens: 0, cache_read_tokens: 0, cache_write_tokens: 0, output_tokens: 0, total_tokens: 0,
  cost_usd: 0, p50_latency_ms: 0, p95_latency_ms: 0, errors: 0, turn_limited: 0, budget_blocked: 0, ...over,
});

test('small costs keep their digits', () => {
  assert.deepEqual([0, 0.00001, 0.00042, 0.0123, 0.02, 0.5, 3.456, 1234.5].map(formatUsd),
    ['$0', '<$0.0001', '$0.0004', '$0.012', '$0.020', '$0.50', '$3.46', '$1,234.50']);
});

test('an unmeasured answer time is a dash, not zero', () => {
  assert.equal(formatSeconds(0), '–');
  assert.equal(formatSeconds(2340), '2.3 s');
});

test('charts run from the oldest day and lose no token', () => {
  const days = [
    day({ date: '2026-12-31', input_tokens: 10, cache_write_tokens: 5, cache_read_tokens: 80, output_tokens: 7, total_tokens: 102 }),
    day({ date: '2026-12-30' }),
  ];
  const rows = chartRows(days);
  assert.deepEqual(rows.map(({ date }) => date), ['2026-12-30', '2026-12-31']);
  assert.equal(rows[1].newInput, 15);
  assert.equal(rows[1].newInput + rows[1].cachedInput + rows[1].output, days[0].total_tokens);
  assert.equal(days[0].date, '2026-12-31'); // the report itself is not reordered
});

test('a day when everyone was over the limit still counts as use', () => {
  assert.equal(hasUsage(day()), false);
  assert.equal(hasUsage(day({ budget_blocked: 2 })), true);
  assert.equal(unanswered(day({ errors: 1, turn_limited: 2, budget_blocked: 3 })), 6);
});

test('spend warns before the limit and never passes 100%', () => {
  assert.equal(spendToday(5, 0), null);
  assert.deepEqual(spendToday(2, 20), { percent: 10, tone: 'primary' });
  assert.deepEqual(spendToday(16, 20), { percent: 80, tone: 'warning' });
  assert.deepEqual(spendToday(25, 20), { percent: 100, tone: 'danger' });
});

test('a user without a stored name is still told apart', () => {
  assert.equal(userName({ user_id: 5, name: null, tokens: 1, turns: 1, cost_usd: 0 }), 'User 5');
});
