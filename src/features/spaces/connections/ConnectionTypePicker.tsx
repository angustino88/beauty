import { useId } from 'react';
import type { ConnectionTypeEnum } from '@/shared/api/generated/api';
import { cn } from '@/shared/lib/utils';
import { ConnectionTypeIcon } from './connectionIcons';
import { CONNECTION_FAMILIES, shortTypeLabel } from './connectionText';
import styles from './Connections.module.css';

interface ConnectionTypePickerProps {
  /** Set by `Form.Item`. */
  value?: ConnectionTypeEnum;
  onChange?: (value: ConnectionTypeEnum) => void;
}

/** All types at a glance, by family; native radio buttons, so the arrow keys work. */
export function ConnectionTypePicker({ value, onChange }: ConnectionTypePickerProps) {
  const name = useId();
  return (
    <div className={styles.typeFamilies} role="radiogroup" aria-label="Connection type">
      {CONNECTION_FAMILIES.map(({ tone, label, options }) => (
        <div key={tone} className={cn(styles.typeFamily, styles[tone])} role="group" aria-label={label}>
          <span className={styles.typeFamilyName} aria-hidden="true">{label}</span>
          <div className={styles.typeChoices}>
            {options.map((option) => (
              <label key={option.value} className={styles.typeChoice} title={option.label}>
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
        </div>
      ))}
    </div>
  );
}
