import type { ColumnsType } from '@/components/ui/controls';
import { toHours, toPercent } from '../../../formatters';
import type { RankedPersonaItem } from '../../../types';
import { HeaderHint } from './HeaderHint';
import { MemberCell, Metric, RankBadge, ScoreValue } from './KpiCells';

type Row = RankedPersonaItem;

const byNumber = (pick: (r: Row) => number | null | undefined) =>
  (a: Row, b: Row) => (pick(a) ?? -1) - (pick(b) ?? -1);

/** A rate column: the percentage, right-aligned. */
function rateColumn(key: keyof Row, label: string, hint: string, width = 168): ColumnsType<Row>[number] {
  return {
    title: <HeaderHint label={label} hint={hint} />,
    dataIndex: key as string,
    key: key as string,
    width,
    align: 'right',
    sorter: byNumber((r) => r[key] as number | null),
    render: (v: number | null) => <Metric value={toPercent(v, 0)} />,
  };
}

/** Columns of the Members board. */
export const personaColumns: ColumnsType<Row> = [
  {
    title: 'Rank',
    dataIndex: 'rank',
    key: 'rank',
    width: 88,
    align: 'center',
    sorter: byNumber((r) => r.rank),
    render: (rank: number) => <RankBadge rank={rank} />,
  },
  {
    title: 'Member',
    dataIndex: 'display_name',
    key: 'display_name',
    sorter: (a, b) => (a.display_name || a.username || '').localeCompare(b.display_name || b.username || ''),
    render: (_: string, r) => <MemberCell name={r.display_name || r.username} username={r.username} avatar={r.avatar} />,
  },
  {
    title: <HeaderHint label="Score" hint="KPI score 0–100: average attainment of Booking Attendance, Booking Utilization, Release Rate and Session Hours. Shown as — with fewer than 5 finished bookings in the period." />,
    dataIndex: 'score',
    key: 'score',
    width: 100,
    align: 'center',
    sorter: byNumber((r) => r.score),
    render: (score: number | null) => <ScoreValue score={score} />,
  },
  rateColumn('booking_attendance', 'Booking attendance', 'Share of finished bookings used within the booked slot. Target 90%.'),
  rateColumn('booking_utilization', 'Booking utilization', 'Share of booked time used by sessions. Target 75%.'),
  rateColumn('early_release_rate', 'Release rate', 'Share of unused booked time returned to the calendar by completing the booking early. Target 80%.', 128),
  {
    title: <HeaderHint label="Session hours" hint="Total time in remote sessions; overlapping sessions count once. Target: the lab target for the period (default: lab median)." />,
    dataIndex: 'session_hours',
    key: 'session_hours',
    width: 136,
    align: 'right',
    sorter: byNumber((r) => r.session_hours),
    render: (v: number) => <Metric value={toHours(v)} />,
  },
  rateColumn('office_session_rate', 'Remote from office', 'Share of sessions from a named office computer. Sessions of unknown origin make up the rest with Remote from home. Not scored.'),
  rateColumn('home_session_rate', 'Remote from home', 'Share of sessions from home: the client computer name is an unresolved VPN address (10.x). Sessions of unknown origin make up the rest with Remote from office. Not scored.', 160),
];
