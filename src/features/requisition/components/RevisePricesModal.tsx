import React, { useState } from 'react';
import { Form, Input, InputNumber, Modal, Typography } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { getApiErrorMessage, notify, InlineAlert } from '@/shared/notifications';
import type { IRequisition, IRequisitionItem } from '../types';
import { useReviseRequisitionPricesMutation } from '../receivingApi';
import { getRequisitionEtag } from '../mapper';
import { ChangeEvidencePicker } from './ChangeEvidencePicker';
import { inputPrecision } from '@/shared/currency';
import { countLabel } from '@/shared/utils/countLabel';
import { changedPrices, type PriceEdits } from '../prices';
import { lineMatches } from '../receiptLines';

interface FormValues {
  reason: string;
  total_amount?: number;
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
  // Kept here, not in the form: a long table takes rows that are scrolled away out of the page, fields included.
  const [edits, setEdits] = useState<PriceEdits>({});
  const [query, setQuery] = useState('');
  const changes = changedPrices(items, edits);
  const shown = items.filter((item, index) => lineMatches(item, index + 1, query));
  const [submitted, setSubmitted] = useState(false);

  const handleFinish = async (values: FormValues) => {
    const lines = changes;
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
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
          <Input
            allowClear
            style={{ maxWidth: 260 }}
            placeholder="Find a line…"
            aria-label="Find a line"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }}
          />
          <Typography.Text type="secondary" aria-live="polite">
            {changes.length ? `${countLabel(changes.length, 'price')} changed` : countLabel(shown.length, 'line')}
          </Typography.Text>
        </div>
        <Table<IRequisitionItem>
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={shown}
          locale={{ emptyText: 'No matching lines' }}
          columns={[
            { title: 'Line', dataIndex: 'description', key: 'description' },
            { title: 'Qty', dataIndex: 'quantity', key: 'quantity', width: 70 },
            {
              title: `Unit price (${requisition.currency})`,
              key: 'price',
              width: 180,
              render: (_, item) => (
                <InputNumber
                  aria-label={`Unit price of ${item.description}`}
                  min={0}
                  step={inputPrecision(requisition.currency) ? 0.01 : 1}
                  precision={inputPrecision(requisition.currency)}
                  style={{ width: '100%' }}
                  value={item.id in edits ? edits[item.id] : Number(item.unit_price)}
                  onChange={(value) => setEdits((previous) => ({ ...previous, [item.id]: value === null ? null : Number(value) }))}
                />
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
