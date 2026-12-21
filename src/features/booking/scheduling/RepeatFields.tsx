import { Checkbox, DatePicker, InputNumber, Radio, Select, Space, Switch, Typography } from '@/components/ui/controls';
import dayjs from 'dayjs';
import {
  MAX_SERIES_OCCURRENCES,
  MAX_SERIES_SPAN_DAYS,
  WEEKDAY_LABELS,
  describeRepeat,
  type IsoWeekday,
  type RepeatValues,
} from './scheduling';

interface RepeatFieldsProps {
  value: RepeatValues;
  onChange: (value: RepeatValues) => void;
  /** Weekday of the first booking, used when no weekday is ticked. */
  firstDay: IsoWeekday;
  firstDate?: string;
  problem?: string | null;
}

const DAYS = Object.entries(WEEKDAY_LABELS).map(([value, label]) => ({ value: Number(value) as IsoWeekday, label }));

/** "Repeat weekly" controls under the booking form (P2.1). Each date becomes an ordinary booking. */
export function RepeatFields({ value, onChange, firstDay, firstDate, problem }: RepeatFieldsProps) {
  const set = (patch: Partial<RepeatValues>) => onChange({ ...value, ...patch });
  const start = firstDate ? dayjs(firstDate) : dayjs();

  return (
    <div style={{ borderTop: '1px solid var(--lm-border)', paddingTop: 12, marginTop: 4 }}>
      <Space align="center">
        <Switch
          checked={value.enabled}
          onChange={(enabled) => set({ enabled, weekdays: enabled && !value.weekdays.length ? [firstDay] : value.weekdays })}
          aria-label="Repeat weekly"
        />
        <Typography.Text strong>Repeat weekly</Typography.Text>
      </Space>
      {value.enabled && (
        <Space direction="vertical" size={10} style={{ display: 'flex', marginTop: 12 }}>
          <Space wrap>
            <Typography.Text type="secondary">On</Typography.Text>
            <Checkbox.Group
              options={DAYS}
              value={value.weekdays}
              onChange={(days) => set({ weekdays: days as IsoWeekday[] })}
            />
          </Space>
          <Space wrap>
            <Typography.Text type="secondary">Every</Typography.Text>
            <Select
              style={{ width: 130 }}
              value={value.intervalWeeks}
              onChange={(intervalWeeks) => set({ intervalWeeks })}
              options={[1, 2, 3, 4].map((n) => ({ value: n, label: n === 1 ? 'week' : `${n} weeks` }))}
            />
          </Space>
          <Radio.Group value={value.end} onChange={(event) => set({ end: event.target.value })}>
            <Space direction="vertical">
              <Radio value="count">
                <Space>
                  For
                  <InputNumber
                    min={1}
                    max={MAX_SERIES_OCCURRENCES}
                    value={value.count}
                    disabled={value.end !== 'count'}
                    onChange={(count) => set({ count: count ?? undefined })}
                    aria-label="Number of bookings"
                  />
                  bookings
                </Space>
              </Radio>
              <Radio value="until">
                <Space>
                  Until
                  <DatePicker
                    value={value.until ? dayjs(value.until) : null}
                    disabled={value.end !== 'until'}
                    disabledDate={(day) =>
                      day.isBefore(start, 'day') || day.isAfter(start.add(MAX_SERIES_SPAN_DAYS, 'day'), 'day')
                    }
                    onChange={(day) => set({ until: day ? day.format('YYYY-MM-DD') : undefined })}
                  />
                </Space>
              </Radio>
            </Space>
          </Radio.Group>
          <Typography.Text type={problem ? 'danger' : 'secondary'}>
            {problem ?? `${describeRepeat(value, firstDay)}. Same time and bench each date; we check every date first.`}
          </Typography.Text>
        </Space>
      )}
    </div>
  );
}

export default RepeatFields;
