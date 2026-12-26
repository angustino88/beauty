/** How one kind of request for the calendar ended. */
export type LoadOutcome =
  | 'complete'
  /** The server holds more rows than the page that was asked for. */
  | 'truncated'
  /** This person may not read it (403). */
  | 'forbidden'
  | 'failed';

/** Whether an empty slot on the calendar can be trusted to be free. */
export type ScheduleState =
  /** No bench is selected, or the answer is still on its way. */
  | 'pending'
  | 'ready'
  /** Every booking is shown, but this person may not read downtime, so a bench in maintenance looks free. */
  | 'bookings-only'
  /** Everything answered, but there is more than fits. */
  | 'partial'
  | 'failed';

export function scheduleStateOf(bookings: LoadOutcome, downtime: LoadOutcome): ScheduleState {
  if (bookings === 'failed' || bookings === 'forbidden' || downtime === 'failed') return 'failed';
  if (bookings === 'truncated' || downtime === 'truncated') return 'partial';
  return downtime === 'forbidden' ? 'bookings-only' : 'ready';
}

/** The outcome of a rejected request: only a 403 means "not yours to see"; the rest may work on a retry. */
export function rejectedOutcome(error: unknown): 'forbidden' | 'failed' {
  return (error as { status?: unknown } | null | undefined)?.status === 403 ? 'forbidden' : 'failed';
}

/** The outcome that says least about the schedule wins. */
export function worstOutcome(outcomes: readonly LoadOutcome[]): LoadOutcome {
  return (['failed', 'forbidden', 'truncated'] as const).find((outcome) => outcomes.includes(outcome)) ?? 'complete';
}
