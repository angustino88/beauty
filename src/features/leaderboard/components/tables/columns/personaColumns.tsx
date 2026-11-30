import type { ColumnsType } from 'antd/es/table';
import { toHours, toPercent } from '../../../formatters';
import type { RankedPersonaItem } from '../../../types';
import { HeaderHint } from './HeaderHint';
import { MemberCell, Metric, ScoreValue } from './KpiCells';

const byNumber = (pick: (r: RankedPersonaItem) => number | null | undefined) =>
  (a: RankedPersonaItem, b: RankedPersonaItem) => (pick(a) ?? -1) - (pick(b) ?? -1);

export const personaColumns: ColumnsType<RankedPersonaItem> = [
  {
    title: 'Rank',
    dataIndex: 'rank',
    key: 'rank',
    width: 72,
    align: 'center',
    sorter: byNumber((r) => r.rank),
    render: (rank: number) => <span style={{ color: 'var(--lm-text-tertiary)' }}>{rank}</span>,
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
    width: 80,
    align: 'right',
    sorter: byNumber((r) => r.score),
    render: (score: number | null) => <ScoreValue score={score} />,
  },
  {
    title: <HeaderHint label="Booking Attendance" hint="Share of finished bookings used within the booked slot. Target 90%." />,
    dataIndex: 'booking_attendance',
    key: 'booking_attendance',
    width: 110,
    align: 'right',
    sorter: byNumber((r) => r.booking_attendance),
    render: (v: number | null) => <Metric value={toPercent(v, 0)} />,
  },
  {
    title: <HeaderHint label="Booking Utilization" hint="Share of booked time used by sessions. Target 75%." />,
    dataIndex: 'booking_utilization',
    key: 'booking_utilization',
    width: 110,
    align: 'right',
    sorter: byNumber((r) => r.booking_utilization),
    render: (v: number | null) => <Metric value={toPercent(v, 0)} />,
  },
  {
    title: <HeaderHint label="Release Rate" hint="Share of unused booked time returned to the calendar by completing the booking early. Target 80%." />,
    dataIndex: 'early_release_rate',
    key: 'early_release_rate',
    width: 110,
    align: 'right',
    sorter: byNumber((r) => r.early_release_rate),
    render: (v: number | null) => <Metric value={toPercent(v, 0)} />,
  },
  {
    title: <HeaderHint label="Session Hours" hint="Total time in remote sessions; overlapping sessions count once. Target: the lab target for the period (default: lab median)." />,
    dataIndex: 'session_hours',
    key: 'session_hours',
    width: 120,
    align: 'right',
    sorter: byNumber((r) => r.session_hours),
    render: (v: number) => <Metric value={toHours(v)} />,
  },
  {
    title: <HeaderHint label="Remote from Office" hint="Share of sessions from an office network. Sessions of unknown origin make up the rest with Remote from Home. Not scored." />,
    dataIndex: 'office_session_rate',
    key: 'office_session_rate',
    width: 110,
    align: 'right',
    sorter: byNumber((r) => r.office_session_rate),
    render: (v: number | null) => <Metric value={toPercent(v, 0)} />,
  },
  {
    title: <HeaderHint label="Remote from Home" hint="Share of sessions from home (VPN or internet). Sessions of unknown origin make up the rest with Remote from Office. Not scored." />,
    dataIndex: 'home_session_rate',
    key: 'home_session_rate',
    width: 110,
    align: 'right',
    sorter: byNumber((r) => r.home_session_rate),
    render: (v: number | null) => <Metric value={toPercent(v, 0)} />,
  },
];
