import type { ColumnsType } from 'antd/es/table';
import { DesktopOutlined } from '@ant-design/icons';
import { toHours, toPercent } from '../../../formatters';
import type { RankedLabItem } from '../../../types';
import { HeaderHint } from './HeaderHint';
import { Metric, RankBadge, ScoreValue } from './KpiCells';
import styles from './KpiCells.module.css';

type Row = RankedLabItem;

const byNumber = (pick: (r: Row) => number | null | undefined) =>
  (a: Row, b: Row) => (pick(a) ?? -1) - (pick(b) ?? -1);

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

/** Benches columns; Session Hours and Active Users bars are scaled to the largest value on the board. */
export function buildLabColumns(data: Row[]): ColumnsType<Row> {
  const maxHours = Math.max(1, ...data.map((r) => r.session_hours ?? 0));
  const maxUsers = Math.max(1, ...data.map((r) => r.active_users ?? 0));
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
      title: 'Bench',
      dataIndex: 'lab_name',
      key: 'lab_name',
      sorter: (a, b) => (a.lab_name || '').localeCompare(b.lab_name || ''),
      render: (name: string) => (
        <span className={styles.member}>
          <span className={styles.benchIcon}><DesktopOutlined /></span>
          <span className={styles.memberName}>{name}</span>
        </span>
      ),
    },
    {
      title: <HeaderHint label="Score" hint="KPI score 0–100: average attainment of Availability, Utilization, Booking Occupancy, Unused Booking Rate and Session Hours. Shown as — with under 20 available hours in the period." />,
      dataIndex: 'score',
      key: 'score',
      width: 84,
      align: 'center',
      sorter: byNumber((r) => r.score),
      render: (score: number | null) => <ScoreValue score={score} />,
    },
    rateColumn('availability', 'Availability', 'Share of the period without recorded downtime. Target 95%.'),
    rateColumn('utilization_rate', 'Utilization', 'Share of available hours with at least one active session (8 h per weekday less downtime). Target 60%.'),
    rateColumn('booking_fill', 'Booking Occupancy', 'Share of available hours reserved by bookings. Target 50%.'),
    rateColumn('reserved_unused_rate', 'Unused Booking Rate', 'Share of booked time with no session: no-shows and time not released. Lower is better; target 10% or less.', 132),
    {
      title: <HeaderHint label="Session Hours" hint="Total session time on the bench; concurrent sessions of different members each count. Bars compare benches on this board." />,
      dataIndex: 'session_hours',
      key: 'session_hours',
      width: 116,
      align: 'right',
      sorter: byNumber((r) => r.session_hours),
      render: (v: number) => <Metric value={toHours(v)} bar={(v ?? 0) / maxHours} />,
    },
    {
      title: <HeaderHint label="Active Users" hint="Distinct members with sessions on the bench. Not scored." />,
      dataIndex: 'active_users',
      key: 'active_users',
      width: 100,
      align: 'right',
      sorter: byNumber((r) => r.active_users),
      render: (v: number) => <Metric value={String(v ?? 0)} bar={(v ?? 0) / maxUsers} />,
    },
  ];
}
