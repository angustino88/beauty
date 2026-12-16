import React from 'react';
import styles from './CreateRequisitionModal.module.css';

/** A titled block of a requisition form: a heading, an optional one-line hint, then its fields. */
export const FormSection: React.FC<{ title: string; hint?: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode }> = ({
  title,
  hint,
  aside,
  children,
}) => (
  <section className={styles.section} aria-label={title}>
    <header className={styles.sectionHead}>
      <div>
        <h3 className={styles.sectionTitle}>{title}</h3>
        {hint ? <p className={styles.sectionHint}>{hint}</p> : null}
      </div>
      {aside}
    </header>
    {children}
  </section>
);
