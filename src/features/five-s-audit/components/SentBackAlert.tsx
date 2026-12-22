import type { FiveSAuditDetailRead } from '@/shared/api/generated/api';
import { InlineAlert } from '@/shared/notifications';

/** Why the reviewer sent the audit back, on every screen where the auditor corrects it. */
export function SentBackAlert({ audit }: { audit: FiveSAuditDetailRead }) {
  if (audit.status.value !== 'in_progress' || !audit.returned_count || !audit.review_comment) return null;
  const reviewer = audit.reviewer?.display_name || audit.reviewer?.username;
  return <InlineAlert variant="warning" title={reviewer ? `Sent back by ${reviewer}` : 'Sent back'} description={audit.review_comment} />;
}
