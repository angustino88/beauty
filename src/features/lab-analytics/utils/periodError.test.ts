import test from 'node:test';
import assert from 'node:assert/strict';
import { getPeriodError } from './periodError.ts';

const refused = (field: string, message: string) => ({
  status: 400,
  data: {
    error: {
      code: 'validation_failed',
      message: 'One or more fields are invalid.',
      details: [{ field, code: 'invalid_range', message }],
      request_id: 'r1',
    },
  },
});

test('a refused period gives the reason the server sent', () => {
  const reason = 'The window may cover at most 1830 days.';
  assert.equal(getPeriodError(refused('starts_at_lt', reason)), reason);
  assert.equal(getPeriodError(refused('ends_at_gte', reason)), reason);
});

test('any other failure is not about the period, so the card keeps its general alert and Retry', () => {
  assert.equal(getPeriodError(refused('top', 'A valid integer is required.')), undefined);
  assert.equal(getPeriodError({ status: 500, data: { error: { code: 'internal_error', message: 'x', details: [] } } }), undefined);
  assert.equal(getPeriodError({ status: 'FETCH_ERROR', error: 'TypeError: Failed to fetch' }), undefined);
  assert.equal(getPeriodError(undefined), undefined);
});

test('technical text from the server is never shown', () => {
  assert.equal(getPeriodError(refused('starts_at_lt', 'psycopg.errors.DatetimeFieldOverflow')), undefined);
});
