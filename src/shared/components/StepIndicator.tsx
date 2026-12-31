import type { CSSProperties } from 'react';
import { CheckOutlined, LoadingOutlined } from '@/shared/icons';
import styles from './StepIndicator.module.css';

export interface StepIndicatorItem {
  title: string;
  /** One short line under the title: what it asks, or what was chosen. */
  detail?: string;
}

interface StepIndicatorProps {
  items: StepIndicatorItem[];
  /** Index of the step in progress. Steps before it show as done; `items.length` marks every step done. */
  current: number;
  /** The current step is working (checking, uploading): its marker shows a spinner instead of its number. */
  busy?: boolean;
  /** What the steps are for, read by screen readers. */
  label?: string;
  style?: CSSProperties;
}

const STATE_TEXT = { done: 'completed', current: 'current step', upcoming: 'not started' } as const;

/**
 * The app's one step indicator for multi-step dialogs: numbered markers joined by a line that fills as steps
 * finish. Done steps show a check, the current step is filled with the brand colour (a spinner while it works),
 * and upcoming steps are outlined.
 */
export function StepIndicator({ items, current, busy = false, label = 'Progress', style }: StepIndicatorProps) {
  return (
    <ol className={styles.steps} aria-label={label} style={style}>
      {items.map((item, index) => {
        const state = index < current ? 'done' : index === current ? 'current' : 'upcoming';
        return (
          <li
            key={item.title}
            className={`${styles.step} ${styles[state]}`}
            aria-current={state === 'current' ? 'step' : undefined}
          >
            <span className={styles.marker} aria-hidden="true">
              {state === 'done' ? <CheckOutlined /> : state === 'current' && busy ? <LoadingOutlined /> : index + 1}
            </span>
            <span className={styles.title}>
              {item.title}
              <span className={styles.srOnly}>{`, ${STATE_TEXT[state]}`}</span>
              {item.detail && <span className={styles.detail}>{item.detail}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
