import type { ColumnType } from 'antd/es/table';
import { LastAuditCell } from './LastAuditCell';
import { toLastAudit } from '../utils/lastAudit';

/** "Last audit" table column for any row carrying the API's `last_audit`. */
export function lastAuditColumn<T extends { last_audit?: unknown }>(): ColumnType<T> {
  return {
    title: 'Last audit',
    key: 'last_audit',
    width: 190,
    render: (_: unknown, record: T) => <LastAuditCell value={toLastAudit(record.last_audit)} />,
  };
}
