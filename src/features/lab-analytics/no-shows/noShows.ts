/** No-show report (P2.3): approved bench bookings nobody checked in to. Derived from expired bookings. */

export type NoShowGroup = 'user' | 'bench';

export interface NoShowRow {
  key: string;
  name: string;
  bookings: number;
  noShows: number;
  rate: number;
}

export interface NoShowReport {
  totalBookings: number;
  totalNoShows: number;
  rows: NoShowRow[];
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function subjectName(row: Record<string, unknown>): { key: string; name: string } {
  const user = isRecord(row.user) ? row.user : null;
  if (user) {
    const name = String(user.display_name ?? user.full_name ?? user.name ?? user.username ?? `User ${user.id}`);
    return { key: `user-${user.id}`, name };
  }
  const bench = isRecord(row.bench) ? row.bench : {};
  return { key: `bench-${bench.id}`, name: String(bench.name ?? bench.sku ?? `Bench ${bench.id}`) };
}

export function mapNoShowReport(raw: unknown): NoShowReport {
  const envelope = isRecord(raw) ? raw : {};
  const data = isRecord(envelope.data) ? envelope.data : envelope;
  const rows = Array.isArray(data.rows) ? data.rows.filter(isRecord) : [];
  return {
    totalBookings: Number(data.total_bookings) || 0,
    totalNoShows: Number(data.total_no_shows) || 0,
    rows: rows.map((row) => ({
      ...subjectName(row),
      bookings: Number(row.bookings) || 0,
      noShows: Number(row.no_shows) || 0,
      rate: Number(row.no_show_rate) || 0,
    })),
  };
}

/** The last ``days`` days up to ``now``, as the report's ISO window. */
export function lastDays(days: number, now: Date = new Date()): { from_date_time: string; to_date_time: string } {
  const from = new Date(now.getTime() - days * 86_400_000);
  return { from_date_time: from.toISOString(), to_date_time: now.toISOString() };
}
