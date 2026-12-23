import assert from 'node:assert/strict';
import test from 'node:test';
import { findPlace } from './findPlace.ts';
import type { CityLabel, CountryLabel } from './mapTiles.ts';

const cities: CityLabel[] = [
  ['TP. Hồ Chí Minh', 796, 426, 4, 0],
  ['Birmingham', 258, 340, 4, 0],
  ['Birmingham', 494, 296, 4, 0],
];
const countries: CountryLabel[] = [['Vietnam', 800, 415, 3, 7], ['United Kingdom', 495, 290, 3, 7]];
const find = (city: string, country: string) => findPlace({ cities, countries }, city, country);

test('finds a city however its name is written', () => {
  assert.deepEqual(find('Ho Chi Minh City', 'Vietnam'), { point: { x: 796, y: 426 }, isCity: true });
  assert.deepEqual(find('ho chi minh', ''), { point: { x: 796, y: 426 }, isCity: true });
});

test('takes the city in the country that was named', () => {
  assert.equal(find('Birmingham', 'United Kingdom')?.point.x, 494);
});

test('falls back to the country, and to nothing', () => {
  assert.deepEqual(find('Phu Ly', 'Vietnam'), { point: { x: 800, y: 415 }, isCity: false });
  assert.deepEqual(find('', 'Vietnam'), { point: { x: 800, y: 415 }, isCity: false });
  assert.equal(find('Phu Ly', 'Atlantis'), null);
});
