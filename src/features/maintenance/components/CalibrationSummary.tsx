import { useState } from 'react';
import { Button, Typography } from '@/components/ui/controls';
import { FileProtectOutlined, PlusOutlined } from '@/shared/icons';
import { formatDate } from '@/shared/utils/formatDate';
import { calibrationPlanLabel } from '../calibrationPlan';
import { calibrationStatusOf, daysUntil, dueLabel, type CalibrationStatus } from '../serviceRecords';
import RecordServiceModal from './RecordServiceModal';
import { CalibrationStatusTag } from './ServiceHistory';

interface CalibrationFacts {
  is_calibration_required?: unknown;
  calibration_interval_months?: unknown;
  last_calibrated_at?: unknown;
  next_calibration_due_at?: unknown;
  calibration_status?: unknown;
}

const text = (value: unknown): string | null => (typeof value === 'string' && value ? value : null);

/** What the status means for the person reading the details, in one sentence. */
function statusHint(status: CalibrationStatus | null, nextDue: string | null): string {
  switch (status) {
    case 'overdue':
      return 'The calibration date has passed. The unit cannot be lent or set up on a bench until a calibration is recorded.';
    case 'needed':
      return 'No passing calibration on record. Record the last calibration so the next due date is tracked.';
    case 'due_soon':
      return `Due ${formatDate(nextDue)}. Plan it with the vendor or in-house now.`;
    case 'ok':
      return nextDue ? `Calibrated. Next due ${formatDate(nextDue)}.` : 'Calibrated. No fixed next date.';
    default:
      return '';
  }
}

/**
 * The calibration plan and state of one equipment unit, shown in its details with a "Record calibration" button.
 * Renders nothing for a unit that does not need calibration.
 */
export function CalibrationSummary({
  record, equipmentId, equipmentName, canManage,
}: {
  record: CalibrationFacts;
  equipmentId: number;
  equipmentName?: string;
  canManage: boolean;
}) {
  const [recording, setRecording] = useState(false);
  if (!record.is_calibration_required) return null;
  const status = calibrationStatusOf(record);
  const interval = typeof record.calibration_interval_months === 'number' ? record.calibration_interval_months : null;
  const last = text(record.last_calibrated_at);
  const nextDue = text(record.next_calibration_due_at);
  const due = dueLabel(daysUntil(nextDue));
  const facts: [string, string][] = [
    ['Plan', calibrationPlanLabel(true, interval)],
    ['Last calibrated', last ? formatDate(last) : 'Never recorded'],
    ['Next due', nextDue ? `${formatDate(nextDue)}${due ? ` · ${due}` : ''}` : interval ? 'After the first calibration' : 'No fixed date'],
  ];

  return (
    <section
      aria-label="Calibration"
      style={{
        marginTop: 16,
        padding: 12,
        border: '1px solid var(--lm-border)',
        borderRadius: 'var(--lm-radius-md)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <FileProtectOutlined />
          <h3 style={{ margin: 0, fontSize: 'var(--lm-text-md)', fontWeight: 'var(--lm-weight-strong)' }}>Calibration</h3>
          <CalibrationStatusTag status={status} />
        </div>
        {canManage && (
          <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => setRecording(true)}>
            Record calibration
          </Button>
        )}
      </div>
      <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, margin: '12px 0 0' }}>
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt style={{ fontSize: 'var(--lm-text-xs)', color: 'var(--lm-text-tertiary)' }}>{label}</dt>
            <dd style={{ margin: 0 }}>{value}</dd>
          </div>
        ))}
      </dl>
      {status && (
        <Typography.Paragraph type="secondary" style={{ margin: '8px 0 0', fontSize: 'var(--lm-text-xs)' }}>
          {statusHint(status, nextDue)}
        </Typography.Paragraph>
      )}
      {recording && (
        <RecordServiceModal
          open
          resourceType="equipment"
          resourceId={equipmentId}
          resourceName={equipmentName}
          defaultKind="calibration"
          title={`Record calibration · ${equipmentName || `Equipment #${equipmentId}`}`}
          intervalMonths={interval}
          onClose={() => setRecording(false)}
        />
      )}
    </section>
  );
}

/** Equipment list cell: status tag and the next due date, or the plan when nothing is recorded yet. */
export function CalibrationCell({ record }: { record: CalibrationFacts }) {
  if (!record.is_calibration_required) return <Typography.Text type="secondary">Not required</Typography.Text>;
  const status = calibrationStatusOf(record);
  const nextDue = text(record.next_calibration_due_at);
  const due = dueLabel(daysUntil(nextDue));
  const plan = calibrationPlanLabel(true, record.calibration_interval_months);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'flex-start' }}>
      <CalibrationStatusTag status={status} />
      <Typography.Text type="secondary" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
        {nextDue ? `${formatDate(nextDue)}${due ? ` · ${due}` : ''}` : plan}
      </Typography.Text>
    </div>
  );
}
