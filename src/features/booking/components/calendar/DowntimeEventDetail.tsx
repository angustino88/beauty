import { ClockCircleOutlined, DesktopOutlined, ExclamationCircleOutlined, FileTextOutlined, TagOutlined, ToolOutlined, UnlockOutlined } from '@/shared/icons';
import { Typography } from '@/components/ui/controls';
import dayjs from 'dayjs';
import { usePermission } from '@/features/auth/hooks/useCan';
import { useGetDowntimeByIdQuery } from '@/features/spaces/shared/downtimeApi';
import { useGetBookingBenchChoicesQuery } from '../../api';
import { formatBenchLabel } from '../../utils/benchChoiceOption';

export interface DowntimeEventInfo {
  condition?: string;
  conditionValue?: 'in_maintenance' | 'out_of_service';
  reason?: string;
  downtimeId?: number;
  openEnded?: boolean;
  /** What is down: the bench itself, or the station or room it stands in. */
  scope?: string;
  benchIds?: number[];
  /** The window stays open to lab operator bookings. */
  labOperatorsMayBook?: boolean;
  start?: Date | null;
  end?: Date | null;
}

const lineStyle = { color: 'var(--lm-text-secondary)', fontSize: 'var(--lm-text-xs)' } as const;

function formatWindow(start?: Date | null, end?: Date | null, openEnded?: boolean): string {
  if (!start) return '—';
  const from = dayjs(start);
  if (openEnded || !end) return `${from.format('dddd, DD MMM YYYY, HH:mm')} - until resolved`;
  const to = dayjs(end);
  return from.isSame(to, 'day')
    ? `${from.format('dddd, DD MMM YYYY, HH:mm')} - ${to.format('HH:mm')}`
    : `${from.format('dddd, DD MMM YYYY, HH:mm')} - ${to.format('dddd, DD MMM YYYY, HH:mm')}`;
}

function phase(info: DowntimeEventInfo): string {
  if (info.start && dayjs(info.start).isAfter(dayjs())) return 'Scheduled';
  return !info.openEnded && info.end && !dayjs(info.end).isAfter(dayjs()) ? 'Ended' : 'Active now';
}

/** Hover card for a downtime window on the booking calendar; laid out like the booking detail card. */
export function DowntimeEventDetail({ info }: { info: DowntimeEventInfo }) {
  const outOfService = info.conditionValue === 'out_of_service';
  const ownWindow = info.scope === 'bench';
  const { data: benchChoices } = useGetBookingBenchChoicesQuery(undefined, { skip: !ownWindow });
  const bench = ownWindow ? benchChoices?.find((choice) => choice.id === info.benchIds?.[0]) : undefined;
  // The calendar answer leaves the notes out, because only lab operators may read them.
  const mayReadNotes = usePermission('lab_operations.manage');
  const { currentData: record } = useGetDowntimeByIdQuery(info.downtimeId ?? 0, { skip: !mayReadNotes || !info.downtimeId });
  const resourceLabel = bench
    ? formatBenchLabel(bench.sku, bench.name, (bench.computers ?? []).map((computer) => computer.name || computer.sku))
    : info.scope
      ? `Whole ${info.scope}`
      : undefined;

  return (
    <div style={{ width: 300 }}>
      <div
        className={outOfService ? 'lm-tone-downtime-oos' : 'lm-tone-downtime-maint'}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '8px 10px 6px 10px',
          borderBottom: '1px solid var(--lm-border)',
          borderRadius: '8px 8px 0 0',
          backgroundColor: 'var(--lm-downtime-bg)',
          borderLeft: '4px solid var(--lm-downtime-solid)',
        }}
      >
        <Typography.Text strong style={{ fontSize: 'var(--lm-text-md)', color: 'var(--lm-text)', margin: 0 }}>
          <span style={{ color: 'var(--lm-downtime-fg)', marginRight: 6 }}>
            {outOfService ? <ExclamationCircleOutlined /> : <ToolOutlined />}
          </span>
          {info.condition || 'Unavailable'}
        </Typography.Text>
        <span style={{ color: 'var(--lm-downtime-fg)', fontSize: 'var(--lm-text-xs)', fontWeight: 600, whiteSpace: 'nowrap' }}>
          {phase(info)}
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '8px 10px 10px' }}>
        <Typography.Text style={lineStyle}><TagOutlined /> {info.reason || 'Maintenance'}</Typography.Text>
        <Typography.Text style={lineStyle}><ClockCircleOutlined /> {formatWindow(info.start, info.end, info.openEnded)}</Typography.Text>
        {resourceLabel && <Typography.Text style={lineStyle}><DesktopOutlined /> {resourceLabel}</Typography.Text>}
        {info.labOperatorsMayBook && (
          <Typography.Text style={lineStyle}><UnlockOutlined /> Lab operators can still book</Typography.Text>
        )}
        {record?.notes && (
          <Typography.Text style={{ ...lineStyle, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            <FileTextOutlined /> {record.notes}
          </Typography.Text>
        )}
      </div>
    </div>
  );
}
