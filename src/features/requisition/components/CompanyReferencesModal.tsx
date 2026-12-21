import React, { useState } from 'react';
import { Form, Input, Modal } from '@/components/ui/controls';
import { getApiErrorMessage, notify, InlineAlert } from '@/shared/notifications';
import type { IRequisition } from '../types';
import { getRequisitionEtag } from '../mapper';
import { FIELD, referenceLabel } from '../labels';
import { useChangeRequisitionStatusMutation, useUpdateRequisitionReferencesMutation } from '../receivingApi';
import { COMPANY_ORDER_EVIDENCE_TYPES, COMPANY_ORDER_KINDS } from '../receivingMapper';
import { ChangeEvidencePicker } from './ChangeEvidencePicker';

export type CompanyReferencesMode = 'submit' | 'ordered' | 'references';

interface FormValues {
  company_request_number?: string;
  purchase_order_number?: string;
  supplier?: string;
  reason?: string;
}

const COPY: Record<CompanyReferencesMode, { title: string; ok: string; info: string; success: string }> = {
  submit: {
    title: 'Send request to company',
    ok: 'Mark as sent',
    info: 'Send the printed request form (or the request in the company system) to company procurement. Lines are locked from now on; the company can return the request for changes.',
    success: 'Request marked as sent to the company',
  },
  ordered: {
    title: 'Company placed the order',
    ok: 'Mark as ordered',
    info: 'Record what company procurement reported: the PO number issued to the vendor, the vendor name, and the purchase order (or confirmation) itself.',
    success: 'Request marked as ordered by the company',
  },
  references: {
    title: 'Company references',
    ok: 'Save references',
    info: 'Record references that became known later. Correcting a reference that was already recorded needs a reason.',
    success: 'Company references saved',
  },
};

/** Records the company-side identifiers of a lab requisition (Lab Mango does not buy from vendors). */
export const CompanyReferencesModal: React.FC<{
  open: boolean;
  mode: CompanyReferencesMode;
  requisition: IRequisition;
  onClose: () => void;
}> = ({ open, mode, requisition, onClose }) => {
  const [form] = Form.useForm<FormValues>();
  const [changeStatus, { isLoading: changing }] = useChangeRequisitionStatusMutation();
  const [updateReferences, { isLoading: updating }] = useUpdateRequisitionReferencesMutation();
  const isCompany = (requisition.channel?.value ?? 'company_procurement') === 'company_procurement';
  // A transfer's source is set on the draft (its label is the counterparty), never retyped here.
  const hasTransferSource = Boolean(requisition.source_department || requisition.source_user || requisition.source_name);
  // The company's order is proven by its PO, confirmation or contract; other channels prove their commitment with
  // the documents already attached (checked by the server).
  const needsOrderProof = isCompany && mode === 'ordered';
  const [documentIds, setDocumentIds] = useState<number[]>([]);
  const [showMissing, setShowMissing] = useState(false);
  const counterparty = requisition.counterparty_label ?? 'Vendor';
  const action = requisition.allowed_transitions?.find((c) => c.value === (mode === 'submit' ? 'submitted' : 'ordered'))?.label;
  const copy = isCompany
    ? COPY[mode]
    : {
        title: mode === 'references' ? 'References' : action ?? 'Confirm',
        ok: mode === 'references' ? 'Save references' : action ?? 'Confirm',
        info:
          mode === 'references'
            ? 'Record the reference number and counterparty. Correcting a recorded value needs a reason.'
            : `${action ?? 'This step'} locks the lines. The required document must already be attached (Documents tab).`,
        success: mode === 'references' ? 'References saved' : `${action ?? 'Status'} recorded`,
      };

  const handleFinish = async (values: FormValues) => {
    if (needsOrderProof && documentIds.length === 0) {
      setShowMissing(true);
      return;
    }
    const references = {
      company_request_number: values.company_request_number,
      purchase_order_number: values.purchase_order_number,
      supplier: hasTransferSource ? undefined : values.supplier,
    };
    try {
      const ifMatch = getRequisitionEtag(requisition);
      if (mode === 'references') {
        await updateReferences({ requisitionId: requisition.id, ifMatch, references, reason: values.reason }).unwrap();
      } else {
        await changeStatus({
          requisitionId: requisition.id,
          ifMatch,
          toStatus: mode === 'submit' ? 'submitted' : 'ordered',
          references,
          documentIds: needsOrderProof ? documentIds : undefined,
        }).unwrap();
      }
      notify.success(copy.success);
      onClose();
    } catch (err) {
      notify.error('Unable to save', { description: getApiErrorMessage(err, 'Reload the request and try again.') });
    }
  };

  return (
    <Modal
      title={copy.title}
      open={open}
      okText={copy.ok}
      okButtonProps={{ loading: changing || updating }}
      onCancel={onClose}
      onOk={() => {
        if (needsOrderProof && documentIds.length === 0) setShowMissing(true);
        form.submit();
      }}
      destroyOnClose
    >
      <InlineAlert variant="info" title={copy.info} style={{ marginBottom: 16 }} />
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        preserve={false}
        initialValues={{
          company_request_number: requisition.company_request_number,
          purchase_order_number: requisition.purchase_order_number,
          supplier: requisition.supplier,
        }}
      >
        {isCompany && (
          <Form.Item name="company_request_number" label={FIELD.companyPrNo}>
            <Input maxLength={100} placeholder="e.g. PR-2026-0042" />
          </Form.Item>
        )}
        {mode !== 'submit' && (
          <>
            <Form.Item name="purchase_order_number" label={referenceLabel(isCompany)}>
              <Input maxLength={100} placeholder="e.g. PO-2026-045" />
            </Form.Item>
            {!hasTransferSource && (
              <Form.Item name="supplier" label={counterparty}>
                <Input maxLength={255} placeholder={isCompany ? 'Vendor the company bought from' : counterparty} />
              </Form.Item>
            )}
          </>
        )}
        {mode === 'references' && (
          <Form.Item name="reason" label="Reason (required when correcting a recorded reference)">
            <Input.TextArea rows={2} maxLength={2000} />
          </Form.Item>
        )}
      </Form>
      {needsOrderProof && (
        <ChangeEvidencePicker
          requisitionId={requisition.id}
          value={documentIds}
          onChange={setDocumentIds}
          label="Company purchase order"
          hint="Attach the purchase order (or the order confirmation / contract) the company issued to the vendor."
          types={COMPANY_ORDER_EVIDENCE_TYPES}
          kinds={COMPANY_ORDER_KINDS}
          defaultType="purchase_order"
          uploadTitle="Attach purchase order"
          showMissing={showMissing}
        />
      )}
    </Modal>
  );
};
