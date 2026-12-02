import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SEASONS,
  isDateInRange,
  parseSeasonPreference,
  resolveSeason,
  resolveSeasonWithPriority,
  seasonForDate,
} from './seasons.ts';

test('exact lunar celebrations overlay base seasons cleanly across the full year', () => {
  // New Year wraps across Dec 28 -> Jan 5
  assert.equal(seasonForDate(new Date(2026, 11, 29))?.id, 'new-year');
  assert.equal(seasonForDate(new Date(2026, 0, 1))?.id, 'new-year');
  assert.equal(seasonForDate(new Date(2026, 0, 5))?.id, 'new-year');

  // Mid-January 2026 falls back to serene Winter (before 2026 Tết on Feb 17)
  assert.equal(seasonForDate(new Date(2026, 0, 15))?.id, 'winter');

  // 2026 Tết is Feb 17 -> active Feb 7 .. Feb 24
  assert.equal(seasonForDate(new Date(2026, 1, 10))?.id, 'tet');
  assert.equal(seasonForDate(new Date(2026, 1, 17))?.id, 'tet');
  assert.equal(seasonForDate(new Date(2026, 1, 26))?.id, 'winter');

  // 2025 Tết was Jan 29 -> active Jan 19 .. Feb 5
  assert.equal(seasonForDate(new Date(2025, 0, 29))?.id, 'tet');
  assert.equal(seasonForDate(new Date(2025, 1, 17))?.id, 'winter');

  // Natural seasons
  assert.equal(seasonForDate(new Date(2026, 3, 15))?.id, 'spring');
  assert.equal(seasonForDate(new Date(2026, 6, 15))?.id, 'summer');
  assert.equal(seasonForDate(new Date(2026, 8, 5))?.id, 'autumn');

  // 2026 Mid-Autumn is Sep 25 -> active Sep 15 .. Sep 27
  assert.equal(seasonForDate(new Date(2026, 8, 25))?.id, 'mid-autumn');
  assert.equal(seasonForDate(new Date(2026, 9, 10))?.id, 'autumn');

  // Halloween Oct 24 .. Nov 1, then Golden Autumn, then Christmas Dec 1 .. Dec 27
  assert.equal(seasonForDate(new Date(2026, 9, 31))?.id, 'halloween');
  assert.equal(seasonForDate(new Date(2026, 10, 14))?.id, 'autumn');
  assert.equal(seasonForDate(new Date(2026, 11, 24))?.id, 'christmas');
});

test('isDateInRange supports both same-year and year-wrapping ranges', () => {
  assert.equal(isDateInRange(new Date(2026, 11, 28), [12, 28], [1, 5]), true);
  assert.equal(isDateInRange(new Date(2026, 0, 3), [12, 28], [1, 5]), true);
  assert.equal(isDateInRange(new Date(2026, 0, 6), [12, 28], [1, 5]), false);
  assert.equal(isDateInRange(new Date(2026, 11, 27), [12, 28], [1, 5]), false);
});

test('an override pins or disables the season; unknown values follow the date', () => {
  const autumnDay = new Date(2026, 10, 14);
  assert.equal(resolveSeason(autumnDay, 'new-year')?.id, 'new-year');
  assert.equal(resolveSeason(autumnDay, 'tet')?.id, 'tet');
  assert.equal(resolveSeason(autumnDay, ' Spring ')?.id, 'spring');
  assert.equal(resolveSeason(autumnDay, ' Summer ')?.id, 'summer');
  assert.equal(resolveSeason(autumnDay, 'winter')?.id, 'winter');
  assert.equal(resolveSeason(autumnDay, 'halloween')?.id, 'halloween');
  assert.equal(resolveSeason(autumnDay, ' Christmas ')?.id, 'christmas');
  assert.equal(resolveSeason(new Date(2026, 11, 24), 'none'), null);
  assert.equal(resolveSeason(new Date(2026, 11, 24), 'off'), null);
  assert.equal(resolveSeason(new Date(2026, 11, 24), 'auto')?.id, 'christmas');
  assert.equal(resolveSeason(autumnDay, undefined)?.id, 'autumn');
});

test('priority resolution applies query > stored > env > calendar', () => {
  const autumnDay = new Date(2026, 10, 14);
  const december = new Date(2026, 11, 24);

  assert.equal(
    resolveSeasonWithPriority(december, { query: 'spring', stored: 'tet', env: 'mid-autumn' })?.id,
    'spring',
  );
  assert.equal(
    resolveSeasonWithPriority(december, { query: 'none', stored: 'tet', env: 'christmas' }),
    null,
  );
  assert.equal(
    resolveSeasonWithPriority(december, { query: 'auto', stored: 'halloween', env: 'summer' })?.id,
    'halloween',
  );
  assert.equal(
    resolveSeasonWithPriority(autumnDay, { query: null, stored: 'auto', env: 'winter' })?.id,
    'winter',
  );
  assert.equal(
    resolveSeasonWithPriority(december, { query: null, stored: 'auto', env: null })?.id,
    'christmas',
  );
});

test('parseSeasonPreference normalizes valid values and rejects unknown input', () => {
  assert.equal(parseSeasonPreference('  TET '), 'tet');
  assert.equal(parseSeasonPreference('new-year'), 'new-year');
  assert.equal(parseSeasonPreference('Winter'), 'winter');
  assert.equal(parseSeasonPreference('Halloween'), 'halloween');
  assert.equal(parseSeasonPreference('off'), 'none');
  assert.equal(parseSeasonPreference('AUTO'), 'auto');
  assert.equal(parseSeasonPreference('unknown-season'), null);
  assert.equal(parseSeasonPreference(''), null);
});

test('catalog contains 4 base seasons and 5 celebrations with unique ids and valid metadata', () => {
  const ids = new Set(SEASONS.map((s) => s.id));
  assert.equal(ids.size, SEASONS.length);
  assert.equal(SEASONS.filter((s) => s.category === 'season').length, 4);
  assert.equal(SEASONS.filter((s) => s.category === 'celebration').length, 5);
  for (const season of SEASONS) {
    assert.ok(season.label.length > 0);
    assert.ok(season.name.length > 0);
    assert.ok(season.tagline.length > 0);
    assert.match(season.accent, /^#[0-9a-f]{6}$/i);
  }
});
