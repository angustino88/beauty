/** How one kind of request for the calendar ended. */
export type LoadOutcome =
  | 'complete'
  /** The server holds more rows than it sent. */
  | 'truncated'
  | 'failed';

/** Whether an empty slot on the calendar can be trusted to be free. */
export type ScheduleState =
  /** No bench is selected, or the answer is still on its way. */
  | 'pending'
  | 'ready'
  /** Everything answered, but there is more than fits. */
  | 'partial'
  | 'failed';

export function scheduleStateOf(bookings: LoadOutcome, downtime: LoadOutcome): ScheduleState {
  if (bookings === 'failed' || downtime === 'failed') return 'failed';
  return bookings === 'truncated' || downtime === 'truncated' ? 'partial' : 'ready';
}
