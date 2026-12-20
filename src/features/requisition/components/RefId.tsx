import React from 'react';
import { Typography } from '@/components/ui/controls';
import styles from './RefId.module.css';

/**
 * A document identifier (RQN-000003, PR-2026-0097, PO-2026-045). Rendered without tabular figures, which in
 * Inter widen hyphens ("PO - 2026 - 045"), and with case-sensitive forms so hyphens sit at cap height.
 */
export const RefId: React.FC<{ value: string; copyable?: boolean; className?: string }> = ({ value, copyable, className }) =>
  copyable ? (
    <Typography.Text className={`${styles.refId} ${className ?? ''}`} copyable={{ text: value, tooltips: ['Copy', 'Copied'] }}>
      {value}
    </Typography.Text>
  ) : (
    <span className={`${styles.refId} ${className ?? ''}`}>{value}</span>
  );

/** Compact "label + identifier" for dense places such as table sub-lines: Company PO  PO-2026-045. */
export const RefLabeled: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <span className={styles.labeled}>
    <span className={styles.label}>{label}</span>
    <RefId value={value} />
  </span>
);
