import dayjs from 'dayjs';
import { useCallback, useRef, useState } from 'react';
import type { EventInput } from '@fullcalendar/core';
import { useLazyGetBenchBookingsQuery, useLazyGetBenchDowntimesQuery } from '../api';
import { useAuthState } from '@/features/auth/hooks/useAuthState';
import { benchColor } from '../utils/benchColors';
import { actualEnd, isOnSchedule } from '../utils/bookingTimes';
import { mergeBenchDowntimes } from '../mapper';
import { scheduleStateOf, type LoadOutcome, type ScheduleState } from '../utils/scheduleState';

const CALENDAR_DATETIME_FORMAT = 'YYYY-MM-DDTHH:mm:ss';
/** The most benches the server answers downtime for in one request. */
const DOWNTIME_BENCHES = 20;

const outcomeOf = (result: PromiseSettledResult<{ complete: boolean }>): LoadOutcome =>
  result.status === 'rejected' ? 'failed' : result.value.complete ? 'complete' : 'truncated';

export function useBookingCalendarEvents() {
  const { id: myUserId } = useAuthState();
  const [bookingEvents, setBookingEvents] = useState<EventInput[]>([]);
  const [fetchBookings, { isFetching: isFetchingBookings }] = useLazyGetBenchBookingsQuery();
  const [fetchDowntimes, { isFetching: isFetchingDowntimes }] = useLazyGetBenchDowntimesQuery();
  const [scheduleState, setScheduleState] = useState<ScheduleState>('pending');
  const lastFetchSeqRef = useRef(0);

  const fetchEvents = useCallback(
    (
      benchIds: number[],
      dateRange?: { start: string; end: string },
      /** `fresh`: ask the server again instead of reusing cached pages (the Refresh button). */
      options?: { fresh?: boolean },
    ) => {
      const preferCache = !options?.fresh;
      setScheduleState('pending');
      const fetchSeq = ++lastFetchSeqRef.current;
      if (!benchIds || benchIds.length === 0) {
        setBookingEvents([]);
        return;
      }
      // The calendar reports its period once it is on screen, and asks again then.
      if (!dateRange) return;
      const { start, end } = dateRange;

      // The list filters on one bench per request, so each visible bench is fetched separately.
      const bookingsPromise = Promise.all(
        benchIds.map((benchId) =>
          fetchBookings(
            {
              view_side: 'booking_calendar',
              bench_id: [benchId],
              page_size: 100,
              ends_at_gte: start,
              starts_at_lt: end,
            },
            preferCache,
          ).unwrap(),
        ),
      ).then((pages) => ({
        data: pages.flatMap((page) => page.data),
        complete: pages.every(page => page.total_count <= page.data.length),
      }));

      // The server matches each window to the benches it covers: their own, their station's and their room's.
      const benchGroups = Array.from({ length: Math.ceil(benchIds.length / DOWNTIME_BENCHES) }, (_, index) =>
        benchIds.slice(index * DOWNTIME_BENCHES, (index + 1) * DOWNTIME_BENCHES));
      const downtimesPromise = Promise.all(
        benchGroups.map((group) => fetchDowntimes({ benchIds: group, start, end }, preferCache).unwrap()),
      ).then(mergeBenchDowntimes);

      void Promise.allSettled([bookingsPromise, downtimesPromise]).then(
        ([bookingsRes, downtimesRes]) => {
          if (fetchSeq !== lastFetchSeqRef.current) return;

          const bookings =
            bookingsRes.status === 'fulfilled' ? bookingsRes.value.data : [];
          const downtimes =
            downtimesRes.status === 'fulfilled' ? downtimesRes.value.downtimes : [];

          const mappedBookings: EventInput[] = bookings.flatMap((booking) => {
            // A cancelled, expired or rejected booking freed its slot: it is not on the schedule.
            if (!isOnSchedule(booking)) return [];
            const startStr = booking.starts_at;
            // A booking completed early shows the time it really held the bench.
            const endStr = booking.ends_at ? actualEnd(booking) : '';
            if (!startStr || !endStr) return [];

            // Colour only says whose booking it is; a coordinator's edit rights do not make others' bookings "mine".
            const isMine = myUserId !== null && booking.creator?.id === myUserId;

            const diffHours = dayjs(endStr).diff(dayjs(startStr), 'hours');
            const projectName = booking.project?.name || 'Unknown project';
            const reason = booking.reason || '';

            return [
              {
                id: booking.id.toString(),
                creator: booking.creator?.display_name || booking.creator?.username || 'Unknown',
                creatorUsername: booking.creator?.username || undefined,
                title: `${projectName}${reason ? ` - ${reason}` : ''}`,
                start: startStr,
                releasedAt: endStr,
                end:
                  diffHours >= 23
                    ? dayjs(endStr).add(1, 'day').format(CALENDAR_DATETIME_FORMAT)
                    : endStr,
                // The event title is the project and reason; the bench and computer are in the detail popover.
                classNames: ['lm-event', isMine ? 'lm-event-mine' : 'lm-event-other'],
                allDay: diffHours >= 23,
                stick: true,
                booking,
                // With several benches on screen, each booking carries its bench's colour and SKU.
                benchColor: benchIds.length > 1 ? benchColor(benchIds, booking.bench?.id) : undefined,
                benchSku: benchIds.length > 1 ? booking.bench?.sku || booking.bench?.name : undefined,
              },
            ];
          });

          const mappedDowntimes: EventInput[] = downtimes.map((downtime) => ({
            id: `downtime-${downtime.id}`,
            title: downtime.condition.label,
            start: downtime.starts_at,
            // Without a known end it runs on past what is on screen.
            end: downtime.ends_at ?? dayjs(end).add(1, 'day').format(CALENDAR_DATETIME_FORMAT),
            classNames: [
              'lm-event',
              'lm-event-downtime',
              downtime.condition.value === 'out_of_service' ? 'lm-event-downtime-oos' : 'lm-event-downtime-maint',
            ],
            allDay: false,
            editable: false,
            extendedProps: {
              isDowntime: true,
              benchIds: downtime.bench_ids,
              downtimeId: downtime.id,
              condition: downtime.condition.label,
              conditionValue: downtime.condition.value,
              reason: downtime.reason.label,
              openEnded: !downtime.ends_at,
              scope: downtime.scope.value,
              labOperatorsMayBook: downtime.booking_access.value === 'lab_operators',
            },
          }));

          setBookingEvents([...mappedBookings, ...mappedDowntimes]);
          // A truncated or failed request must never turn missing events into open time.
          setScheduleState(scheduleStateOf(outcomeOf(bookingsRes), outcomeOf(downtimesRes)));
        },
      );
    },
    [fetchBookings, fetchDowntimes, myUserId],
  );

  return {
    scheduleState,
    bookingEvents,
    isFetching: isFetchingBookings || isFetchingDowntimes,
    fetchEvents,
  };
}
