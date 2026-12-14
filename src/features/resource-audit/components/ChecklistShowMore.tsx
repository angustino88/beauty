import styles from '../pages/ResourceAuditPage.module.css';

/** Rows mounted per batch in long checklists; more are added on demand. */
export const CHECKLIST_ROW_BATCH = 300;

export function ChecklistShowMore({ remaining, onMore }: { remaining: number; onMore: () => void }) {
  if (remaining <= 0) return null;
  return (
    <button type="button" className={styles.checklistShowMore} onClick={onMore}>
      Show {Math.min(remaining, CHECKLIST_ROW_BATCH)} more · {remaining.toLocaleString()} not shown
    </button>
  );
}
