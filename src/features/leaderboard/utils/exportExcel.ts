type Row = Record<string, unknown>;
type Column = { title: string; value: (row: Row) => string | number };

const text = (v: unknown): string => (v == null ? '' : String(v));
/** Numbers that can be null; an empty cell means the KPI does not apply (for example no bookings). */
const rate = (v: unknown): number | string => (typeof v === 'number' ? v : '');
const projects = (v: unknown): string => (Array.isArray(v) ? v.map((p) => text(typeof p === 'string' ? p : (p as Row)?.name ?? (p as Row)?.project_name)).join(', ') : '');

/** Choice fields arrive as {value, label}. */
const choice = (v: unknown): string => text(typeof v === 'object' && v ? (v as Row).label ?? (v as Row).value : v);

// Headline KPIs first, then context. Rates are 0–1 fractions.
export const PERSONA_COLUMNS: Column[] = [
  { title: 'Username', value: (r) => text(r.username) },
  { title: 'Name', value: (r) => text(r.display_name) },
  { title: 'Score', value: (r) => rate(r.score) },
  { title: 'Booking Attendance', value: (r) => rate(r.booking_attendance) },
  { title: 'Attended Bookings', value: (r) => Number(r.attended_bookings ?? 0) },
  { title: 'Finished Bookings', value: (r) => Number(r.resolved_bookings ?? 0) },
  { title: 'Booking Utilization', value: (r) => rate(r.booking_utilization) },
  { title: 'Release Rate', value: (r) => rate(r.early_release_rate) },
  { title: 'Released Hours', value: (r) => Number(r.released_hours ?? 0) },
  { title: 'Session Hours', value: (r) => Number(r.session_hours ?? 0) },
  { title: 'Session Hours Target', value: (r) => rate(r.session_hours_target) },
  { title: 'Access Location', value: (r) => choice(r.access_location) },
  { title: 'Office Session Rate', value: (r) => rate(r.office_session_rate) },
  { title: 'Home Session Rate', value: (r) => rate(r.home_session_rate) },
  { title: 'Unknown Location Rate', value: (r) => rate(r.unknown_location_rate) },
  { title: 'Slot Adherence', value: (r) => rate(r.slot_adherence) },
  { title: 'Unbooked Session Rate', value: (r) => rate(r.ad_hoc_rate) },
  { title: 'After-Hours Usage', value: (r) => Number(r.extended_hours_rate ?? 0) },
  { title: 'Total Bookings', value: (r) => Number(r.total_bookings ?? 0) },
  { title: 'No-show Bookings', value: (r) => Number(r.no_show_bookings ?? 0) },
  { title: 'Total Sessions', value: (r) => Number(r.total_sessions ?? 0) },
  { title: 'Last Session', value: (r) => text(r.last_remote_at) },
  { title: 'Top Projects', value: (r) => projects(r.top_projects) },
];

export const LAB_COLUMNS: Column[] = [
  { title: 'Bench', value: (r) => text(r.name) },
  { title: 'Score', value: (r) => rate(r.score) },
  { title: 'Availability', value: (r) => rate(r.availability) },
  { title: 'Downtime (min)', value: (r) => Number(r.downtime_minutes ?? 0) },
  { title: 'Utilization', value: (r) => rate(r.utilization_rate) },
  { title: 'Booking Occupancy', value: (r) => rate(r.booking_fill) },
  { title: 'Unused Booking Rate', value: (r) => rate(r.reserved_unused_rate) },
  { title: 'Unused Booked Time (min)', value: (r) => Number(r.reserved_unused_minutes ?? 0) },
  { title: 'Session Hours', value: (r) => Number(r.session_hours ?? 0) },
  { title: 'Session Hours Target', value: (r) => rate(r.session_hours_target) },
  { title: 'Available Time (min)', value: (r) => Number(r.available_minutes ?? 0) },
  { title: 'Active Users', value: (r) => Number(r.active_users ?? 0) },
  { title: 'Total Bookings', value: (r) => Number(r.total_bookings ?? 0) },
  { title: 'No-show Bookings', value: (r) => Number(r.no_show_bookings ?? 0) },
  { title: 'Booking Attendance', value: (r) => rate(r.booking_attendance) },
  { title: 'Total Sessions', value: (r) => Number(r.total_sessions ?? 0) },
  { title: 'Last Session', value: (r) => text(r.last_remote_at) },
  { title: 'Top Projects', value: (r) => projects(r.top_projects) },
];

export async function exportLeaderboardExcel(rows: Row[], type: 'persona' | 'lab', fileName: string): Promise<void> {
  const columns = type === 'lab' ? LAB_COLUMNS : PERSONA_COLUMNS;
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(type === 'lab' ? 'Benches' : 'Members');
  sheet.addRow(columns.map((c) => c.title));
  sheet.getRow(1).font = { bold: true };
  for (const row of rows) sheet.addRow(columns.map((c) => c.value(row)));
  columns.forEach((_, i) => { sheet.getColumn(i + 1).width = 20; });

  const buffer = await workbook.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileName}.xlsx`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 100);
}
