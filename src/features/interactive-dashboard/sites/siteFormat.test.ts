import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alarmLabel, compareSites, initialFloor, parseCoordinates, powerLabel, rackSpaceLabel, siteTime,
} from './siteFormat.ts';
import { makeFloor, makeSite } from './testSites.ts';

test('sites are listed worst first', () => {
  const sites = [
    makeSite({ name: 'Quiet', level: 'unknown' }),
    makeSite({ name: 'Fine', level: 'ok' }),
    makeSite({ name: 'One', level: 'critical', critical_room_count: 1 }),
    makeSite({ name: 'Warm', level: 'warning' }),
    makeSite({ name: 'Two', level: 'critical', critical_room_count: 2 }),
  ];
  assert.deepEqual(sites.sort(compareSites).map((site) => site.name), ['Two', 'One', 'Warm', 'Fine', 'Quiet']);
});

test('coordinates are read as people copy them from a map app', () => {
  assert.deepEqual(parseCoordinates('10.7769, 106.7009'), { latitude: 10.7769, longitude: 106.7009 });
  assert.deepEqual(parseCoordinates(' (-33.86 151.2) '), { latitude: -33.86, longitude: 151.2 });
  assert.deepEqual(parseCoordinates('0, 0'), { latitude: 0, longitude: 0 });
  for (const text of ['', '10.7', '106.7, 10.7, 3', '91, 0', '0, 181', 'Hanoi', '10,5', '10,5, 106,7']) {
    assert.equal(parseCoordinates(text), null, text);
  }
});

test('capacity says what is not known instead of showing zero', () => {
  assert.equal(powerLabel({ power_w: 94_300, power_capacity_w: 160_000, power_usage_percent: 58.9 }), '94.3 of 160 kW');
  // Two of the three rooms have only one of the two: 13 of 20 is not the 40% the backend reports.
  assert.equal(
    powerLabel({ power_w: 13_000, power_capacity_w: 20_000, power_usage_percent: 40 }),
    '13.0 kW measured, 20.0 kW rated',
  );
  assert.equal(powerLabel({ power_w: null, power_capacity_w: 160_000, power_usage_percent: null }), 'No reading, 160 kW rated');
  assert.equal(powerLabel({ power_w: 500, power_capacity_w: null, power_usage_percent: null }), '0.5 kW');
  assert.equal(powerLabel({ power_w: null, power_capacity_w: null, power_usage_percent: null }), 'No reading');
  assert.equal(rackSpaceLabel({ rack_units_total: 84, rack_units_used: 4 }), '80 U free of 84 U');
});

test('the alarm line covers alarms, silence and empty buildings', () => {
  assert.equal(
    alarmLabel(makeSite({ level: 'critical', room_count: 4, critical_room_count: 1, warning_room_count: 2 })),
    '1 room critical, 2 rooms with a warning',
  );
  assert.equal(alarmLabel(makeSite({ level: 'ok', room_count: 3, unknown_room_count: 1 })), 'No alarms, 1 room without sensors');
  assert.equal(alarmLabel(makeSite({ level: 'unknown', room_count: 2, unknown_room_count: 2 })), 'No sensors reporting');
  assert.equal(alarmLabel(makeSite({ level: 'unknown', room_count: 0 })), 'No rooms yet');
});

test('local time follows the site, not the reader', () => {
  const now = new Date('2026-12-23T08:05:00Z');
  assert.equal(siteTime('Asia/Ho_Chi_Minh', now), '15:05');
  assert.equal(siteTime(null, now), null);
  assert.equal(siteTime('Not/AZone', now), null);
});

test('the building opens on the floor asked for, else the worst', () => {
  const floors = [makeFloor(3, 'ok', [1]), makeFloor(2, 'warning', [2]), makeFloor(1, 'warning', [3]), makeFloor(null, 'unknown', [4])];
  assert.equal(initialFloor(floors, '1', null), floors[2]);
  assert.equal(initialFloor(floors, null, 4), floors[3]);
  assert.equal(initialFloor(floors, 'gone', null), floors[1]);
  assert.equal(initialFloor([], null, null), null);
});
