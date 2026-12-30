import React, { useState } from 'react';
import { Button, Form, Input, InputNumber, Modal, Space, Typography } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { DeleteOutlined, PlusOutlined } from '@/shared/icons';
import { getApiErrorMessage, notify, InlineAlert } from '@/shared/notifications';
import type { IRequisition, IRequisitionItem } from '../types';
import { getRequisitionEtag } from '../mapper';
import { useAmendRequisitionOrderMutation } from '../receivingApi';
import { amendFloor } from '../receivingMapper';
import { lineMatches } from '../receiptLines';
import { ChangeEvidencePicker } from './ChangeEvidencePicker';

interface NewLine {
  key: number;
  description: string;
  quantity: number;
  unit_price: string;
  purpose: string;
}

/** Change order after commitment: new quantities and extra lines, with a reason and the change order (required). */
export const AmendOrderModal: React.FC<{
  open: boolean;
  requisition: IRequisition;
  items: IRequisitionItem[];
  onClose: () => void;
}> = ({ open, requisition, items, onClose }) => {
  const [form] = Form.useForm<{ reason: string }>();
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [newLines, setNewLines] = useState<NewLine[]>([]);
  const [selectedDocs, setSelectedDocs] = useState<number[]>([]);
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [amend, { isLoading }] = useAmendRequisitionOrderMutation();

  const changed = items.filter((item) => quantities[item.id] !== undefined && quantities[item.id] !== item.quantity);
  const validNew = newLines.filter((line) => line.description.trim() && line.purpose.trim() && line.quantity >= 1);

  const reset = () => {
    setQuantities({});
    setNewLines([]);
    setSelectedDocs([]);
    setSubmitted(false);
  };

  const handleFinish = async ({ reason }: { reason: string }) => {
    if (changed.length === 0 && validNew.length === 0) {
      notify.error('Change a quantity or add a line');
      return;
    }
    if (validNew.length !== newLines.length) {
      notify.error('Every added line needs a description, quantity and purpose');
      return;
    }
    setSubmitted(true);
    if (selectedDocs.length === 0) {
      notify.error('Attach the change order or supplier notice first');
      return;
    }
    try {
      const result = await amend({
        requisitionId: requisition.id,
        ifMatch: getRequisitionEtag(requisition),
        currency: requisition.currency,
        body: {
          reason: reason.trim(),
          lines: changed.map((item) => ({ item_id: item.id, quantity: quantities[item.id] })),
          new_lines: validNew.map((line) => ({
            description: line.description.trim(),
            quantity: line.quantity,
            unit_price: line.unit_price || '0.00',
            purpose: line.purpose.trim(),
          })),
          document_ids: selectedDocs,
        },
      }).unwrap();
      notify.success(`Amendment ${result.amendment_number ?? ''} recorded`.trim());
      reset();
      onClose();
    } catch (err) {
      notify.error('Unable to amend the order', { description: getApiErrorMessage(err, 'Reload the requisition and try again.') });
    }
  };

  const updateNew = (key: number, patch: Partial<NewLine>) =>
    setNewLines((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  return (
    <Modal
      title={`Amend order · amendment ${(requisition.amendment_number ?? 0) + 1}`}
      open={open}
      width="min(920px, 100vw)"
      okText="Record amendment"
      okButtonProps={{ loading: isLoading }}
      onCancel={() => {
        reset();
        onClose();
      }}
      onOk={() => form.submit()}
      destroyOnClose
    >
      <InlineAlert
        variant="info"
        style={{ marginBottom: 12 }}
        title="Use this when the vendor or the company changes the committed order."
        description="A quantity cannot go below what was received, closed or registered. Prices are changed with Revise prices."
      />
      {items.length > 10 && (
        <Input
          allowClear
          style={{ maxWidth: 260, marginBottom: 8 }}
          placeholder="Find a line…"
          aria-label="Find a line"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      )}
      <Table<IRequisitionItem>
        rowKey="id"
        size="small"
        pagination={false}
        dataSource={items.filter((item, index) => lineMatches(item, index + 1, query))}
        locale={{ emptyText: 'No matching lines' }}
        columns={[
          { title: 'Line', dataIndex: 'description', key: 'description' },
          { title: 'Ordered', key: 'ordered', width: 90, render: (_, item) => `${item.quantity} ${item.unit || 'pcs'}` },
          { title: 'Received', key: 'received', width: 90, render: (_, item) => item.quantity_accepted ?? 0 },
          {
            title: 'New quantity',
            key: 'new',
            width: 140,
            render: (_, item) => (
              <InputNumber
                aria-label={`New quantity of ${item.description}`}
                min={amendFloor(item)}
                max={1_000_000}
                value={quantities[item.id] ?? item.quantity}
                onChange={(value) => setQuantities((prev) => ({ ...prev, [item.id]: Number(value ?? item.quantity) }))}
              />
            ),
          },
        ]}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '16px 0 8px' }}>
        <Typography.Text strong>Added lines</Typography.Text>
        <Button
          size="small"
          icon={<PlusOutlined />}
          onClick={() => setNewLines((rows) => [...rows, { key: Date.now(), description: '', quantity: 1, unit_price: '', purpose: '' }])}
        >
          Add line
        </Button>
      </div>
      {newLines.map((line) => (
        <Space key={line.key} wrap style={{ marginBottom: 8 }}>
          <Input placeholder="Description" style={{ width: 220 }} value={line.description} onChange={(e) => updateNew(line.key, { description: e.target.value })} maxLength={255} />
          <InputNumber placeholder="Qty" min={1} value={line.quantity} onChange={(v) => updateNew(line.key, { quantity: Number(v ?? 1) })} />
          <Input placeholder={`Unit price (${requisition.currency})`} style={{ width: 150 }} value={line.unit_price} onChange={(e) => updateNew(line.key, { unit_price: e.target.value })} />
          <Input placeholder="Purpose" style={{ width: 200 }} value={line.purpose} onChange={(e) => updateNew(line.key, { purpose: e.target.value })} maxLength={2000} />
          <Button aria-label="Remove added line" icon={<DeleteOutlined />} onClick={() => setNewLines((rows) => rows.filter((row) => row.key !== line.key))} />
        </Space>
      ))}
      <Form form={form} layout="vertical" onFinish={handleFinish} preserve={false} style={{ marginTop: 16 }}>
        <Form.Item
          name="reason"
          label="Reason (recorded in the audit trail)"
          rules={[{ required: true, message: 'A reason is required' }, { min: 5, message: 'Use at least 5 characters' }, { max: 2000 }]}
        >
          <Input.TextArea rows={2} placeholder="e.g. Vendor change order CO-3: two more probes" />
        </Form.Item>
      </Form>
      <ChangeEvidencePicker
        requisitionId={requisition.id}
        value={selectedDocs}
        onChange={setSelectedDocs}
        label="Change order or supplier notice"
        hint="The vendor's or company's change order, confirmation or notice behind this amendment."
        defaultType="order_amendment"
        uploadTitle="Attach change order"
        showMissing={submitted}
      />
    </Modal>
  );
};
