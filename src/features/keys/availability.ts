const minute = 60_000;
const quarter = 15 * minute;

export function nextQuarter(time: number) {
  return Math.ceil(time / quarter) * quarter;
}

/** Return the earliest whole-minute start that fits the entire half-open interval. */
export function nextAvailable(
  requested: number,
  minutes: number,
  reservations: readonly { starts_at: string; ends_at: string }[],
  due: string | undefined,
  now: number,
): number | null {
  if (minutes <= 0 || (due && Date.parse(due) <= now)) return null;
  const round = (t: number) => Math.ceil(t / minute) * minute;
  let start = round(Math.max(requested, now, due ? Date.parse(due) : 0));
  const ordered = [...reservations].sort(
    (a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at),
  );
  for (const booking of ordered) {
    if (start + minutes * minute <= Date.parse(booking.starts_at)) break;
    start = Math.max(start, round(Date.parse(booking.ends_at)));
  }
  return start;
}
