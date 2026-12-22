import { useState } from 'react';
import dayjs, { type Dayjs } from 'dayjs';
import { Button, Checkbox, DatePicker, Form, Input, Modal, Select } from '@/components/ui/controls';
import {
  useServiceDeskTicketsActionsStartOutageCreateByKeyMutation,
  useServiceDeskTicketsOutagesActionsCancelCreateByKeyOutageIdMutation,
  useServiceDeskTicketsOutagesActionsRecordRepairCreateByKeyOutageIdMutation,
  useServiceDeskTicketsOutagesActionsVerifyCreateByKeyOutageIdMutation,
  type StartOutageRequest,
  type TicketDetailRead,
  type TicketOutageRead,
  type VerifyRepairRequest,
} from '@/shared/api/generated/api';
import { InlineAlert, notify } from '@/shared/notifications';
import { StatusBadge } from '@/shared/components/StatusBadge';
import type { StatusTone } from '@/shared/status/statusTone';
import { formatDateTime } from '@/shared/utils/formatDate';
import { userLabel } from '@/shared/utils/userRef';
import { apiErrorMessage } from '../attachments';
import { outageCandidates } from '../ticketWorkflowView';
import sidebar from './ServiceDeskTickets.module.css';
import styles from './TicketWork.module.css';

type Step = 'start' | 'repair' | 'pass' | 'fail' | 'cancel';

interface Draft {
  step: Step;
  outageId?: number;
  resourceKey?: string;
  text: string;
  cancelBookings: boolean;
  serviceKind: NonNullable<VerifyRepairRequest['service_kind']>;
  nextDue: Dayjs | null;
  certificate: string;
}

const STEP_TEXT: Record<Step, { title: string; ok: string; label: string; isTextRequired: boolean; done: string }> = {
  start: { title: 'Take out of service', ok: 'Take out of service', label: 'What is wrong?', isTextRequired: true, done: 'Resource taken out of service' },
  repair: { title: 'Record repair', ok: 'Record repair', label: 'What was repaired?', isTextRequired: true, done: 'Repair recorded. Verify it to put the resource back in use' },
  pass: { title: 'Repair works: back in use', ok: 'Put back in use', label: 'Check notes (optional)', isTextRequired: false, done: 'Repair verified. The resource is back in use' },
  fail: { title: 'Repair did not work', ok: 'Keep out of service', label: 'What is still wrong?', isTextRequired: true, done: 'Check recorded. The resource stays out of service' },
  cancel: { title: 'Cancel this outage', ok: 'Cancel outage', label: 'Why was it recorded by mistake?', isTextRequired: true, done: 'Outage cancelled' },
};

const OUTAGE_TONES: Record<string, StatusTone> = {
  out_of_service: 'danger',
  repaired: 'warning',
  returned: 'success',
  cancelled: 'neutral',
  released: 'neutral',
};

const SERVICE_KINDS: { value: Draft['serviceKind']; label: string }[] = [
  { value: 'inspection', label: 'Inspection' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'calibration', label: 'Calibration' },
  { value: 'safety_test', label: 'Safety test' },
];

function errorCode(error: unknown): string | undefined {
  return (error as { data?: { error?: { code?: string } } } | undefined)?.data?.error?.code;
}

