import React, { useState } from 'react';
import { Form, Input, InputNumber, Modal } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { getApiErrorMessage, notify, InlineAlert } from '@/shared/notifications';
import type { IRequisition, IRequisitionItem } from '../types';
import { useReviseRequisitionPricesMutation } from '../receivingApi';
import { getRequisitionEtag } from '../mapper';
import { ChangeEvidencePicker } from './ChangeEvidencePicker';
import { inputPrecision } from '@/shared/currency';

interface FormValues {
  reason: string;
  total_amount?: number;
  prices: Record<string, number | undefined>;
}

/** Record prices that became known after ordering, citing the invoice, quotation or confirmation. Audited. */
export const RevisePricesModal: React.FC<{
  open: boolean;
  requisition: IRequisition;
  items: IRequisitionItem[];
  onClose: () => void;
}> = ({ open, requisition, items, onClose }) => {
  const [form] = Form.useForm<FormValues>();
  const [revise, { isLoading }] = useReviseRequisitionPricesMutation();
  const [documentIds, setDocumentIds] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);

  const handleFinish = async (values: FormValues) => {
    const lines = items
      .filter((item) => values.prices?.[item.id] !== undefined && Number(values.prices[item.id]).toFixed(2) !== Number(item.unit_price).toFixed(2))
      .map((item) => ({ item_id: item.id, unit_price: Number(values.prices[item.id]).toFixed(2) }));
    const total =
      values.total_amount !== undefined && Number(values.total_amount).toFixed(2) !== Number(requisition.total_amount).toFixed(2)
        ? Number(values.total_amount).toFixed(2)
        : undefined;
    if (!lines.length && total === undefined) {
      notify.info('No price changed');
      return;
    }
    setSubmitted(true);
    if (documentIds.length === 0) {
      notify.error('Attach the invoice, quotation or confirmation first');
      return;
    }
    try {
      await revise({
        requisitionId: requisition.id,
        ifMatch: getRequisitionEtag(requisition),
        body: { reason: values.reason.trim(), currency: requisition.currency, total_amount: total, lines, document_ids: documentIds },
      }).unwrap();
      notify.success('Prices revised');
      onClose();
    } catch (err) {
      notify.error('Unable to revise prices', { description: getApiErrorMessage(err, 'Reload the order and try again.') });
    }
  };

  return (
    <Modal title="Revise prices" open={open} width="min(760px, 100vw)" onCancel={onClose} onOk={() => form.submit()} okText="Save revision" okButtonProps={{ loading: isLoading }} destroyOnClose>
      <InlineAlert variant="info" style={{ marginBottom: 16 }} title="Use this when prices become known after ordering, e.g. from the invoice. Previous and new values are kept in the audit trail." />
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        preserve={false}
        initialValues={{
          total_amount: Number(requisition.total_amount),
          prices: Object.fromEntries(items.map((item) => [item.id, Number(item.unit_price)])),
        }}
      >
        <Table<IRequisitionItem>
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={items}
          columns={[
            { title: 'Line', dataIndex: 'description', key: 'description' },
            { title: 'Qty', dataIndex: 'quantity', key: 'quantity', width: 70 },
            {
              title: `Unit price (${requisition.currency})`,
              key: 'price',
              width: 180,
              render: (_, item) => (
                <Form.Item name={['prices', String(item.id)]} noStyle>
                  <InputNumber min={0} step={inputPrecision(requisition.currency) ? 0.01 : 1} precision={inputPrecision(requisition.currency)} style={{ width: '100%' }} />
                </Form.Item>
              ),
            },
          ]}
        />
        <Form.Item name="total_amount" label={`Agreed total (${requisition.currency})`} style={{ marginTop: 16 }}>
          <InputNumber min={0} step={inputPrecision(requisition.currency) ? 0.01 : 1} precision={inputPrecision(requisition.currency)} style={{ width: 220 }} />
        </Form.Item>
        <Form.Item name="reason" label="Reason / source of the price" rules={[{ required: true, min: 5, message: 'Give the reason (e.g. invoice number), at least 5 characters' }]}>
          <Input.TextArea rows={2} maxLength={2000} placeholder="e.g. Invoice INV-2026-4471 received" />
        </Form.Item>
      </Form>
      <ChangeEvidencePicker
        requisitionId={requisition.id}
        value={documentIds}
        onChange={setDocumentIds}
        label="Invoice, quotation or confirmation"
        hint="The document the new prices come from."
        defaultType="invoice"
        uploadTitle="Attach invoice or quotation"
        showMissing={submitted}
      />
    </Modal>
  );
};
