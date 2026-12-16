import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRateTable, convertAmount, sumInCurrency } from './convert.ts';

const rates = buildRateTable([
  { code: 'EUR', exchange_rate: 1 },
  { code: 'USD', exchange_rate: 1.1 },
  { code: 'VND', exchange_rate: 27500 },
  { code: 'CHF', exchange_rate: null },
]);

test('converts through the default currency', () => {
  assert.equal(convertAmount(100, 'EUR', 'VND', rates), 2750000);
  assert.ok(Math.abs((convertAmount(110, 'USD', 'EUR', rates) ?? 0) - 100) < 1e-9);
  assert.equal(convertAmount(5, 'VND', 'VND', rates), 5);
});

test('a currency without a rate is not converted', () => {
  assert.equal(convertAmount(10, 'CHF', 'EUR', rates), null);
  const sum = sumInCurrency(
    [
      { amount: 100, currency: 'EUR' },
      { amount: 27500, currency: 'VND' },
      { amount: 5, currency: 'CHF' },
    ],
    'EUR',
    rates,
  );
  assert.equal(sum.total, 101);
  assert.equal(sum.complete, false);
  assert.deepEqual(sum.unconverted, ['CHF']);
});
