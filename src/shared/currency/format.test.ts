import assert from 'node:assert/strict';
import test from 'node:test';
import { currencyFractionDigits, formatAmount, formatMoney, inputPrecision, rememberCurrencyDigits } from './format.ts';

test('decimal places follow the ISO 4217 currency', () => {
  assert.equal(currencyFractionDigits('EUR'), 2);
  assert.equal(currencyFractionDigits('VND'), 0);
  assert.equal(currencyFractionDigits('JPY'), 0);
  assert.equal(formatAmount(1234.5, 'EUR', 'en-US'), '1,234.50');
  assert.equal(formatAmount(25000000, 'VND', 'en-US'), '25,000,000');
  assert.equal(inputPrecision('VND'), 0);
  assert.equal(inputPrecision(undefined), 2);
});

test('the admin-managed list overrides the browser default', () => {
  rememberCurrencyDigits([{ code: 'XTS', minor_units: 0 }]);
  assert.equal(currencyFractionDigits('XTS'), 0);
  assert.match(formatMoney(12, 'XTS'), /^XTS 12$/);
});

test('an unknown code falls back to two decimals', () => {
  assert.equal(currencyFractionDigits('ZZZ'), 2);
});
