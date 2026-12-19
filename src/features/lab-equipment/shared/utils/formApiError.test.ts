import assert from 'node:assert/strict';
import test from 'node:test';
import { parseFormApiError } from './formApiError.ts';

test('parses nested validation problem responses and exposes detail messages', () => {
  const result = parseFormApiError({
    status: 400,
    data: {
      error: {
        code: 'validation_failed',
        message: 'One or more fields are invalid.',
        details: [
          { field: 'serial_number', message: 'Serial number is already registered.' },
          { field: 'department_id', message: 'Select a valid department.' },
        ],
        request_id: 'request-123',
      },
    },
  });

  assert.deepEqual(result, {
    fieldErrors: {
      serial_number: ['Serial number is already registered.'],
      department_id: ['Select a valid department.'],
    },
    nonFieldErrors: ['One or more fields are invalid.'],
    message: 'Serial number is already registered.',
  });
});

test('uses detail-level non-field message instead of the generic envelope message', () => {
  const result = parseFormApiError({
    data: {
      error: {
        code: 'validation_failed',
        message: 'One or more fields are invalid.',
        details: [{ message: 'Equipment cannot be created for this category.' }],
      },
    },
  });

  assert.equal(result?.message, 'Equipment cannot be created for this category.');
});

test('preserves specific domain conflict message instead of structured count fields', () => {
  const result = parseFormApiError({
    status: 409,
    data: {
      error: {
        code: 'location_conflict',
        message: 'Move or detach configured benches before deleting the station.',
        details: [
          { field: 'benches_total', code: 'invalid', message: '1' },
          { field: 'benches[0]', code: 'invalid', message: 'BENCH-01 — BENCH-01' },
        ],
        request_id: 'f7637aef2f5c4026a38538b4598bbe83',
      },
    },
  });

  assert.equal(result?.message, 'Move or detach configured benches before deleting the station.');
});

test('skips metadata count fields when selecting a descriptive field error fallback', () => {
  const result = parseFormApiError({
    status: 400,
    data: {
      error: {
        code: 'validation_failed',
        message: 'One or more fields are invalid.',
        details: [
          { field: 'items_total', code: 'invalid', message: '3' },
          { field: 'sku', code: 'invalid', message: 'SKU is already in use.' },
        ],
      },
    },
  });

  assert.equal(result?.message, 'SKU is already in use.');
});

test('unwraps Error.cause and normalizes flattened scalar [0] field keys for form binding', () => {
  const apiErr = {
    status: 422,
    data: {
      error: {
        code: 'validation_failed',
        message: 'One or more fields are invalid.',
        details: [
          {
            field: 'power_capacity_w[0]',
            code: 'invalid',
            message: 'Existing allocation or requested capacity exceeds this limit.',
          },
        ],
      },
    },
  };
  const wrapped = new Error('update_room_failed', { cause: apiErr });
  const result = parseFormApiError(wrapped);

  assert.deepEqual(result?.fieldErrors, {
    power_capacity_w: ['Existing allocation or requested capacity exceeds this limit.'],
  });
  assert.equal(result?.message, 'Existing allocation or requested capacity exceeds this limit.');
});

test('formats RTK Query PARSING_ERROR HTML 404 responses cleanly instead of raw SyntaxError', () => {
  const result = parseFormApiError({
    status: 'PARSING_ERROR',
    originalStatus: 404,
    data: '<!DOCTYPE html><html><title>Page not found</title></html>',
    error: 'SyntaxError: Unexpected token \'<\', "<!DOCTYPE "... is not valid JSON',
  });

  assert.ok(result?.message?.includes('HTTP 404'));
  assert.ok(!result?.message?.includes('<!DOCTYPE'));
});

test('formats RTK Query PARSING_ERROR HTML 500 responses cleanly', () => {
  const result = parseFormApiError({
    status: 'PARSING_ERROR',
    originalStatus: 500,
    data: '<!DOCTYPE html><html>Server Error</html>',
    error: 'SyntaxError: Unexpected token \'<\'',
  });

  assert.ok(result?.message?.includes('HTTP 500'));
});
test('puts a 409 already_exists message on the field that clashed', () => {
  const result = parseFormApiError({
    status: 409,
    data: {
      error: {
        code: 'already_exists',
        message: 'A room with this SKU already exists.',
        details: [{ field: 'sku', code: 'already_exists', message: 'A room with this SKU already exists.' }],
      },
    },
  });

  assert.deepEqual(result?.fieldErrors, { sku: ['A room with this SKU already exists.'] });
  assert.equal(result?.message, 'A room with this SKU already exists.');
});

test('keeps the message of a 409 invalid_state_transition', () => {
  const result = parseFormApiError({
    status: 409,
    data: {
      error: {
        code: 'invalid_state_transition',
        message: 'A retired room cannot go back to planned.',
        details: [{ field: 'lifecycle_status', code: 'invalid_state_transition', message: 'A retired room cannot go back to planned.' }],
      },
    },
  });

  assert.equal(result?.message, 'A retired room cannot go back to planned.');
});
