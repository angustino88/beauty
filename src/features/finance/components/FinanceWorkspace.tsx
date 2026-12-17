import type { ReactNode } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import styles from './FinanceWorkspace.module.css';

interface WorkspaceHeroProps {
  /** Kept for older callers; the app shell already shows the page path. */
  eyebrow?: string;
  title: string;
  description: string;
  /** Kept for older callers; the header shows the page's sidebar icon. */
  icon?: ReactNode;
  actions?: ReactNode;
}

/** The workspace pages' header: the shared PageHeader with the page's actions. */
export function WorkspaceHero({ title, description, actions }: WorkspaceHeroProps) {
  return <PageHeader title={title} description={description} controls={actions} wrapControls />;
}

interface MetricCardProps {
  label: string;
  value: ReactNode;
  note: string;
  icon: ReactNode;
  accent?: string;
  tint?: string;
}

/**
 * KPI card. `accent`/`tint` are accepted for compatibility but ignored: KPI cards
 * use the brand accent so the colour palette stays reserved for status.
 */
export function MetricCard({ label, value, note, icon }: MetricCardProps) {
  return (
    <div className={styles.metric}>
      <div className={styles.metricTop}>
        <span className={styles.metricLabel}>{label}</span>
        <span className={styles.metricIcon} aria-hidden="true">{icon}</span>
      </div>
      <div className={styles.metricValue} title={typeof value === 'string' ? value : undefined}>{value}</div>
      <div className={styles.metricNote}>{note}</div>
    </div>
  );
}

