import { useId } from 'react';
import type { ConnectionTypeEnum } from '@/shared/api/generated/api';
import { cn } from '@/shared/lib/utils';
import { ConnectionTypeIcon } from './connectionIcons';
import { CONNECTION_TYPE_OPTIONS, connectionTone, shortTypeLabel } from './connectionText';
import styles from './Connections.module.css';

interface ConnectionTypePickerProps {
  /** Set by `Form.Item`. */
  value?: ConnectionTypeEnum;
  onChange?: (value: ConnectionTypeEnum) => void;
}

/** All types at a glance; native radio buttons, so the arrow keys work. */
export function ConnectionTypePicker({ value, onChange }: ConnectionTypePickerProps) {
  const name = useId();
  return (
    <div className={styles.typeGrid} role="radiogroup" aria-label="Connection type">
      {CONNECTION_TYPE_OPTIONS.map((option) => (
        <label key={option.value} className={cn(styles.typeChoice, styles[connectionTone(option.value)])} title={option.label}>
          <input
            type="radio"
            className="tw:sr-only"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange?.(option.value)}
          />
          <ConnectionTypeIcon type={option.value} />
          {shortTypeLabel(option.label)}
        </label>
      ))}
    </div>
  );
}
