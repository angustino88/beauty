import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeErrorInfo,
  reportClientError,
  reportWebVital,
  setTelemetrySink,
  type TelemetryEvent,
} from './telemetry.ts';

test('normalizeErrorInfo handles Error, string, and unknown objects safely', () => {
  const err = new Error('Boom');
  const fromError = normalizeErrorInfo(err);
  assert.equal(fromError.message, 'Boom');
  assert.ok(fromError.stack?.includes('Boom'));

  assert.deepEqual(normalizeErrorInfo('Network failed'), { message: 'Network failed' });
  assert.deepEqual(normalizeErrorInfo({ unexpected: true }), { message: 'Unknown client error' });
});

test('reportClientError and reportWebVital forward structured payloads to the registered sink', () => {
  const events: TelemetryEvent[] = [];
  setTelemetrySink((event) => events.push(event));
  try {
    reportClientError('react_error_boundary', new Error('Render crash'), 'AppLayout');
    reportWebVital('LCP', 1234.567, 'ms');

    assert.equal(events.length, 2);
    assert.equal(events[0].kind, 'react_error_boundary');
    assert.equal(events[0].message, 'Render crash');
    assert.equal(events[0].source, 'AppLayout');

    assert.equal(events[1].kind, 'web_vital');
    assert.deepEqual(events[1].metric, { name: 'LCP', value: 1234.57, unit: 'ms' });
  } finally {
    setTelemetrySink(null);
  }
});
