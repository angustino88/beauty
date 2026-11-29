import type { ColumnsType } from 'antd/es/table';
import { toHours, toPercent } from '../../../formatters';
import type { RankedLabItem } from '../../../types';
import { HeaderHint } from './HeaderHint';
import { Metric, ScoreValue } from './KpiCells';

const byNumber = (pick: (r: RankedLabItem) => number | null | undefined) =>
  (a: RankedLabItem, b: RankedLabItem) => (pick(a) ?? -1) - (pick(b) ?? -1);

export const labColumns: ColumnsType<RankedLabItem> = [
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
    title: 'Bench',
    dataIndex: 'lab_name',
    key: 'lab_name',
    sorter: (a, b) => (a.lab_name || '').localeCompare(b.lab_name || ''),
    render: (name: string) => <span style={{ fontWeight: 500, whiteSpace: 'nowrap' }}>{name}</span>,
  },
  {
    title: <HeaderHint label="Score" hint="KPI score 0–100: average attainment of Availability, Utilization, Booking Occupancy, Unused Booking Rate and Session Hours. Shown as — with under 20 available hours in the period." />,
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
    render: (v: number | null) => <Metric value={toPercent(v, 0)} />,
  },
  {
    title: <HeaderHint label="Utilization" hint="Share of available hours with at least one active session (8 h per weekday less downtime). Target 60%." />,
    dataIndex: 'utilization_rate',
    key: 'utilization_rate',
    width: 110,
    align: 'right',
    sorter: byNumber((r) => r.utilization_rate),
    render: (v: number | null) => <Metric value={toPercent(v, 0)} />,
  },
  {
    title: <HeaderHint label="Booking Occupancy" hint="Share of available hours reserved by bookings. Target 50%." />,
    dataIndex: 'booking_fill',
    key: 'booking_fill',
    width: 110,
    align: 'right',
    sorter: byNumber((r) => r.booking_fill),
    render: (v: number | null) => <Metric value={toPercent(v, 0)} />,
  },
  {
    title: <HeaderHint label="Unused Booking Rate" hint="Share of booked time with no session: no-shows and time not released. Target 10% or less." />,
    dataIndex: 'reserved_unused_rate',
    key: 'reserved_unused_rate',
    width: 130,
    align: 'right',
    sorter: byNumber((r) => r.reserved_unused_rate),
    render: (v: number | null) => <Metric value={toPercent(v, 0)} />,
  },
  {
    title: <HeaderHint label="Session Hours" hint="Total session time on the bench; concurrent sessions of different members each count. Target: the lab target for the period (default: median bench)." />,
    dataIndex: 'session_hours',
    key: 'session_hours',
    width: 120,
    align: 'right',
    sorter: byNumber((r) => r.session_hours),
    render: (v: number) => <Metric value={toHours(v)} />,
  },
  {
    title: <HeaderHint label="Active Users" hint="Distinct members with sessions on the bench. Not scored." />,
    dataIndex: 'active_users',
    key: 'active_users',
    width: 80,
    align: 'right',
    sorter: byNumber((r) => r.active_users),
    render: (v: number) => <Metric value={String(v ?? 0)} />,
  },
];
