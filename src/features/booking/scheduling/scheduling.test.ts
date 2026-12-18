import assert from 'node:assert/strict';
import test from 'node:test';
import {
  apiErrorCode,
  buildSeriesRule,
  describeLimits,
  describeRepeat,
  isBookingLimitError,
  isoWeekday,
  mapBookingLimits,
  mapBookingSeries,
  mapCalendarFeed,
  mapCancelledCount,
  mapSeriesCheck,
  repeatProblem,
  type RepeatValues,
} from './scheduling.ts';

const repeat = (patch: Partial<RepeatValues> = {}): RepeatValues => ({
  enabled: true,
  weekdays: [],
  intervalWeeks: 1,
  end: 'count',
  count: 4,
  ...patch,
});

// Tuesday 2027-01-05 09:00 to 12:00 local time.
const start = new Date(2027, 0, 5, 9, 0);
const end = new Date(2027, 0, 5, 12, 0);

test('isoWeekday maps Sunday to 7', () => {
  assert.equal(isoWeekday(new Date(2027, 0, 3)), 7);
  assert.equal(isoWeekday(start), 2);
});

test('a series rule uses the first booking for the date, times and default weekday', () => {
  const rule = buildSeriesRule({ benchId: 3, projectId: 4, reason: 'Course', startsAt: start, endsAt: end, repeat: repeat() });
  assert.deepEqual(rule, {
    bench_id: 3,
    project_id: 4,
    reason: 'Course',
    weekdays: [2],
    interval_weeks: 1,
    start_date: '2027-01-05',
    start_time: '09:00',
    end_time: '12:00',
    count: 4,
  });
  const until = buildSeriesRule({
    benchId: 3,
    projectId: 4,
    reason: 'x',
    startsAt: start,
    endsAt: end,
    repeat: repeat({ weekdays: [4, 2], intervalWeeks: 2, end: 'until', until: '2027-03-01' }),
  });
  assert.deepEqual([until.weekdays, until.interval_weeks, until.end_date, until.count], [[2, 4], 2, '2027-03-01', undefined]);
});

test('repeat problems mirror the server rules', () => {
  assert.equal(repeatProblem(start, end, repeat({ enabled: false, count: 0 })), null);
  assert.equal(repeatProblem(start, end, repeat()), null);
  assert.match(repeatProblem(start, new Date(2027, 0, 6, 1), repeat()) ?? '', /same day/);
  assert.match(repeatProblem(start, end, repeat({ count: 101 })) ?? '', /1 to 100/);
  assert.match(repeatProblem(start, end, repeat({ end: 'until' })) ?? '', /last date/);
  assert.match(repeatProblem(start, end, repeat({ end: 'until', until: '2027-08-01' })) ?? '', /183 days/);
});

test('describeRepeat reads like a sentence', () => {
  assert.equal(describeRepeat(repeat({ weekdays: [4, 2] }), 2), 'Every week on Tue, Thu, 4 times');
  assert.equal(describeRepeat(repeat({ intervalWeeks: 2, end: 'until', until: '2027-02-01' }), 2), 'Every 2 weeks on Tue, until 2027-02-01');
});

test('series check, created series and cancel results map from the envelopes', () => {
  const check = mapSeriesCheck({
    data: {
      results: [
        { starts_at: 'a', ends_at: 'b', is_bookable: true, problems: [] },
        { starts_at: 'c', ends_at: 'd', is_bookable: false, problems: [{ code: 'bench_booking_conflict', message: 'Busy' }] },
      ],
      can_book_all: false,
    },
  });
  assert.deepEqual(check.occurrences.map((o) => [o.isBookable, o.problem]), [[true, null], [false, 'Busy']]);
  assert.equal(check.canBookAll, false);

  const series = mapBookingSeries({ data: { id: 9, occurrences: [{ id: 1 }, { id: 2 }], skipped: [{ starts_at: 'x', problems: [{ message: 'Busy' }] }] } });
  assert.deepEqual(series, { id: 9, occurrenceIds: [1, 2], skipped: [{ startsAt: 'x', problem: 'Busy' }] });
  assert.equal(mapCancelledCount({ data: { cancelled: [{}, {}, {}] } }), 3);
});

test('the calendar feed URL is kept only when the server sends one', () => {
  assert.deepEqual(mapCalendarFeed({ data: { is_enabled: true, created_at: '2027-01-01T00:00:00Z', url: null } }), {
    isEnabled: true,
    createdAt: '2027-01-01T00:00:00Z',
    url: null,
  });
  assert.equal(mapCalendarFeed({ data: { is_enabled: true, url: 'https://x/api/calendar/bench-bookings/t.ics' } }).url, 'https://x/api/calendar/bench-bookings/t.ics');
});

test('a limit refusal is told apart from a busy bench', () => {
  const limit = { status: 409, data: { error: { code: 'booking_limit_exceeded', message: 'Limit' } } };
  const busy = { status: 409, data: { error: { code: 'bench_booking_conflict', message: 'Busy' } } };
  assert.equal(isBookingLimitError(limit), true);
  assert.equal(isBookingLimitError(busy), false);
  assert.equal(apiErrorCode(new Error('x')), null);
});

test('limits read from the policy and describe only what is set', () => {
  const none = mapBookingLimits({ data: { max_horizon_days: null, max_active_bookings: null, max_hours_per_week: null } });
  assert.equal(describeLimits(none), null);
  const some = mapBookingLimits({ data: { max_horizon_days: 30, max_active_bookings: 3, max_hours_per_week: null, has_bench_type_limits: true } });
  assert.equal(describeLimits(some), 'Fair-use limits: up to 3 upcoming bookings, at most 30 days ahead. Some bench types have their own limits.');
});
