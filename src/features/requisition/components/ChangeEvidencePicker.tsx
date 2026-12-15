import React, { useState } from 'react';
import { Alert, Button, Checkbox, Space, Typography } from 'antd';
import { PaperClipOutlined } from '@ant-design/icons';
import { notify } from '@/shared/notifications';
import type { RequisitionDocumentType } from '../types';
import { useGetRequisitionDocumentsQuery } from '../receivingApi';
import { isOrderChangeEvidence, shortHash } from '../receivingMapper';
import { UploadRequisitionDocumentModal } from './RequisitionDocumentsPanel';

/**
 * The supplier's or company's document behind a change to a committed order (close lines, replace a line,
 * amend, revise prices). At least one is required: pick documents already on the requisition or attach a new one.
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
}> = ({ requisitionId, value, onChange, label, hint, defaultType = 'supplier_notice', uploadTitle = 'Attach document', showMissing = false }) => {
  const [uploadOpen, setUploadOpen] = useState(false);
  const { data: documents = [], isLoading } = useGetRequisitionDocumentsQuery(requisitionId);
  const eligible = documents.filter(isOrderChangeEvidence);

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
        <Alert type="error" showIcon style={{ marginTop: 8 }} message="Attach or select the document that proves this change." />
      )}
      <UploadRequisitionDocumentModal
        open={uploadOpen}
        requisitionId={requisitionId}
        defaultType={defaultType}
        title={uploadTitle}
        onClose={() => setUploadOpen(false)}
        onUploaded={(doc) => {
          if (isOrderChangeEvidence(doc)) {
            onChange([...value.filter((id) => id !== doc.id), doc.id]);
          } else {
            notify.warning('Uploaded, but this document type does not prove an order change', {
              description: 'Use a supplier or company notice, change order, confirmation, quotation, invoice, contract or correction record.',
            });
          }
        }}
      />
    </div>
  );
};
