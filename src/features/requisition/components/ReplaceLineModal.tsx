import React, { useState } from 'react';
import { Descriptions, Form, Input, InputNumber, Modal, Select, Space } from '@/components/ui/controls';
import { getApiErrorMessage, notify, InlineAlert } from '@/shared/notifications';
import type { IRequisition, IRequisitionItem, LineCloseReason } from '../types';
import { getRequisitionEtag } from '../mapper';
import { useReplaceRequisitionLineMutation } from '../receivingApi';
import { CLOSE_REASON_OPTIONS } from '../receivingMapper';
import { ChangeEvidencePicker } from './ChangeEvidencePicker';
import { inputPrecision } from '@/shared/currency';
import { countLabel } from '@/shared/utils/countLabel';

interface FormValues {
  reason_code: LineCloseReason;
  reason: string;
  description: string;
  quantity: number;
  unit?: string;
  unit_price?: number;
  purpose: string;
  notes?: string;
}

/**
 * Replace a line that cannot be supplied (out of stock, no vendor, discontinued): its outstanding units are closed
 * and the replacement is added, linked to it, with the supplier's or company's document. Numbered as an amendment.
 */
export const ReplaceLineModal: React.FC<{
  open: boolean;
  requisition: IRequisition;
  item: IRequisitionItem;
  onClose: () => void;
}> = ({ open, requisition, item, onClose }) => {
  const [form] = Form.useForm<FormValues>();
  const [documentIds, setDocumentIds] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [replace, { isLoading }] = useReplaceRequisitionLineMutation();
  const outstanding = item.quantity_outstanding ?? 0;

  const handleFinish = async (values: FormValues) => {
    setSubmitted(true);
    if (documentIds.length === 0) {
      notify.error('Attach the supplier or company notice first');
      return;
    }
    try {
      await replace({
        requisitionId: requisition.id,
        itemId: item.id,
        ifMatch: getRequisitionEtag(requisition),
        currency: requisition.currency,
        reason: values.reason.trim(),
        reasonCode: values.reason_code,
        replacement: {
          description: values.description.trim(),
          quantity: values.quantity,
          unit_price: Number(values.unit_price ?? 0).toFixed(2),
          purpose: values.purpose.trim(),
          ...(values.unit?.trim() ? { unit: values.unit.trim() } : {}),
          ...(values.notes?.trim() ? { notes: values.notes.trim() } : {}),
        },
        documentIds,
      }).unwrap();
      notify.success(`${item.description} replaced by ${values.description.trim()}`);
      onClose();
    } catch (err) {
      notify.error('Unable to replace the line', { description: getApiErrorMessage(err, 'Reload the requisition and try again.') });
    }
  };

  return (
    <Modal
      title={`Replace ${item.description}`}
      open={open}
      width="min(760px, 100vw)"
      okText="Replace line"
      okButtonProps={{ loading: isLoading }}
      onCancel={onClose}
      onOk={() => form.submit()}
      destroyOnClose
    >
      <Descriptions size="small" column={3} style={{ marginBottom: 12 }}>
        <Descriptions.Item label="Ordered">{item.quantity} {item.unit || 'pcs'}</Descriptions.Item>
        <Descriptions.Item label="Received">{item.quantity_accepted ?? 0}</Descriptions.Item>
        <Descriptions.Item label="Will be closed">{outstanding}</Descriptions.Item>
      </Descriptions>
      <InlineAlert
        variant="info"
        style={{ marginBottom: 12 }}
        title={`The outstanding ${countLabel(outstanding, 'unit')} of this line ${outstanding === 1 ? 'is' : 'are'} closed and the replacement is added, linked to it.`}
        description="What already arrived on the original line stays on record. The change is numbered as an order amendment."
      />
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        preserve={false}
        initialValues={{ quantity: Math.max(outstanding, 1), unit: item.unit, purpose: item.purpose ?? '', unit_price: Number(item.unit_price) || 0 }}
      >
        <Form.Item name="reason_code" label="Why can it not be supplied?" rules={[{ required: true, message: 'Choose a reason' }]}>
          <Select
            placeholder="Choose a reason"
            options={CLOSE_REASON_OPTIONS.filter((option) => option.replaceable).map(({ value, label }) => ({ value, label }))}
          />
        </Form.Item>
        <Form.Item name="description" label="Replacement item" rules={[{ required: true, whitespace: true, message: 'Describe the replacement' }, { max: 255 }]}>
          <Input placeholder="e.g. Probe P2 (successor model)" />
        </Form.Item>
        <Space wrap align="start">
          <Form.Item name="quantity" label="Quantity" rules={[{ required: true, message: 'Required' }]}>
            <InputNumber min={1} max={1_000_000} />
          </Form.Item>
          <Form.Item name="unit" label="Unit">
            <Input style={{ width: 100 }} maxLength={32} />
          </Form.Item>
          <Form.Item name="unit_price" label={`Unit price (${requisition.currency})`} tooltip="0 when not yet known; revise it later with the quotation or invoice.">
            <InputNumber min={0} step={inputPrecision(requisition.currency) ? 0.01 : 1} precision={inputPrecision(requisition.currency)} style={{ width: 160 }} />
          </Form.Item>
        </Space>
        <Form.Item name="purpose" label="Purpose" rules={[{ required: true, whitespace: true, message: 'A purpose is required' }, { max: 2000 }]}>
          <Input.TextArea rows={2} />
        </Form.Item>
        <Form.Item
          name="reason"
          label="Details (recorded in the audit trail)"
          rules={[{ required: true, message: 'Details are required' }, { min: 5, message: 'Use at least 5 characters' }, { max: 2000 }]}
        >
          <Input.TextArea rows={2} placeholder="e.g. Vendor notice 12 Dec: P1 discontinued, P2 offered at the same price" />
        </Form.Item>
      </Form>
      <ChangeEvidencePicker
        requisitionId={requisition.id}
        value={documentIds}
        onChange={setDocumentIds}
        label="Supplier or company notice"
        hint="The document that says the item cannot be supplied, and/or the quotation for the replacement."
        uploadTitle="Attach supplier or company notice"
        showMissing={submitted}
      />
    </Modal>
  );
};
