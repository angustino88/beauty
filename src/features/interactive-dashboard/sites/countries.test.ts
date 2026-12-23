import assert from 'node:assert/strict';
import test from 'node:test';
import { TIMEZONES, countryCode, onlyTimezone, placeKey } from './countries.ts';

test('finds the code of a country by its name', () => {
  assert.equal(countryCode('Vietnam'), 'VN'); // not VD, the withdrawn code of North Vietnam
  assert.equal(countryCode(' germany '), 'DE');
  assert.equal(countryCode('Atlantis'), null);
});

test('offers a time zone only where there is no choice', () => {
  assert.equal(onlyTimezone('Vietnam'), 'Asia/Ho_Chi_Minh');
  assert.equal(onlyTimezone('United States'), null);
  assert.equal(onlyTimezone('Atlantis'), null);
  assert.ok(TIMEZONES.some(({ value }) => value === 'Asia/Ho_Chi_Minh'));
});

test('compares places without accents, spaces and capitals', () => {
  assert.equal(placeKey('Đà Nẵng'), placeKey('da nang'));
  assert.notEqual(placeKey('Hue'), placeKey('Hanoi'));
});
