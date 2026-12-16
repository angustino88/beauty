import { baseApi } from "@/shared/lib/api";

export type Relation = { id: number; name: string };

export type BoardBooking = {
  id: number;
  starts_at: string;
  ends_at: string;
  is_mine: boolean;
  owner_name: string;
  is_collected: boolean;
};

export type BoardLoan = {
  id: number;
  checked_out_at: string;
  due_at: string;
  is_overdue: boolean;
  is_mine: boolean;
  holder_name: string;
  booking_id: number | null;
};

export type Slot = {
  id: number;
  number: number;
  key: null | {
    id: number;
    code: string;
    name: string;
    category: string;
    is_enabled: boolean;
    loan: BoardLoan | null;
    bookings: BoardBooking[];
  };
};

export type LockerSummary = {
  id: number;
  name: string;
  location: string;
  room: Relation | null;
  slot_count: number;
  key_count: number;
};

export type LockerBoard = Omit<LockerSummary, "slot_count" | "key_count"> & {
  generated_at: string;
  window_ends_at: string;
  slots: Slot[];
};

export type KeyBooking = {
  id: number;
  key: Relation;
  key_code: string;
  locker: Relation;
  slot_number: number;
  starts_at: string;
  ends_at: string;
  cancelled_at: string | null;
  is_mine: boolean;
  owner_name: string;
  is_collected: boolean;
};

export type KeyPolicy = {
  min_duration_minutes: number;
  max_duration_minutes: number;
  max_horizon_days: number;
  max_active_bookings: number;
  max_walk_in_minutes: number;
  early_pickup_minutes: number;
  overdue_hold_minutes: number;
  can_manage: boolean;
};

export type KeyEvent = {
  id: number;
  created_at: string;
  actor_name: string;
  action: { value: string; label: string };
  locker_id: number;
  locker_name: string;
  slot_number: number | null;
  holder_name: string;
};

type Envelope<T> = { data: T };
type Write<T> = T & { idempotencyKey: string };

const base = "/api/labs";
const unwrap = <T>(response: Envelope<T>) => response.data;
const post = <T extends object>(
  url: string,
  { idempotencyKey, ...body }: Write<T>,
) => ({
  url,
  method: "POST",
  headers: { "Idempotency-Key": idempotencyKey },
  body,
});

/** Every write changes what the board, the agenda and the audit trail show. */
const written = ["KeyLocker", "KeyBoard", "KeyBooking", "KeyEvent"] as const;

export const keysApi = baseApi
  .enhanceEndpoints({ addTagTypes: [...written] })
  .injectEndpoints({
    endpoints: (b) => ({
      keyLockers: b.query<LockerSummary[], void>({
        query: () => `${base}/key-lockers?page_size=100`,
        transformResponse: unwrap<LockerSummary[]>,
        providesTags: ["KeyLocker"],
      }),
      keyLockerBoard: b.query<LockerBoard, number>({
        query: (id) => `${base}/key-lockers/${id}?days=14`,
        transformResponse: unwrap<LockerBoard>,
        providesTags: ["KeyBoard"],
      }),
      keyPolicy: b.query<KeyPolicy, void>({
        query: () => `${base}/key-bookings/policy`,
        transformResponse: unwrap<KeyPolicy>,
      }),
      myKeyBookings: b.query<KeyBooking[], void>({
        query: () => `${base}/key-bookings?page_size=100`,
        transformResponse: unwrap<KeyBooking[]>,
        providesTags: ["KeyBooking"],
      }),
      keyEvents: b.query<KeyEvent[], void>({
        query: () => `${base}/key-events?page_size=100`,
        transformResponse: unwrap<KeyEvent[]>,
        providesTags: ["KeyEvent"],
      }),
      createKeyLocker: b.mutation<
        LockerSummary,
        Write<{ name: string; location?: string; slot_count: number }>
      >({
        query: (arg) => post(`${base}/key-lockers`, arg),
        transformResponse: unwrap<LockerSummary>,
        invalidatesTags: [...written],
      }),
      assignKey: b.mutation<
        unknown,
        Write<{ slot_id: number; code: string; name: string; category: string }>
      >({
        query: (arg) => post(`${base}/lab-keys`, arg),
        invalidatesTags: [...written],
      }),
      updateKey: b.mutation<
        unknown,
        { id: number; is_enabled: boolean; cancel_bookings?: boolean }
      >({
        query: ({ id, ...body }) => ({
          url: `${base}/lab-keys/${id}`,
          method: "PATCH",
          body,
        }),
        invalidatesTags: [...written],
      }),
      bookKey: b.mutation<
        KeyBooking,
        Write<{ key_id: number; starts_at: string; ends_at: string }>
      >({
        query: (arg) => post(`${base}/key-bookings`, arg),
        invalidatesTags: [...written],
      }),
      cancelKeyBooking: b.mutation<unknown, Write<{ id: number }>>({
        query: ({ id, idempotencyKey }) =>
          post(`${base}/key-bookings/${id}/actions/cancel`, { idempotencyKey }),
        invalidatesTags: [...written],
      }),
      checkOutKey: b.mutation<
        unknown,
        Write<{
          key_id: number;
          booking_id?: number;
          due_at?: string;
          holder_name?: string;
        }>
      >({
        query: (arg) => post(`${base}/key-loans`, arg),
        invalidatesTags: [...written],
      }),
      closeKeyLoan: b.mutation<unknown, Write<{ id: number; lost?: boolean }>>({
        query: ({ id, lost, idempotencyKey }) =>
          post(
            `${base}/key-loans/${id}/actions/${lost ? "mark-lost" : "return"}`,
            { idempotencyKey },
          ),
        invalidatesTags: [...written],
      }),
    }),
  });

/** The message a failed key write should show: the server's detail, else its message. */
export function failureMessage(error: unknown): string {
  const failure = (
    error as {
      data?: { error?: { message?: string; details?: { message?: string }[] } };
    }
  )?.data?.error;
  const detail =
    failure?.details?.find((d) => typeof d?.message === "string")?.message ??
    failure?.message;
  return typeof detail === "string"
    ? detail
    : "Could not save. Check the times, identifier and current availability.";
}
