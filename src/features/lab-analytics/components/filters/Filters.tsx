import dayjs, { type Dayjs } from 'dayjs';
import { DatePicker, Segmented, Select } from '@/components/ui/controls';
import { DEFAULT_TIMEZONE, lastShownDay, toDurationBounds } from '../../utils';
import type { ChartDateParams, ChartDurationParams, ChartParams, StatisticUnit } from '../../types';
import styles from './Filters.module.css';

/*
 * Compact filter bars shown on each chart card (and again in the expanded view). Every change
 * applies at once; there is no submit button. The export button lives in the card header.
 */

const { RangePicker } = DatePicker;

const today = () => dayjs().tz(DEFAULT_TIMEZONE);

/** Ready-made periods; a custom range can be picked in the same calendar. */
const PERIOD_PRESETS = (): { label: string; value: [Dayjs, Dayjs] }[] => {
  const now = today();
  const lastWeek = now.startOf('isoWeek').subtract(1, 'week');
  const lastMonth = now.startOf('month').subtract(1, 'month');
  return [
    { label: 'Last 7 days', value: [now.subtract(6, 'day'), now] },
    { label: 'Last 30 days', value: [now.subtract(29, 'day'), now] },
    { label: 'Last 90 days', value: [now.subtract(89, 'day'), now] },
    { label: 'Last week', value: [lastWeek, lastWeek.endOf('isoWeek')] },
    { label: 'Last month', value: [lastMonth, lastMonth.endOf('month')] },
    { label: 'This year', value: [now.startOf('year'), now] },
  ];
};

const TOP_OPTIONS = [5, 10, 20, 50].map((value) => ({ value, label: `Top ${value}` }));

interface DurationFilterProps {
  filterParams?: Partial<ChartDurationParams>;
  onChange: (params: ChartDurationParams) => void;
}

interface DateFilterProps {
  filterParams?: Partial<ChartDateParams>;
  onChange: (params: ChartDateParams) => void;
}

interface UnitFilterProps {
  filterParams?: Partial<ChartParams>;
  onChange: (params: { unit: StatisticUnit }) => void;
}

function PeriodPicker({ endsAtGte, startsAtLt, onChange }: {
  endsAtGte?: string;
  startsAtLt?: string;
  onChange: (bounds: Pick<ChartDurationParams, 'ends_at_gte' | 'starts_at_lt'>) => void;
}) {
  const value: [Dayjs, Dayjs] | null = endsAtGte && startsAtLt
    ? [dayjs(endsAtGte).tz(DEFAULT_TIMEZONE), lastShownDay(startsAtLt)]
    : null;
  return (
    <RangePicker
      size="small"
      className={styles.period}
      value={value}
      allowClear={false}
      format="DD MMM YYYY"
      presets={PERIOD_PRESETS()}
      disabledDate={(day) => day.isAfter(today(), 'day')}
      onChange={(range) => {
        if (!range?.[0] || !range[1]) return;
        onChange(toDurationBounds(range[0].format('YYYY-MM-DD'), range[1].format('YYYY-MM-DD')));
      }}
      aria-label="Period"
    />
  );
}

/** Ranking charts: period, how many to show, and which end of the ranking. */
export function OrderRankDateFilter({ filterParams, onChange }: DurationFilterProps) {
  const current: ChartDurationParams = {
    ends_at_gte: filterParams?.ends_at_gte ?? '',
    starts_at_lt: filterParams?.starts_at_lt ?? '',
    top: filterParams?.top ?? 5,
    order: filterParams?.order ?? 'desc',
  };
  return (
    <div className={styles.bar} role="group" aria-label="Chart filters">
      <PeriodPicker
        endsAtGte={current.ends_at_gte}
        startsAtLt={current.starts_at_lt}
        onChange={(bounds) => onChange({ ...current, ...bounds })}
      />
      <Select
        size="small"
        className={styles.top}
        value={current.top}
        options={TOP_OPTIONS}
        onChange={(top) => onChange({ ...current, top })}
        aria-label="Number of entries"
        popupMatchSelectWidth={false}
      />
      <Segmented
        size="small"
        value={current.order}
        options={[
          { value: 'desc', label: 'Highest' },
          { value: 'asc', label: 'Lowest' },
        ]}
        onChange={(order) => onChange({ ...current, order: order as 'asc' | 'desc' })}
        aria-label="Ranking order"
      />
    </div>
  );
}

/** Period only. */
export function DatePeriodFilter({ filterParams, onChange }: DurationFilterProps) {
  return (
    <div className={styles.bar} role="group" aria-label="Chart filters">
      <PeriodPicker
        endsAtGte={filterParams?.ends_at_gte}
        startsAtLt={filterParams?.starts_at_lt}
        onChange={(bounds) => onChange({ ...filterParams, ...bounds } as ChartDurationParams)}
      />
    </div>
  );
}

/** Bucket size of a time series. */
export function DateUnitFilter({ filterParams, onChange }: UnitFilterProps) {
  return (
    <div className={styles.bar} role="group" aria-label="Chart filters">
      <Segmented
        size="small"
        value={filterParams?.unit || 'day'}
        options={[
          { value: 'day', label: 'Day' },
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
          { value: 'quarter', label: 'Quarter' },
          { value: 'year', label: 'Year' },
        ]}
        onChange={(unit) => onChange({ unit: unit as StatisticUnit })}
        aria-label="Group by"
      />
    </div>
  );
}

/** One snapshot day (storage is measured weekly). */
export function DateFilter({ filterParams, onChange }: DateFilterProps) {
  return (
    <div className={styles.bar} role="group" aria-label="Chart filters">
      <span className={styles.label}>Snapshot of</span>
      <DatePicker
        size="small"
        value={filterParams?.log_date ? dayjs(filterParams.log_date) : null}
        allowClear={false}
        format="DD MMM YYYY"
        disabledDate={(day) => day.isAfter(today(), 'day')}
        onChange={(day) => day && onChange({ ...filterParams, log_date: day.format('YYYY-MM-DD') } as ChartDateParams)}
        aria-label="Snapshot date"
      />
    </div>
  );
}
