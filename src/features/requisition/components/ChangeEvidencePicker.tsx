import React, { useState } from 'react';
import { Button, Checkbox, Space, Typography } from '@/components/ui/controls';
import { PaperClipOutlined } from '@/shared/icons';
import { notify, InlineAlert } from '@/shared/notifications';
import type { RequisitionDocumentType } from '../types';
import { useGetRequisitionDocumentsQuery } from '../receivingApi';
import { ORDER_CHANGE_EVIDENCE_TYPES, isEvidenceOf, shortHash } from '../receivingMapper';
import { UploadRequisitionDocumentModal } from './UploadRequisitionDocumentModal';

const ORDER_CHANGE_KINDS =
  'a supplier or company notice, change order, confirmation, quotation, invoice, contract or correction record';

/**
 * The document behind a step on a committed order: a change (close lines, replace a line, amend, revise prices),
 * the company's order, or a step back (cancel, return, void, remove a link). At least one is required: pick
 * documents already on the requisition or attach a new one. `types` mirrors what the server accepts for the step.
 */
export const ChangeEvidencePicker: React.FC<{
  requisitionId: number;
  value: number[];
  onChange: (ids: number[]) => void;
  label: string;
  hint: string;
  defaultType?: RequisitionDocumentType;
  uploadTitle?: string;
  showMissing?: boolean;
  /** Accepted document types; defaults to order-change evidence. */
  types?: ReadonlySet<RequisitionDocumentType>;
  /** The accepted kinds in words, for the warning after an unsuitable upload. */
  kinds?: string;
  /** A document that cannot prove this step (the one being voided). */
  exclude?: number;
}> = ({
  requisitionId,
  value,
  onChange,
  label,
  hint,
  defaultType = 'supplier_notice',
  uploadTitle = 'Attach document',
  showMissing = false,
  types = ORDER_CHANGE_EVIDENCE_TYPES,
  kinds = ORDER_CHANGE_KINDS,
  exclude,
}) => {
  const [uploadOpen, setUploadOpen] = useState(false);
  const { data: documents = [], isLoading } = useGetRequisitionDocumentsQuery(requisitionId);
  const eligible = documents.filter((doc) => isEvidenceOf(doc, types, exclude));

  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 }}>
        <Typography.Text strong>
          {label} <Typography.Text type="danger">*</Typography.Text>
        </Typography.Text>
        <Button size="small" icon={<PaperClipOutlined />} onClick={() => setUploadOpen(true)}>Attach document</Button>
      </div>
      <Typography.Paragraph type="secondary" style={{ marginBottom: 8 }}>{hint}</Typography.Paragraph>
      {eligible.length > 0 ? (
        <Checkbox.Group value={value} onChange={(ids) => onChange(ids as number[])} aria-label={label}>
          <Space direction="vertical">
            {eligible.map((doc) => (
              <Checkbox key={doc.id} value={doc.id}>
                {doc.original_filename}{' '}
                <Typography.Text type="secondary">
                  ({doc.document_type_label}{doc.reference_number ? ` ${doc.reference_number}` : ''} · {shortHash(doc.sha256)})
                </Typography.Text>
              </Checkbox>
            ))}
          </Space>
        </Checkbox.Group>
      ) : (
        !isLoading && <Typography.Text type="secondary">No suitable document on this requisition yet.</Typography.Text>
      )}
      {showMissing && value.length === 0 && (
        <InlineAlert variant="error" style={{ marginTop: 8 }} title="Attach or select the document that proves this step." />
      )}
      <UploadRequisitionDocumentModal
        open={uploadOpen}
        requisitionId={requisitionId}
        defaultType={defaultType}
        title={uploadTitle}
        onClose={() => setUploadOpen(false)}
        onUploaded={(doc) => {
          if (isEvidenceOf(doc, types, exclude)) {
            onChange([...value.filter((id) => id !== doc.id), doc.id]);
          } else {
            notify.warning('Uploaded, but this document type cannot prove this step', { description: `Use ${kinds}.` });
          }
        }}
      />
    </div>
  );
};
