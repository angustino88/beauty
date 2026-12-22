/** Routes of the 5S audit pages. */
export type AuditView = 'run' | 'enter' | 'sheet' | 'report';

export const FIVE_S_HOME = '/five-s';
export const FIVE_S_FIXES = '/five-s/fixes';
export const FIVE_S_SCHEDULES = '/five-s/schedules';
export const FIVE_S_CHECKLISTS = '/five-s/checklists';

export function checklistPath(templateId: number): string {
  return `${FIVE_S_CHECKLISTS}/${templateId}`;
}

export function auditPath(id: number, view: AuditView = 'run'): string {
  return view === 'run' ? `/five-s/audits/${id}` : `/five-s/audits/${id}/${view}`;
}

/** Where an audit opens from a list: its report once scored, its entry screen while in progress. */
export function openAuditPath(audit: { id: number; status?: { value: string } | null; entry_mode?: { value: string } | null }): string {
  const status = audit.status?.value;
  if (status === 'submitted' || status === 'reviewed' || status === 'cancelled') return auditPath(audit.id, 'report');
  if (status === 'scheduled') return auditPath(audit.id);
  return audit.entry_mode?.value === 'paper' ? auditPath(audit.id, 'enter') : auditPath(audit.id);
}
