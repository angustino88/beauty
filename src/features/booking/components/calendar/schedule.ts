import type { EventInput } from '@fullcalendar/core';
import dayjs from 'dayjs';

/** Treat bookings as half-open intervals, including ones hidden by the owner filter. */
export function benchSchedule(events: EventInput[], id: number) {
  return events.flatMap((event): EventInput[] => {
    if (event.extendedProps?.isDowntime) {
      return event.extendedProps.benchIds.includes(id) ? [event] : [];
    }
    const booking = event.booking;
    if (booking?.bench?.id !== id) return [];
    return [
      {
        ...event,
        allDay: false,
        benchSku: undefined,
        benchColor: undefined,
        end: event.releasedAt ?? event.end,
      },
    ];
  });
}

export function openings(events: EventInput[], start: string, end: string, now = Date.now()): EventInput[] {
  const result: EventInput[] = [];
  let cursor = Math.max(now, dayjs(start).valueOf());
  const limit = dayjs(end).valueOf();
  function addGap(until: number) {
    if (until - cursor >= 10 * 60_000) {
      result.push({
        start: new Date(cursor),
        end: new Date(until),
        display: 'background',
        classNames: ['lm-opening'],
        allDay: false,
      });
    }
  }
  const windows = events
    .map((e) => [dayjs(String(e.start)).valueOf(), dayjs(String(e.end)).valueOf()])
    .sort(([a], [b]) => a - b);
  for (const [from, to] of windows) {
    if (from >= limit) break;
    addGap(from);
    cursor = Math.max(cursor, to);
  }
  addGap(limit);
  return result;
}
