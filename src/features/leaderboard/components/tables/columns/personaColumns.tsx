import type { ColumnsType } from 'antd/es/table';
import { toHours, toPercent } from '../../../formatters';
import type { RankedPersonaItem } from '../../../types';
import { HeaderHint } from './HeaderHint';
import { AccessMix, MemberCell, Metric, ScoreValue } from './KpiCells';

const byNumber = (pick: (r: RankedPersonaItem) => number | null | undefined) =>
  (a: RankedPersonaItem, b: RankedPersonaItem) => (pick(a) ?? -1) - (pick(b) ?? -1);

export const personaColumns: ColumnsType<RankedPersonaItem> = [
  {
    title: '#',
    dataIndex: 'rank',
    key: 'rank',
    width: 56,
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
    title: <HeaderHint label="Score" hint="0–100: average progress to target of Attendance, Booking Utilization, Release Rate and Session Hours. — means fewer than 5 finished bookings in the period." />,
    dataIndex: 'score',
    key: 'score',
    width: 80,
    align: 'right',
    sorter: byNumber((r) => r.score),
    render: (score: number | null) => <ScoreValue score={score} />,
  },
  {
    title: <HeaderHint label="Attendance" hint="Finished bookings used inside the slot. Target 90%." />,
    dataIndex: 'booking_attendance',
    key: 'booking_attendance',
    width: 110,
    align: 'right',
    sorter: byNumber((r) => r.booking_attendance),
    render: (v: number | null, r) => (
      <Metric value={toPercent(v, 0)} sub={r.resolved_bookings ? `${r.attended_bookings} of ${r.resolved_bookings}` : undefined} />
    ),
  },
  {
    title: <HeaderHint label="Booking use" hint="Booking Utilization: booked time actually used. Target 75%." />,
    dataIndex: 'booking_utilization',
    key: 'booking_utilization',
    width: 110,
    align: 'right',
    sorter: byNumber((r) => r.booking_utilization),
    render: (v: number | null) => <Metric value={toPercent(v, 0)} />,
  },
  {
    title: <HeaderHint label="Release" hint="Release Rate: unused booked time released early by completing the booking. Target 80%." />,
    dataIndex: 'early_release_rate',
    key: 'early_release_rate',
    width: 110,
    align: 'right',
    sorter: byNumber((r) => r.early_release_rate),
    render: (v: number | null, r) => (
      <Metric value={toPercent(v, 0)} sub={v != null && r.released_hours > 0 ? `${toHours(r.released_hours)} freed` : undefined} />
    ),
  },
  {
    title: <HeaderHint label="Session hours" hint="Time in remote sessions (overlapping sessions once). Target: the lab target for the period, by default the lab median." />,
    dataIndex: 'session_hours',
    key: 'session_hours',
    width: 120,
    align: 'right',
    sorter: byNumber((r) => r.session_hours),
    render: (v: number, r) => (
      <Metric value={toHours(v)} sub={r.session_hours_target ? `target ${toHours(r.session_hours_target)}` : undefined} />
    ),
  },
  {
    title: <HeaderHint label="Access location" hint="Where the sessions came from, by client network: office, home (VPN or internet) or unknown. Not scored." />,
    dataIndex: 'access_location',
    key: 'access_location',
    width: 150,
    sorter: byNumber((r) => r.office_session_rate),
    render: (_: string, r) => (
      <AccessMix main={r.access_location} office={r.office_session_rate} home={r.home_session_rate} unknown={r.unknown_location_rate} />
    ),
  },
];
