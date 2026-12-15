import { Button, Modal, Popconfirm, Space, Typography } from 'antd';
import dayjs from 'dayjs';
import { useGetRequisitionAuditEventsQuery, useGetRequisitionAuditIntegrityQuery } from '../receivingApi';
import { cellValue, displayValue, parseCell, SHEET_COLUMNS } from '../sheet';
import type { IRequisitionItem, IRequisitionPriority, SheetField } from '../types';

interface Props {
  id: number;
  line: IRequisitionItem;
  currency: string;
  priorities: IRequisitionPriority[];
  onClose: () => void;
  onRestore?: (field: SheetField, value: ReturnType<typeof cellValue>) => void;
}

export function LineHistory({ id, line, currency, priorities, onClose, onRestore }: Props) {
  const events = useGetRequisitionAuditEventsQuery(id, { refetchOnMountOrArgChange: true });
  const integrity = useGetRequisitionAuditIntegrityQuery(id, { refetchOnMountOrArgChange: true });
  const changes = (events.currentData ?? []).filter(event => event.item_id === line.id && event.entity_type === 'requisition_item').reverse();
  const verified = !integrity.isFetching && !integrity.isError && integrity.currentData?.is_valid && !events.isFetching && !events.isError;
  return (
    <Modal open title={'Line history · ' + line.description} onCancel={onClose} footer={null}>
      {!verified && <p>Restoring requires verified history.</p>}
      {events.isError ? 'History is unavailable.' : events.isFetching ? 'Loading history…' : !changes.length ? 'No changes in the available history.' : null}
      {changes.map(event => {
        const before = event.before as Record<string, unknown> | null;
        const after = event.after as Record<string, unknown> | null;
        return (
          <section key={event.id} style={{ marginBlock: 16 }}>
            <Typography.Text strong>{event.actor?.name || event.actor_ref} · {dayjs(event.occurred_at).format('DD MMM YYYY, HH:mm')}</Typography.Text>
            {SHEET_COLUMNS.map(({ field, label }) => {
              const key = field === 'priority_id' ? 'priority' : field;
              const previous = before?.[key];
              const next = after?.[key];
              if (JSON.stringify(previous) === JSON.stringify(next)) return null;
              const describe = (value: unknown) => typeof value === 'object' && value ? String((value as { code?: string }).code ?? '') : String(value ?? '');
              const parsed = parseCell(field, describe(previous), priorities);
              const current = cellValue(line, field);
              const canRestore = verified && onRestore && previous !== undefined && parsed.ok && parsed.value !== current
                && (field !== 'unit_price' || before?.currency === currency);
              return (
                <div key={field} style={{ overflowWrap: 'anywhere' }}>
                  <Space wrap>
                    <span>{label} · {describe(previous) || '—'} → {describe(next) || '—'}</span>
                    {canRestore && parsed.ok && (
                      <Popconfirm title={'Restore ' + label + '?'}
                        description={'Replace ' + (displayValue(field, current, priorities) || 'blank') + ' with ' + (describe(previous) || 'blank')}
                        onConfirm={() => onRestore?.(field, parsed.value)}>
                        <Button size="small">Restore previous</Button>
                      </Popconfirm>
                    )}
                  </Space>
                </div>
              );
            })}
          </section>
        );
      })}
    </Modal>
  );
}
