import { Avatar, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { getAvatarUrl } from '@/shared/utils/avatar';
import { toHours, toPercent } from '../../../formatters';
import { kpiTone, MEMBER_TARGETS } from '../../../scorecard';
import type { RankedPersonaItem } from '../../../types';
import { HeaderHint } from './HeaderHint';
import { AccessMix, KpiValue, ScoreValue } from './KpiCells';

const { Text } = Typography;

function getInitials(name: string): string {
  const clean = (name || '').trim();
  if (!clean) return '?';

  return clean
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export const personaColumns: ColumnsType<RankedPersonaItem> = [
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
    title: 'Avatar',
    dataIndex: 'avatar',
    key: 'avatar',
    width: 60,
    align: 'center',
    render: (avatar: string | null, record) => {
      const src = getAvatarUrl(avatar, record.username) ?? undefined;
      return src
        ? <Avatar size={36} src={src} />
        : (
          <Avatar
            size={36}
            style={{
              background: 'linear-gradient(135deg, var(--lm-primary) 0%, var(--lm-primary) 100%)',
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            {getInitials(record.display_name || record.username)}
          </Avatar>
        );
    },
  },
  {
    title: 'Name',
    dataIndex: 'display_name',
    key: 'display_name',
    sorter: (a, b) =>
      (a.display_name || a.username || '').localeCompare(b.display_name || b.username || ''),
    render: (_name: string, record) => <Text>{record.display_name || record.username}</Text>,
  },
  {
    title: <HeaderHint label="Score" hint="Scorecard score 0–100: average progress to target of Booking Attendance, Booking Utilization, Release Rate and Session Hours. — means too few finished bookings (under 5) for a score." />,
    dataIndex: 'score',
    key: 'score',
    width: 80,
    align: 'center',
    sorter: (a, b) => (a.score ?? -1) - (b.score ?? -1),
    render: (score: number | null) => <ScoreValue score={score} />,
  },
  {
    title: <HeaderHint label="Attendance" hint="Booking Attendance: finished bookings used inside the slot. Target ≥ 90%." />,
    dataIndex: 'booking_attendance',
    key: 'booking_attendance',
    width: 110,
    align: 'center',
    sorter: (a, b) => (a.booking_attendance ?? -1) - (b.booking_attendance ?? -1),
    render: (v: number | null, r) => (
      <KpiValue
        text={toPercent(v, 0)}
        tone={kpiTone(v, MEMBER_TARGETS.booking_attendance)}
        hint={`${r.attended_bookings} of ${r.resolved_bookings} finished bookings used`}
      />
    ),
  },
  {
    title: <HeaderHint label="Booking Utilization" hint="Booking Utilization: booked time used by sessions (all sessions merged), against booked time. Target ≥ 75%." />,
    dataIndex: 'booking_utilization',
    key: 'booking_utilization',
    width: 120,
    align: 'center',
    sorter: (a, b) => (a.booking_utilization ?? -1) - (b.booking_utilization ?? -1),
    render: (v: number | null) => <KpiValue text={toPercent(v, 0)} tone={kpiTone(v, MEMBER_TARGETS.booking_utilization)} />,
  },
  {
    title: <HeaderHint label="Release Rate" hint="Release Rate: unused booked time after the last session that was released by completing the booking early. Target ≥ 80%." />,
    dataIndex: 'early_release_rate',
    key: 'early_release_rate',
    width: 110,
    align: 'center',
    sorter: (a, b) => (a.early_release_rate ?? -1) - (b.early_release_rate ?? -1),
    render: (v: number | null, r) => (
      <KpiValue
        text={toPercent(v, 0)}
        tone={kpiTone(v, MEMBER_TARGETS.early_release_rate)}
        hint={v == null ? 'No unused booked time to release' : `${toHours(r.released_hours)} released`}
      />
    ),
  },
  {
    title: <HeaderHint label="Session Hours" hint="Session Hours: time in remote sessions, concurrent sessions counted once. Target: the lab target for the period (default: lab median)." />,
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
    title: <HeaderHint label="Access Location" hint="Where the sessions came from, by client network: office, home (VPN or internet) or unknown. Context only, not scored." />,
    dataIndex: 'access_location',
    key: 'access_location',
    width: 130,
    sorter: (a, b) => (a.office_session_rate ?? -1) - (b.office_session_rate ?? -1),
    render: (_: string, r) => (
      <AccessMix main={r.access_location} office={r.office_session_rate} home={r.home_session_rate} unknown={r.unknown_location_rate} />
    ),
  },
];
