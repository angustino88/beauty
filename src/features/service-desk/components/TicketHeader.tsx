import { Button, Input, Tooltip, Typography } from '@/components/ui/controls';
import { CheckOutlined, CloseOutlined, EditOutlined } from '@/shared/icons';
import { formatDateTime } from '@/shared/utils/formatDate';
import { type TicketDetailRead } from '@/shared/api/generated/api';
import { TicketWorkflow } from './TicketWorkflow';
import {
  TicketPriorityBadge,
  TicketSlaBadge,
  TicketStatusBadge,
  TicketTypeBadge,
  TicketUserChip,
} from './TicketBadges';
import styles from './ServiceDeskTickets.module.css';
import type { RunTicketWrite, TicketFieldPatch } from '../ticketWriteQueue';

/** Subject, state, workflow and the facts of a ticket. */
export function TicketHeader({
  ticket,
  currentState,
  runTicketWrite,
  isSaving,
  isEditingSubject,
  subjectDraft,
  setSubjectDraft,
  handleFieldPatch,
  setIsEditingSubject,
  canEditRequestText,
}: {
  ticket: TicketDetailRead;
  currentState: string;
  runTicketWrite: RunTicketWrite;
  isSaving: (field: string) => boolean;
  isEditingSubject: boolean;
  subjectDraft: string;
  setSubjectDraft: (subject: string) => void;
  handleFieldPatch: TicketFieldPatch;
  setIsEditingSubject: (editing: boolean) => void;
  canEditRequestText: boolean;
}) {
  return (
    <section className={styles.headerCard} aria-label="Ticket overview">
      <div className={styles.headerBadgesRow}>
        <div className={styles.badgeGroup}>
          <span className={styles.ticketKeyPill}>{ticket.key}</span>
          <TicketStatusBadge status={ticket.status} systemState={currentState} isFinal={ticket.is_status_final} />
          {ticket.priority && (
            <TicketPriorityBadge priority={ticket.priority} />
          )}
          <TicketTypeBadge ticketType={ticket.ticket_type} />
          <TicketSlaBadge sla={ticket.sla} status={ticket.status} />
        </div>

        <TicketWorkflow ticket={ticket} runTicketWrite={runTicketWrite} isSaving={isSaving('status')} />
      </div>

      {/* Ticket Subject with Inline Edit */}
      <div className={styles.titleRow}>
        {isEditingSubject ? (
          <div className={styles.titleEditBox}>
            <Input
              aria-label="Edit ticket subject"
              disabled={isSaving('subject')}
              value={subjectDraft}
              maxLength={200}
              onChange={(e) => setSubjectDraft(e.target.value)}
              onPressEnter={() => {
                const trimmed = subjectDraft.trim();
                if (!trimmed) return;
                void handleFieldPatch(
                  'subject',
                  { subject: trimmed },
                  'Subject updated',
                ).then((ok) => {
                  if (ok) setIsEditingSubject(false);
                });
              }}
            />
            <Button
              type="primary"
              size="small"
              icon={<CheckOutlined />}
              loading={isSaving('subject')}
              disabled={!subjectDraft.trim()}
              onClick={() => {
                void handleFieldPatch(
                  'subject',
                  { subject: subjectDraft.trim() },
                  'Subject updated',
                ).then((ok) => {
                  if (ok) setIsEditingSubject(false);
                });
              }}
            >
              Save
            </Button>
            <Button
              size="small"
              icon={<CloseOutlined />}
              disabled={isSaving('subject')}
              onClick={() => setIsEditingSubject(false)}
            >
              Cancel
            </Button>
          </div>
        ) : (
          <>
            <h1 className="tw:heading tw:wrap-anywhere">{ticket.subject}</h1>
            {canEditRequestText && (
              <Tooltip title="Edit subject">
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined />}
                  aria-label="Edit subject"
                  onClick={() => {
                    setSubjectDraft(ticket.subject);
                    setIsEditingSubject(true);
                  }}
                />
              </Tooltip>
            )}
          </>
        )}
      </div>

      {/* Metadata Summary Bar */}
      <div className={styles.headerMetaBar}>
        <div className={styles.metaFacts}>
          <span className={styles.metaFactItem}>
            <span>Requester:</span>
            <TicketUserChip user={ticket.requester} />
          </span>
          <span>·</span>
          <span>Opened {formatDateTime(ticket.created_at)}</span>
          {ticket.reopen_count ? (
            <>
              <span>·</span>
              <span>Reopened {ticket.reopen_count}×</span>
            </>
          ) : null}
        </div>
        <Typography.Text type="secondary" style={{ fontSize: 'var(--lm-text-xs)' }}>
          Last updated {formatDateTime(ticket.updated_at)}
        </Typography.Text>
      </div>
    </section>
  );
}