/** Out of service, repaired, verified, back in use: each step for the resources of this ticket. */
export function TicketOutages({ ticket, onChanged }: { ticket: TicketDetailRead; onChanged: () => Promise<unknown> }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<{ message: string; isBookingConflict: boolean } | null>(null);
  const [startOutage, startState] = useServiceDeskTicketsActionsStartOutageCreateByKeyMutation();
  const [recordRepair, repairState] = useServiceDeskTicketsOutagesActionsRecordRepairCreateByKeyOutageIdMutation();
  const [verify, verifyState] = useServiceDeskTicketsOutagesActionsVerifyCreateByKeyOutageIdMutation();
  const [cancel, cancelState] = useServiceDeskTicketsOutagesActionsCancelCreateByKeyOutageIdMutation();
  const busy = startState.isLoading || repairState.isLoading || verifyState.isLoading || cancelState.isLoading;

  const outages = ticket.outages ?? [];
  const canManage = ticket.can_manage_outages;
  const candidates = canManage && !ticket.is_status_final ? outageCandidates(ticket.resource_links ?? [], outages) : [];
  if (!outages.length && !candidates.length) return null;

  const begin = (step: Step, outageId?: number) => {
    setError(null);
    setDraft({
      step,
      outageId,
      resourceKey: candidates.length === 1 ? `${candidates[0].type}:${candidates[0].id}` : undefined,
      text: '',
      cancelBookings: false,
      serviceKind: 'inspection',
      nextDue: null,
      certificate: '',
    });
  };
  const update = (change: Partial<Draft>) => setDraft((current) => (current ? { ...current, ...change } : current));

  const send = async (current: Draft) => {
    const text = current.text.trim();
    const target = { key: ticket.key, outageId: current.outageId ?? 0 };
    switch (current.step) {
      case 'start': {
        const resource = candidates.find(({ type, id }) => `${type}:${id}` === current.resourceKey);
        if (!resource) throw new Error('Choose a resource.');
        return startOutage({
          key: ticket.key,
          startOutageRequest: {
            resource_type: resource.type as StartOutageRequest['resource_type'],
            resource_id: resource.id,
            reason: text,
            cancel_conflicting_bookings: current.cancelBookings,
          },
        }).unwrap();
      }
      case 'repair':
        return recordRepair({ ...target, recordRepairRequest: { notes: text } }).unwrap();
      case 'cancel':
        return cancel({ ...target, cancelOutageRequest: { reason: text } }).unwrap();
      case 'fail':
        return verify({ ...target, verifyRepairRequest: { is_passed: false, notes: text } }).unwrap();
      case 'pass':
        return verify({
          ...target,
          verifyRepairRequest: {
            is_passed: true,
            notes: text,
            service_kind: current.serviceKind,
            next_due_at: current.nextDue?.startOf('day').toISOString(),
            certificate_no: current.certificate.trim() || undefined,
          },
        }).unwrap();
    }
  };

  const save = async () => {
    if (!draft || busy) return;
    setError(null);
    try {
      await send(draft);
      notify.success(STEP_TEXT[draft.step].done);
      setDraft(null);
      await onChanged();
    } catch (failure) {
      setError({ message: apiErrorMessage(failure), isBookingConflict: errorCode(failure) === 'downtime_booking_conflict' });
    }
  };

  const text = draft ? STEP_TEXT[draft.step] : STEP_TEXT.start;
  return (
    <section className={sidebar.panelCard} aria-label="Repair status">
      <header className={sidebar.panelHeader}>
        <h2 className={sidebar.panelTitle}>Repair status</h2>
        {candidates.length > 0 && <Button size="small" danger onClick={() => begin('start')}>Take out of service</Button>}
      </header>
      <div className={styles.body}>
        {!outages.length && <p className={styles.meta}>The linked resources are in service.</p>}
        {outages.map((outage) => (
          <div key={outage.id} className={styles.outage}>
            <div className={styles.outageHead}>
              <span>{outage.resource.name}</span>
              <StatusBadge fit tone={OUTAGE_TONES[outage.status.value]} label={outage.status.label} />
            </div>
            <OutageHistory outage={outage} />
            {canManage && outage.is_open && (
              <div className={styles.actions}>
                {outage.status.value === 'repaired' ? (
                  <>
                    <Button type="primary" onClick={() => begin('pass', outage.id)}>Repair works</Button>
                    <Button onClick={() => begin('fail', outage.id)}>Still broken</Button>
                  </>
                ) : (
                  <Button type="primary" onClick={() => begin('repair', outage.id)}>Record repair</Button>
                )}
                <Button type="text" onClick={() => begin('cancel', outage.id)}>Recorded by mistake</Button>
              </div>
            )}
          </div>
        ))}
      </div>
      <Modal
        title={text.title}
        open={draft !== null}
        onCancel={() => setDraft(null)}
        onOk={() => void save()}
        okText={text.ok}
        okButtonProps={{
          danger: draft?.step === 'start' || draft?.step === 'cancel',
          disabled: Boolean(draft && ((text.isTextRequired && !draft.text.trim()) || (draft.step === 'start' && !draft.resourceKey))),
        }}
        confirmLoading={busy}
        closable={!busy}
        keyboard={!busy}
        mask={{ closable: !busy }}
        destroyOnHidden
      >
        {draft && (
          <Form layout="vertical" disabled={busy}>
            {error && <InlineAlert variant="error" title="Could not save" description={error.message} />}
            {draft.step === 'start' && (
              <Form.Item label="Resource" required>
                <Select<string>
                  aria-label="Resource to take out of service"
                  value={draft.resourceKey}
                  options={candidates.map(({ type, id, name }) => ({ value: `${type}:${id}`, label: name }))}
                  onChange={(resourceKey) => update({ resourceKey })}
                />
              </Form.Item>
            )}
            <Form.Item label={text.label} required={text.isTextRequired}>
              <Input.TextArea aria-label={text.label} rows={3} maxLength={1000} value={draft.text} onChange={(event) => update({ text: event.target.value })} />
            </Form.Item>
            {draft.step === 'start' && error?.isBookingConflict && (
              <Checkbox checked={draft.cancelBookings} onChange={(event) => update({ cancelBookings: event.target.checked })}>
                Cancel the bookings that overlap this outage
              </Checkbox>
            )}
            {draft.step === 'pass' && (
              <>
                <Form.Item label="Record this check as">
                  <Select<Draft['serviceKind']> aria-label="Record this check as" value={draft.serviceKind} options={SERVICE_KINDS} onChange={(serviceKind) => update({ serviceKind })} />
                </Form.Item>
                <Form.Item label="Next due date (optional)" extra="Leave empty to keep the current schedule.">
                  <DatePicker aria-label="Next due date" style={{ width: '100%' }} minDate={dayjs().add(1, 'day')} value={draft.nextDue} onChange={(nextDue) => update({ nextDue })} />
                </Form.Item>
                <Form.Item label="Certificate number (optional)">
                  <Input aria-label="Certificate number" maxLength={100} value={draft.certificate} onChange={(event) => update({ certificate: event.target.value })} />
                </Form.Item>
              </>
            )}
          </Form>
        )}
      </Modal>
    </section>
  );
}

function OutageHistory({ outage }: { outage: TicketOutageRead }) {
  const line = (label: string, at: string | null | undefined, by: TicketOutageRead['started_by'], notes?: string) =>
    at ? (
      <p className={styles.meta}>
        {label} {formatDateTime(at)}{by ? ` by ${userLabel(by) || by.username}` : ''}{notes ? `: ${notes}` : ''}
      </p>
    ) : null;
  return (
    <>
      {line('Out of service since', outage.started_at, outage.started_by, outage.reason)}
      {line('Repaired', outage.repaired_at, outage.repaired_by, outage.repair_notes)}
      {line('Last checked', outage.verified_at, outage.verified_by, outage.verification_notes)}
    </>
  );
}
