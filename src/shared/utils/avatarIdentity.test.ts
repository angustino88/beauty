import test from 'node:test';
import assert from 'node:assert/strict';
import { avatarInitials, avatarTone } from './avatarIdentity.ts';

test('avatarInitials uses first and last word and ignores bracketed suffixes', () => {
  assert.equal(avatarInitials('Huynh Thai An (MS/EEC32-XC)'), 'HA');
  assert.equal(avatarInitials('Alex Chen'), 'AC');
  assert.equal(avatarInitials('Mai [contractor]'), 'MA');
  assert.equal(avatarInitials('', 'alex.chen@bosch.com'), 'AC');
  assert.equal(avatarInitials('', 'nguyen_van'), 'NV');
  assert.equal(avatarInitials('Đặng Văn Lâm'), 'ĐL');
  assert.equal(avatarInitials('(MS/EEC32-XC)', ''), '?');
  assert.equal(avatarInitials(null, null), '?');
});

test('avatarTone is stable for the same seed', () => {
  assert.equal(avatarTone('alex'), avatarTone('alex'));
});
