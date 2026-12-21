import type React from 'react';
import { DatePicker } from '@/components/ui/controls';
import dayjs, { type Dayjs } from 'dayjs';
import type { DayRange } from '@/shared/utils/dateRange';

// Functions, so the ranges are computed when picked rather than when the page loaded.
const PRESETS: { label: string; value: () => [Dayjs, Dayjs] }[] = [
  { label: 'Today', value: () => [dayjs().startOf('day'), dayjs().endOf('day')] },
  { label: 'Last 7 days', value: () => [dayjs().subtract(6, 'day').startOf('day'), dayjs().endOf('day')] },
  { label: 'Last 30 days', value: () => [dayjs().subtract(29, 'day').startOf('day'), dayjs().endOf('day')] },
  { label: 'This month', value: () => [dayjs().startOf('month'), dayjs().endOf('month')] },
  { label: 'Next 30 days', value: () => [dayjs().startOf('day'), dayjs().add(29, 'day').endOf('day')] },
];

type DateRangeFilterProps = {
  /** What the dates are, shown inside the field: "Requested", "Required by", "Received". */
  label: string;
  value: DayRange;
  onChange: (range: DayRange) => void;
};

/** A register's date range filter: DD MMM YYYY, either end may stay open, with quick ranges. */
export const DateRangeFilter: React.FC<DateRangeFilterProps> = ({ label, value, onChange }) => (
  <DatePicker.RangePicker
    aria-label={`Filter by ${label.toLowerCase()} date`}
    prefix={<span style={{ color: 'var(--lm-text-tertiary)' }}>{label}</span>}
    format="DD MMM YYYY"
    placeholder={['Start date', 'End date']}
    allowEmpty={[true, true]}
    presets={PRESETS}
    value={value.from || value.to ? [value.from ? dayjs(value.from) : null, value.to ? dayjs(value.to) : null] : null}
    onChange={(range) => onChange({ from: range?.[0]?.format('YYYY-MM-DD'), to: range?.[1]?.format('YYYY-MM-DD') })}
    style={{ width: 340 }}
  />
);
