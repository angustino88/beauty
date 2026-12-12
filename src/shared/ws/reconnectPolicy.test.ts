import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BASE_RECONNECT_DELAY_MS,
  MAX_RECONNECT_DELAY_MS,
  computeReconnectDelayMs,
} from './reconnectPolicy.ts';

test('computeReconnectDelayMs scales exponentially with jitter and caps at MAX_RECONNECT_DELAY_MS', () => {
  assert.equal(computeReconnectDelayMs(0, () => 0), Math.round(BASE_RECONNECT_DELAY_MS * 0.75));
  assert.equal(computeReconnectDelayMs(0, () => 0.5), BASE_RECONNECT_DELAY_MS);
  assert.equal(computeReconnectDelayMs(0, () => 1), Math.round(BASE_RECONNECT_DELAY_MS * 1.25));
  assert.equal(computeReconnectDelayMs(2, () => 0.5), 4000);
  assert.equal(computeReconnectDelayMs(20, () => 0.5), MAX_RECONNECT_DELAY_MS);
});
