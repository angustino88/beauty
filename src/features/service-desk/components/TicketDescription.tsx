import { Button, Input, Space, Typography } from '@/components/ui/controls';
import { EditOutlined, TagOutlined } from '@/shared/icons';
import { type TicketDetailRead } from '@/shared/api/generated/api';
import { ServiceDeskLabelSelect } from './ServiceDeskLabelSelect';
import styles from './ServiceDeskTickets.module.css';
import type { TicketFieldPatch } from '../ticketWriteQueue';

/** The request text and its labels, edited in place. */
export function TicketDescription({
  canEditRequestText,
  isEditingDescription,
  setDescriptionDraft,
  ticket,
  setIsEditingDescription,
  isSaving,
  descriptionDraft,
  handleFieldPatch,
  isEditingLabels,
  labelsDraft,
  setLabelsDraft,
  setIsEditingLabels,
  canManage,
}: {
  canEditRequestText: boolean;
  isEditingDescription: boolean;
  setDescriptionDraft: (description: string) => void;
  ticket: TicketDetailRead;
  setIsEditingDescription: (editing: boolean) => void;
  isSaving: (field: string) => boolean;
  descriptionDraft: string;
  handleFieldPatch: TicketFieldPatch;
  isEditingLabels: boolean;
  labelsDraft: number[];
  setLabelsDraft: (labels: number[]) => void;
  setIsEditingLabels: (editing: boolean) => void;
  canManage: boolean;
}) {
  return (
    <section className={styles.panelCard} aria-label="Ticket description">
      <header className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>Description</h2>
        {canEditRequestText && !isEditingDescription && (
          <Button
            type="text"
            size="small"
            icon={<EditOutlined />}
            onClick={() => {
              setDescriptionDraft(ticket.description);
              setIsEditingDescription(true);
            }}
          >
            Edit
          </Button>
        )}
      </header>
      <div className={styles.panelBody}>
        {isEditingDescription ? (
          <Space
            direction="vertical"
            size={10}
            style={{ width: '100%' }}
          >
            <Input.TextArea
              aria-label="Edit ticket description"
              disabled={isSaving('description')}
              rows={6}
              maxLength={10000}
              showCount
              value={descriptionDraft}
              onChange={(e) => setDescriptionDraft(e.target.value)}
            />
            <Space>
              <Button
                type="primary"
                size="small"
                loading={isSaving('description')}
                disabled={!descriptionDraft.trim()}
                onClick={() => {
                  void handleFieldPatch(
                    'description',
                    { description: descriptionDraft.trim() },
                    'Description updated',
                  ).then((ok) => {
                    if (ok) setIsEditingDescription(false);
                  });
                }}
              >
                Save description
              </Button>
              <Button
                size="small"
                disabled={isSaving('description')}
                onClick={() => setIsEditingDescription(false)}
              >
                Cancel
              </Button>
            </Space>
          </Space>
        ) : (
          <p className={styles.descriptionText}>
            {ticket.description || 'No description provided.'}
          </p>
        )}

        {/* Labels Bar */}
        <div className={styles.labelsSection}>
          <TagOutlined
            style={{ color: 'var(--lm-text-tertiary)', fontSize: 'var(--lm-text-sm)' }}
          />
          {isEditingLabels ? (
            <Space wrap style={{ flex: 1 }}>
              <ServiceDeskLabelSelect
                size="small"
                aria-label="Edit ticket labels"
                disabled={isSaving('labels')}
                style={{ minWidth: 240 }}
                value={labelsDraft}
                onChange={setLabelsDraft}
                includeLabels={ticket.labels ?? []}
                placeholder="Search labels (e.g. calibration, network)"
              />
              <Button
                type="primary"
                size="small"
                loading={isSaving('labels')}
                onClick={() => {
                  void handleFieldPatch(
                    'labels',
                    { label_ids: labelsDraft },
                    'Labels updated',
                  ).then((ok) => {
                    if (ok) setIsEditingLabels(false);
                  });
                }}
              >
                Save
              </Button>
              <Button
                size="small"
                disabled={isSaving('labels')}
                onClick={() => setIsEditingLabels(false)}
              >
                Cancel
              </Button>
            </Space>
          ) : (
            <>
              {ticket.labels?.length ? (
                ticket.labels.map((label) => (
                  <span key={label.id} className={styles.labelPill}>
                    {label.name}
                  </span>
                ))
              ) : (
                <Typography.Text
                  type="secondary"
                  style={{ fontSize: 'var(--lm-text-xs)' }}
                >
                  No labels
                </Typography.Text>
              )}
              {canManage && (
                <button
                  type="button"
                  className={styles.quickActionBtn}
                  onClick={() => {
                    setLabelsDraft((ticket.labels ?? []).map((label) => label.id));
                    setIsEditingLabels(true);
                  }}
                >
                  {ticket.labels?.length ? 'Edit labels' : '+ Add labels'}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
