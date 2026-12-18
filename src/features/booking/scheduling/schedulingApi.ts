import { baseApi } from '@/shared/lib/api';
import {
  mapBookingLimits,
  mapBookingSeries,
  mapCalendarFeed,
  mapCancelledCount,
  mapSeriesCheck,
  type BookingLimits,
  type BookingSeries,
  type CalendarFeedState,
  type SeriesCheck,
  type SeriesRuleRequest,
} from './scheduling';

const BOOKINGS = { type: 'Booking' as const, id: 'LIST' };
const FEED = { type: 'Booking' as const, id: 'CALENDAR_FEED' };

export const schedulingApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getBookingLimits: build.query<BookingLimits, void>({
      query: () => ({ url: '/api/labs/bench-bookings/policy' }),
      transformResponse: mapBookingLimits,
    }),
    checkBookingSeries: build.mutation<SeriesCheck, SeriesRuleRequest>({
      query: (body) => ({ url: '/api/labs/bench-booking-series/actions/check', method: 'POST', body }),
      transformResponse: mapSeriesCheck,
    }),
    createBookingSeries: build.mutation<BookingSeries, { body: SeriesRuleRequest; idempotencyKey: string }>({
      query: ({ body, idempotencyKey }) => ({
        url: '/api/labs/bench-booking-series',
        method: 'POST',
        body,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
      transformResponse: mapBookingSeries,
      invalidatesTags: [BOOKINGS],
    }),
    cancelBookingSeries: build.mutation<number, { seriesId: number; fromBookingId?: number; reason?: string }>({
      query: ({ seriesId, fromBookingId, reason }) => ({
        url: `/api/labs/bench-booking-series/${seriesId}/actions/cancel`,
        method: 'POST',
        body: {
          ...(fromBookingId ? { from_booking_id: fromBookingId } : {}),
          reason: reason || 'Series cancelled by user',
        },
      }),
      transformResponse: mapCancelledCount,
      invalidatesTags: [BOOKINGS, { type: 'Booking' as const }],
    }),
    getCalendarFeed: build.query<CalendarFeedState, void>({
      query: () => ({ url: '/api/labs/bench-bookings/calendar-feed' }),
      transformResponse: mapCalendarFeed,
      providesTags: [FEED],
    }),
    resetCalendarFeed: build.mutation<CalendarFeedState, void>({
      query: () => ({ url: '/api/labs/bench-bookings/calendar-feed/actions/reset', method: 'POST' }),
      transformResponse: mapCalendarFeed,
      invalidatesTags: [FEED],
    }),
    disableCalendarFeed: build.mutation<CalendarFeedState, void>({
      query: () => ({ url: '/api/labs/bench-bookings/calendar-feed/actions/disable', method: 'POST' }),
      transformResponse: mapCalendarFeed,
      invalidatesTags: [FEED],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetBookingLimitsQuery,
  useCheckBookingSeriesMutation,
  useCreateBookingSeriesMutation,
  useCancelBookingSeriesMutation,
  useGetCalendarFeedQuery,
  useResetCalendarFeedMutation,
  useDisableCalendarFeedMutation,
} = schedulingApi;
