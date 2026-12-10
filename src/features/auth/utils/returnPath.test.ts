import assert from 'node:assert/strict';
import test from 'node:test';
import { sanitizeReturnPath } from './returnPath.ts';

test('sanitizeReturnPath allows internal routes and blocks root, login, and protocol-relative URLs', () => {
  assert.equal(sanitizeReturnPath('/booking-calendar?bench_ids=1'), '/booking-calendar?bench_ids=1');
  assert.equal(sanitizeReturnPath('/service-desk/TKT-12#comments'), '/service-desk/TKT-12#comments');
  assert.equal(sanitizeReturnPath('/'), '/dashboard');
  assert.equal(sanitizeReturnPath('/login'), '/dashboard');
  assert.equal(sanitizeReturnPath('//evil.example/phish'), '/dashboard');
  assert.equal(sanitizeReturnPath('/\\evil.example'), '/dashboard');
  assert.equal(sanitizeReturnPath('https://evil.example'), '/dashboard');
  assert.equal(sanitizeReturnPath(null), '/dashboard');
});
