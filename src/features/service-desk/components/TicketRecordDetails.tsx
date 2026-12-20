import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Input, Space, Typography } from '@/components/ui/controls';
import type { PatchedTicketUpdateRequest, TicketDetailRead } from '@/shared/api/generated/api';
import { formatDateTime } from '@/shared/utils/formatDate';
import { TicketUserChip } from './TicketBadges';
import styles from './ServiceDeskTickets.module.css';

interface TicketRecordDetailsProps {
  ticket: TicketDetailRead;
  canEditCoreFields: boolean;
  isSavingExternalRef: boolean;
  onPatchField: (
    field: string,
    patch: Omit<PatchedTicketUpdateRequest, 'version'>,
    successMessage: string,
  ) => Promise<boolean>;
}

export function TicketRecordDetails({
  ticket,
  canEditCoreFields,
  isSavingExternalRef,
  onPatchField,
}: TicketRecordDetailsProps) {
  const [isEditingExtRef, setIsEditingExtRef] = useState(false);
  const [extRefDraft, setExtRefDraft] = useState('');

  return (
    <div className={styles.sidebarSection}>
      <h3 className={styles.sidebarSectionTitle}>Record Details</h3>
      <dl className={styles.metaList}>
        <div className={styles.metaRow}>
          <dt>Requester</dt>
          <dd>
            <TicketUserChip user={ticket.requester} />
          </dd>
        </div>
        <div className={styles.metaRow}>
          <dt>Created</dt>
          <dd>{formatDateTime(ticket.created_at)}</dd>
        </div>
        <div className={styles.metaRow}>
          <dt>Updated</dt>
          <dd>{formatDateTime(ticket.updated_at)}</dd>
        </div>
        {ticket.first_response_at && (
          <div className={styles.metaRow}>
            <dt>First response</dt>
            <dd>{formatDateTime(ticket.first_response_at)}</dd>
          </div>
        )}
        {ticket.resolved_at && (
          <div className={styles.metaRow}>
            <dt>Resolved</dt>
            <dd>{formatDateTime(ticket.resolved_at)}</dd>
          </div>
        )}
        {ticket.closed_at && (
          <div className={styles.metaRow}>
            <dt>Closed</dt>
            <dd>{formatDateTime(ticket.closed_at)}</dd>
          </div>
        )}
      </dl>

      <div className={styles.fieldRow} style={{ marginTop: 4 }}>
        <div className={styles.fieldLabelRow}>
          <span className={styles.fieldLabel}>External Reference</span>
          {canEditCoreFields && !isEditingExtRef && (
            <button
              type="button"
              className={styles.quickActionBtn}
              onClick={() => {
                setExtRefDraft(ticket.external_reference || '');
                setIsEditingExtRef(true);
              }}
            >
              {ticket.external_reference ? 'Edit' : '+ Add'}
            </button>
          )}
        </div>
        {isEditingExtRef ? (
          <Space.Compact style={{ width: '100%' }}>
            <Input
              size="small"
              aria-label="External reference"
              disabled={isSavingExternalRef}
              placeholder="Vendor RMA / case ID"
              value={extRefDraft}
              onChange={(e) => setExtRefDraft(e.target.value)}
            />
            <Button
              size="small"
              type="primary"
              loading={isSavingExternalRef}
              onClick={() => {
                void onPatchField(
                  'external_reference',
                  { external_reference: extRefDraft.trim() },
                  'External reference updated',
                ).then((ok) => {
                  if (ok) setIsEditingExtRef(false);
                });
              }}
            >
              Save
            </Button>
            <Button
              size="small"
              disabled={isSavingExternalRef}
              onClick={() => setIsEditingExtRef(false)}
            >
              Cancel
            </Button>
          </Space.Compact>
        ) : (
          <Typography.Text
            type={ticket.external_reference ? undefined : 'secondary'}
            style={{ fontSize: 'var(--lm-text-sm)' }}
          >
            {ticket.external_reference || 'None'}
          </Typography.Text>
        )}
      </div>

      {(ticket.page_path || (ticket.client_context && Object.keys(ticket.client_context).length > 0)) && (
        <div className={styles.fieldRow} style={{ marginTop: 4 }}>
          <span className={styles.fieldLabel}>Submission Context</span>
          <dl className={styles.metaList}>
            {ticket.page_path && (
              <div className={styles.metaRow}>
                <dt>Page</dt>
                <dd>
                  <Link to={ticket.page_path} style={{ fontSize: 'var(--lm-text-sm)' }}>
                    {ticket.page_path}
                  </Link>
                </dd>
              </div>
            )}
            {ticket.client_context &&
              Object.entries(ticket.client_context).map(([ctxKey, ctxValue]) => (
                <div key={ctxKey} className={styles.metaRow}>
                  <dt style={{ textTransform: 'capitalize' }}>
                    {ctxKey.replaceAll('_', ' ')}
                  </dt>
                  <dd>{ctxValue}</dd>
                </div>
              ))}
          </dl>
        </div>
      )}

      {(ticket.resource_links?.length ?? 0) > 0 && (
        <div className={styles.fieldRow} style={{ marginTop: 4 }}>
          <span className={styles.fieldLabel}>Linked Lab Resources</span>
          <Space size={6} wrap>
            {ticket.resource_links.map((link) => (
              <span key={link.id} className={styles.categoryChip}>
                {link.badge || `${link.resource.type}: ${link.resource.name}`}
              </span>
            ))}
          </Space>
        </div>
      )}
    </div>
  );
}
