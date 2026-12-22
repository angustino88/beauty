import { useState } from 'react';
import { Button, Form, Input, Modal, Select } from '@/components/ui/controls';
import {
  useServiceDeskStatusesOptionsRetrieveQuery,
  useServiceDeskTeamsOptionsRetrieveQuery,
  useServiceDeskTicketsBulkCreateMutation,
  type BulkTicketOperation,
  type ResolutionCodeEnum,
} from '@/shared/api/generated/api';
import { notify } from '@/shared/notifications';
import { apiErrorMessage } from '../attachments';
import { describeBulkResult } from '../ticketWorkflowView';
import { getResolutionOptions } from '../ticketPresentation';
import { ServiceDeskPeopleSelect } from './ServiceDeskPeopleSelect';
import styles from './TicketWork.module.css';

export interface SelectedTicket {
  id: number;
  key: string;
}

interface QueueBulkBarProps {
  selected: SelectedTicket[];
  priorityOptions: { value: number; label: string }[];
  /** Tickets to keep selected: none after a full success, the refused ones otherwise. */
  onDone: (remaining: SelectedTicket[]) => void;
  onClear: () => void;
}

interface StatusDraft {
  statusId: number;
  statusName: string;
  reason: string;
  outcome?: ResolutionCodeEnum;
  summary: string;
}

/** Assign, re-prioritise, move or change the status of the selected tickets in one request. */
export function QueueBulkBar({ selected, priorityOptions, onDone, onClear }: QueueBulkBarProps) {
  const [statusDraft, setStatusDraft] = useState<StatusDraft | null>(null);
  const [changeTickets, { isLoading }] = useServiceDeskTicketsBulkCreateMutation();
  const { data: teams } = useServiceDeskTeamsOptionsRetrieveQuery({});
  const { data: statuses } = useServiceDeskStatusesOptionsRetrieveQuery({});

  const apply = async (action: BulkTicketOperation['action'], data: BulkTicketOperation['data']) => {
    try {
      const response = await changeTickets({
        // Each ticket on its own: one that cannot change does not hold back the others.
        bulkTicketRequest: { mode: 'partial', operations: selected.map(({ id }) => ({ action, id, data })) },
      }).unwrap();
      const result = describeBulkResult(response.data, selected);
      if (result.failed.length) notify.warning(result.title, { description: result.description, duration: 10000 });
      else notify.success(result.title);
      setStatusDraft(null);
      onDone(result.failed);
    } catch (error) {
      notify.error('Unable to change the selected tickets', { description: apiErrorMessage(error) });
    }
  };

  return (
    <div className={styles.bulkBar} role="region" aria-label="Change selected tickets">
      <strong role="status">{selected.length} selected</strong>
      <ServiceDeskPeopleSelect<number | null>
        className={styles.bulkSelect}
        aria-label="Assign selected tickets"
        assigneesOnly
        placeholder="Assign to…"
        value={null}
        disabled={isLoading}
        onChange={(assigneeId) => {
          if (typeof assigneeId === 'number') void apply('assign', { assignee_id: assigneeId });
        }}
      />
      <Select<number | null>
        className={styles.bulkSelect}
        aria-label="Set priority of selected tickets"
        placeholder="Set priority…"
        value={null}
        disabled={isLoading}
        options={priorityOptions}
        onChange={(priorityId) => {
          if (priorityId) void apply('update', { priority_id: priorityId });
        }}
      />
      <Select<number | null>
        className={styles.bulkSelect}
        aria-label="Move selected tickets to a team"
        placeholder="Move to team…"
        value={null}
        disabled={isLoading}
        options={(teams?.data ?? []).map(({ id, name }) => ({ value: id, label: name }))}
        onChange={(teamId) => {
          if (teamId) void apply('update', { team_id: teamId });
        }}
      />
      <Select<number | null>
        className={styles.bulkSelect}
        aria-label="Change status of selected tickets"
        placeholder="Change status…"
        value={null}
        disabled={isLoading}
        options={(statuses?.data ?? []).map(({ id, name }) => ({ value: id, label: name }))}
        onChange={(statusId) => {
          const status = statuses?.data.find(({ id }) => id === statusId);
          if (status) setStatusDraft({ statusId: status.id, statusName: status.name, reason: '', summary: '' });
        }}
      />
      <Button type="text" disabled={isLoading} onClick={onClear}>Clear selection</Button>

      <Modal
        title={`Change ${selected.length} ${selected.length === 1 ? 'ticket' : 'tickets'} to ${statusDraft?.statusName ?? ''}`}
        open={statusDraft !== null}
        onCancel={() => setStatusDraft(null)}
        okText="Change status"
        confirmLoading={isLoading}
        onOk={() => {
          if (!statusDraft) return;
          void apply('transition', {
            to_status_id: statusDraft.statusId,
            reason: statusDraft.reason.trim() || undefined,
            resolution_code: statusDraft.outcome,
            resolution_summary: statusDraft.summary.trim() || undefined,
          });
        }}
        destroyOnHidden
      >
        {statusDraft && (
          <Form layout="vertical" disabled={isLoading}>
            <p className={styles.meta}>The same reason and outcome are saved on every ticket. Resolving needs an outcome and a summary.</p>
            <Form.Item label="Reason">
              <Input.TextArea aria-label="Reason" rows={2} maxLength={1000} value={statusDraft.reason} onChange={(event) => setStatusDraft({ ...statusDraft, reason: event.target.value })} />
            </Form.Item>
            <Form.Item label="Outcome">
              <Select<ResolutionCodeEnum>
                aria-label="Outcome"
                allowClear
                placeholder="Only when resolving"
                value={statusDraft.outcome}
                options={getResolutionOptions('')}
                onChange={(outcome) => setStatusDraft({ ...statusDraft, outcome })}
              />
            </Form.Item>
            <Form.Item label="Outcome summary">
              <Input.TextArea aria-label="Outcome summary" rows={3} value={statusDraft.summary} onChange={(event) => setStatusDraft({ ...statusDraft, summary: event.target.value })} />
            </Form.Item>
          </Form>
        )}
      </Modal>
    </div>
  );
}
