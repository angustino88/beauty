import React, { useState } from 'react';
import { Form, Input, Modal } from '@/components/ui/controls';
import { InlineAlert } from '@/shared/notifications';
import type { RequisitionDocumentType } from '../types';
import { CORRECTION_EVIDENCE_TYPES, CORRECTION_KINDS } from '../receivingMapper';
import { ChangeEvidencePicker } from './ChangeEvidencePicker';

/** The document a step needs besides its reason (see ChangeEvidencePicker). */
export interface ReasonEvidence {
  requisitionId: number;
  label?: string;
  hint?: string;
  types?: ReadonlySet<RequisitionDocumentType>;
  kinds?: string;
  defaultType?: RequisitionDocumentType;
  /** The document being voided: it cannot prove its own void. */
  exclude?: number;
}

interface ReasonModalProps {
  open: boolean;
  title: string;
  /** What happens, shown above the reason field. */
  description: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  loading?: boolean;
  /** When set, the step also needs at least one document; its ids are passed to onConfirm. */
  evidence?: ReasonEvidence;
  onCancel: () => void;
  onConfirm: (reason: string, documentIds: number[]) => void | Promise<void>;
}

/** Collects the mandatory reason (and, for steps back, the proof) for a void or cancellation; both are audited. */
export const ReasonModal: React.FC<ReasonModalProps> = ({
  open,
  title,
  description,
  confirmLabel,
  danger = true,
  loading,
  evidence,
  onCancel,
  onConfirm,
}) => {
  const [form] = Form.useForm<{ reason: string }>();
  const [documentIds, setDocumentIds] = useState<number[]>([]);
  const [showMissing, setShowMissing] = useState(false);

  const close = () => {
    setDocumentIds([]);
    setShowMissing(false);
    onCancel();
  };

  return (
    <Modal
      title={title}
      open={open}
      okText={confirmLabel}
      okButtonProps={{ danger, loading }}
      onCancel={close}
      onOk={() => {
        if (evidence && documentIds.length === 0) setShowMissing(true);
        form.submit();
      }}
      afterClose={() => {
        setDocumentIds([]);
        setShowMissing(false);
      }}
      destroyOnClose
    >
      <InlineAlert variant="info" title={description} style={{ marginBottom: 16 }} />
      <Form
        form={form}
        layout="vertical"
        onFinish={(values) => {
          if (evidence && documentIds.length === 0) {
            setShowMissing(true);
            return;
          }
          return onConfirm(values.reason.trim(), documentIds);
        }}
        preserve={false}
      >
        <Form.Item
          name="reason"
          label="Reason (recorded in the audit trail)"
          rules={[
            { required: true, message: 'A reason is required' },
            { min: 5, message: 'Use at least 5 characters' },
            { max: 2000 },
          ]}
        >
          <Input.TextArea rows={3} placeholder="e.g. Delivery note scanned for the wrong order" autoFocus />
        </Form.Item>
      </Form>
      {evidence && open && (
        <ChangeEvidencePicker
          requisitionId={evidence.requisitionId}
          value={documentIds}
          onChange={setDocumentIds}
          label={evidence.label ?? 'Correction record'}
          hint={
            evidence.hint ??
            'Attach the record behind this step: a signed correction or cancellation note, or the supplier’s or company’s notice.'
          }
          types={evidence.types ?? CORRECTION_EVIDENCE_TYPES}
          kinds={evidence.kinds ?? CORRECTION_KINDS}
          defaultType={evidence.defaultType ?? 'correction'}
          uploadTitle="Attach correction record"
          exclude={evidence.exclude}
          showMissing={showMissing}
        />
      )}
    </Modal>
  );
};
