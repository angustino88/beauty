import dayjs from 'dayjs';
import { DatePicker } from '@/components/ui/controls';

interface WalkDateFieldProps {
  value: string | null;
  disabled: boolean;
  invalid?: boolean;
  onChange: (date: string) => void;
}

/** The day the place was walked, never in the future (I12). */
export function WalkDateField({ value, disabled, invalid, onChange }: WalkDateFieldProps) {
  return (
    <label className="tw:flex tw:max-w-52 tw:flex-col tw:gap-1 tw:text-sm">
      Walked on
      <DatePicker
        value={value ? dayjs(value) : null}
        disabled={disabled}
        allowClear={false}
        disabledDate={(day) => day.isAfter(dayjs(), 'day')}
        status={invalid ? 'error' : undefined}
        onChange={(day) => day && onChange(day.format('YYYY-MM-DD'))}
      />
    </label>
  );
}
