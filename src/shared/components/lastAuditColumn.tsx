import type { ColumnType } from '@/components/ui/controls';
import { LastAuditCell } from './LastAuditCell';
import { toLastAudit } from '../utils/lastAudit';

/** "Last audit" table column for any row carrying the API's `last_audit` and the resource `uid`. */
export function lastAuditColumn<T extends { last_audit?: unknown; uid?: string | null }>(): ColumnType<T> {
  return {
    title: 'Last audit',
    key: 'last_audit',
    width: 150,
    render: (_: unknown, record: T) => (
      <LastAuditCell value={toLastAudit(record.last_audit)} uid={record.uid ?? undefined} />
    ),
  };
}
