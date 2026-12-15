import assert from 'node:assert/strict';
import test from 'node:test';
import { formatDate, formatDateTime, formatTime } from './formatDate.ts';

test('formatDateTime, formatDate, and formatTime return fallback for empty or invalid values', () => {
  assert.equal(formatDateTime(null), '–');
  assert.equal(formatDateTime(undefined), '–');
  assert.equal(formatDateTime(''), '–');
  assert.equal(formatDateTime('not-a-date', 'N/A'), 'N/A');
  assert.equal(formatDate(null), '–');
  assert.equal(formatTime('invalid'), '–');
});

test('formatDateTime, formatDate, and formatTime produce consistent formatted strings', () => {
  const sample = '2026-05-14T09:30:00';
  assert.equal(formatDate(sample), '14 May 2026');
  assert.equal(formatTime(sample), '09:30');
  assert.equal(formatDateTime(sample), '14 May 2026, 09:30');
});
