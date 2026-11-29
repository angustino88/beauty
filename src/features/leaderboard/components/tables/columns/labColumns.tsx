import { Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { toHours, toPercent } from '../../../formatters';
import { BENCH_TARGETS, kpiTone } from '../../../scorecard';
import type { RankedLabItem } from '../../../types';
import { HeaderHint } from './HeaderHint';
import { KpiValue, ScoreValue } from './KpiCells';

const { Text } = Typography;

export const labColumns: ColumnsType<RankedLabItem> = [
  {
    title: 'Rank',
    dataIndex: 'rank',
    key: 'rank',
    width: 70,
    align: 'center',
    sorter: (a, b) => (a.rank ?? 0) - (b.rank ?? 0),
    render: (rank: number) => <Text strong style={{ color: 'var(--lm-text-tertiary)' }}>#{rank}</Text>,
  },
  {
    title: 'Lab Name',
    dataIndex: 'lab_name',
    key: 'lab_name',
    sorter: (a, b) => (a.lab_name || '').localeCompare(b.lab_name || ''),
    render: (name: string) => <Text>{name}</Text>,
  },
  {
    title: <HeaderHint label="Score" hint="Scorecard score 0–100: average progress to target of Availability, Utilization, Booking Occupancy, Reserved Unused and Session Hours. — means under 20 available hours in the period." />,
    dataIndex: 'score',
    key: 'score',
    width: 80,
    align: 'center',
    sorter: (a, b) => (a.score ?? -1) - (b.score ?? -1),
    render: (score: number | null) => <ScoreValue score={score} />,
  },
  {
    title: <HeaderHint label="Availability" hint="Availability: share of the period without recorded downtime. Target ≥ 95%." />,
    dataIndex: 'availability',
    key: 'availability',
    width: 110,
    align: 'center',
    sorter: (a, b) => (a.availability ?? -1) - (b.availability ?? -1),
    render: (v: number | null, r) => (
      <KpiValue
        text={toPercent(v, 0)}
        tone={kpiTone(v, BENCH_TARGETS.availability)}
        hint={r.downtime_hours > 0 ? `${toHours(r.downtime_hours)} downtime` : 'No recorded downtime'}
      />
    ),
  },
  {
    title: <HeaderHint label="Utilization" hint="Utilization: time with at least one session against available hours (8 h per weekday less downtime). Target ≥ 60%." />,
    dataIndex: 'utilization_rate',
    key: 'utilization_rate',
    width: 110,
    align: 'center',
    sorter: (a, b) => (a.utilization_rate ?? -1) - (b.utilization_rate ?? -1),
    render: (v: number | null) => <KpiValue text={toPercent(v, 0)} tone={kpiTone(v, BENCH_TARGETS.utilization_rate)} />,
  },
  {
    title: <HeaderHint label="Occupancy" hint="Booking Occupancy: time held by bookings (until completed) against available hours. Target ≥ 50%." />,
    dataIndex: 'booking_fill',
    key: 'booking_fill',
    width: 110,
    align: 'center',
    sorter: (a, b) => (a.booking_fill ?? -1) - (b.booking_fill ?? -1),
    render: (v: number | null) => <KpiValue text={toPercent(v, 0)} tone={kpiTone(v, BENCH_TARGETS.booking_fill)} />,
  },
  {
    title: <HeaderHint label="Reserved Unused" hint="Reserved Unused Hours: booked time with no session (no-shows and unreleased time). Target ≤ 10% of held time." />,
    dataIndex: 'reserved_unused_minutes',
    key: 'reserved_unused_minutes',
    width: 130,
    align: 'center',
    sorter: (a, b) => (a.reserved_unused_minutes ?? 0) - (b.reserved_unused_minutes ?? 0),
    render: (v: number, r) => (
      <KpiValue
        text={r.reserved_unused_rate == null ? '—' : toHours(v / 60)}
        tone={kpiTone(r.reserved_unused_rate, BENCH_TARGETS.reserved_unused_rate)}
        hint={r.reserved_unused_rate == null ? 'No bookings' : `${toPercent(r.reserved_unused_rate, 0)} of held time`}
      />
    ),
  },
  {
    title: <HeaderHint label="Session Hours" hint="Session Hours: time in sessions on the bench; concurrent sessions by different members each count. Target: the lab target for the period (default: median bench)." />,
    dataIndex: 'session_hours',
    key: 'session_hours',
    width: 120,
    align: 'center',
    sorter: (a, b) => (a.session_hours ?? 0) - (b.session_hours ?? 0),
    render: (v: number, r) => (
      <KpiValue
        text={toHours(v)}
        tone={r.session_hours_target ? kpiTone(v, { target: r.session_hours_target, unit: 'hours' }) : 'none'}
        hint={r.session_hours_target ? `Target ${toHours(r.session_hours_target)}` : undefined}
      />
    ),
  },
  {
    title: <HeaderHint label="Users" hint="Distinct members with sessions on the bench. Context only, not scored." />,
    dataIndex: 'active_users',
    key: 'active_users',
    width: 90,
    align: 'center',
    sorter: (a, b) => (a.active_users ?? 0) - (b.active_users ?? 0),
  },
];
