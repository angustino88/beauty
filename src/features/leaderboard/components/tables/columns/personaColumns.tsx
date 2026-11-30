import type { ColumnsType } from 'antd/es/table';
import { toHours, toPercent } from '../../../formatters';
import type { RankedPersonaItem } from '../../../types';
import { HeaderHint } from './HeaderHint';
import { MemberCell, Metric, RankBadge, ScoreValue } from './KpiCells';

type Row = RankedPersonaItem;

const byNumber = (pick: (r: Row) => number | null | undefined) =>
  (a: Row, b: Row) => (pick(a) ?? -1) - (pick(b) ?? -1);

/** A rate column: the percentage with a data bar filled to it. */
function rateColumn(key: keyof Row, label: string, hint: string, width = 116): ColumnsType<Row>[number] {
  return {
    title: <HeaderHint label={label} hint={hint} />,
    dataIndex: key as string,
    key: key as string,
    width,
    align: 'right',
    sorter: byNumber((r) => r[key] as number | null),
    render: (v: number | null) => <Metric value={toPercent(v, 0)} bar={v} />,
  };
}

/** Members columns; Session Hours bars are scaled to the largest value on the board. */
export function buildPersonaColumns(data: Row[]): ColumnsType<Row> {
  const maxHours = Math.max(1, ...data.map((r) => r.session_hours ?? 0));
  return [
    {
      title: 'Rank',
      dataIndex: 'rank',
      key: 'rank',
      width: 72,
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
      width: 84,
      align: 'center',
      sorter: byNumber((r) => r.score),
      render: (score: number | null) => <ScoreValue score={score} />,
    },
    rateColumn('booking_attendance', 'Booking Attendance', 'Share of finished bookings used within the booked slot. Target 90%.'),
    rateColumn('booking_utilization', 'Booking Utilization', 'Share of booked time used by sessions. Target 75%.'),
    rateColumn('early_release_rate', 'Release Rate', 'Share of unused booked time returned to the calendar by completing the booking early. Target 80%.'),
    {
      title: <HeaderHint label="Session Hours" hint="Total time in remote sessions; overlapping sessions count once. Bars compare members on this board. Target: the lab target for the period (default: lab median)." />,
      dataIndex: 'session_hours',
      key: 'session_hours',
      width: 116,
      align: 'right',
      sorter: byNumber((r) => r.session_hours),
      render: (v: number) => <Metric value={toHours(v)} bar={(v ?? 0) / maxHours} />,
    },
    rateColumn('office_session_rate', 'Remote from Office', 'Share of sessions from an office network. Sessions of unknown origin make up the rest with Remote from Home. Not scored.', 132),
    rateColumn('home_session_rate', 'Remote from Home', 'Share of sessions from home (VPN or internet). Sessions of unknown origin make up the rest with Remote from Office. Not scored.', 132),
  ];
}
