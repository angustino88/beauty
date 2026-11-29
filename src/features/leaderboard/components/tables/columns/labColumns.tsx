import type { ColumnsType } from 'antd/es/table';
import { toHours, toPercent } from '../../../formatters';
import type { RankedLabItem } from '../../../types';
import { HeaderHint } from './HeaderHint';
import { Metric, ScoreValue } from './KpiCells';

const byNumber = (pick: (r: RankedLabItem) => number | null | undefined) =>
  (a: RankedLabItem, b: RankedLabItem) => (pick(a) ?? -1) - (pick(b) ?? -1);

export const labColumns: ColumnsType<RankedLabItem> = [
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
    title: 'Bench',
    dataIndex: 'lab_name',
    key: 'lab_name',
    sorter: (a, b) => (a.lab_name || '').localeCompare(b.lab_name || ''),
    render: (name: string) => <span style={{ fontWeight: 500, whiteSpace: 'nowrap' }}>{name}</span>,
  },
  {
    title: <HeaderHint label="Score" hint="0–100: average progress to target of Availability, Utilization, Occupancy, Reserved unused and Session hours. — means under 20 available hours." />,
    dataIndex: 'score',
    key: 'score',
    width: 80,
    align: 'right',
    sorter: byNumber((r) => r.score),
    render: (score: number | null) => <ScoreValue score={score} />,
  },
  {
    title: <HeaderHint label="Availability" hint="Share of the period without recorded downtime. Target 95%." />,
    dataIndex: 'availability',
    key: 'availability',
    width: 110,
    align: 'right',
    sorter: byNumber((r) => r.availability),
    render: (v: number | null, r) => (
      <Metric value={toPercent(v, 0)} sub={r.downtime_hours > 0 ? `${toHours(r.downtime_hours)} down` : undefined} />
    ),
  },
  {
    title: <HeaderHint label="Utilization" hint="Time with a session, against available hours (8 h per weekday less downtime). Target 60%." />,
    dataIndex: 'utilization_rate',
    key: 'utilization_rate',
    width: 110,
    align: 'right',
    sorter: byNumber((r) => r.utilization_rate),
    render: (v: number | null) => <Metric value={toPercent(v, 0)} />,
  },
  {
    title: <HeaderHint label="Occupancy" hint="Booking Occupancy: time held by bookings, against available hours. Target 50%." />,
    dataIndex: 'booking_fill',
    key: 'booking_fill',
    width: 110,
    align: 'right',
    sorter: byNumber((r) => r.booking_fill),
    render: (v: number | null) => <Metric value={toPercent(v, 0)} />,
  },
  {
    title: <HeaderHint label="Reserved unused" hint="Booked time with no session (no-shows and unreleased time). Target: at most 10% of held time." />,
    dataIndex: 'reserved_unused_minutes',
    key: 'reserved_unused_minutes',
    width: 130,
    align: 'right',
    sorter: byNumber((r) => r.reserved_unused_minutes),
    render: (v: number, r) => (
      <Metric
        value={r.reserved_unused_rate == null ? '—' : toHours(v / 60)}
        sub={r.reserved_unused_rate == null ? undefined : `${toPercent(r.reserved_unused_rate, 0)} of held`}
      />
    ),
  },
  {
    title: <HeaderHint label="Session hours" hint="Time in sessions on the bench; overlapping sessions of different members each count. Target: the lab target, by default the median bench." />,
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
    title: <HeaderHint label="Users" hint="Distinct members with sessions on the bench. Not scored." />,
    dataIndex: 'active_users',
    key: 'active_users',
    width: 80,
    align: 'right',
    sorter: byNumber((r) => r.active_users),
    render: (v: number) => <Metric value={String(v ?? 0)} />,
  },
];
