import React, { useState } from 'react';
import { Alert, Button, Checkbox, Form, Input, InputNumber, Modal, Space, Table, Typography } from 'antd';
import { DeleteOutlined, PaperClipOutlined, PlusOutlined } from '@ant-design/icons';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import type { IRequisition, IRequisitionItem } from '../types';
import { getRequisitionEtag } from '../mapper';
import { useAmendRequisitionOrderMutation, useGetRequisitionDocumentsQuery } from '../receivingApi';
import { amendFloor, shortHash } from '../receivingMapper';
import { UploadRequisitionDocumentModal } from './RequisitionDocumentsPanel';

interface NewLine {
  key: number;
  description: string;
  quantity: number;
  unit_price: string;
  purpose: string;
}

/** Change order after commitment: new quantities and extra lines, with a reason and optional change-order document. */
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
  const [uploadOpen, setUploadOpen] = useState(false);
  const { data: documents = [] } = useGetRequisitionDocumentsQuery(requisition.id, { skip: !open });
  const [amend, { isLoading }] = useAmendRequisitionOrderMutation();
  const amendmentDocs = documents.filter((doc) => !doc.is_voided && doc.receipt_id === null && doc.document_type === 'order_amendment');

  const changed = items.filter((item) => quantities[item.id] !== undefined && quantities[item.id] !== item.quantity);
  const validNew = newLines.filter((line) => line.description.trim() && line.purpose.trim() && line.quantity >= 1);

  const reset = () => {
    setQuantities({});
    setNewLines([]);
    setSelectedDocs([]);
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
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 12 }}
        message="Use this when the vendor or the company changes the committed order."
        description="A quantity cannot go below what was received, closed or registered. Prices are changed with Revise prices."
      />
      <Table<IRequisitionItem>
        rowKey="id"
        size="small"
        pagination={false}
        dataSource={items}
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '16px 0 8px' }}>
        <Typography.Text strong>Change-order document (optional)</Typography.Text>
        <Button size="small" icon={<PaperClipOutlined />} onClick={() => setUploadOpen(true)}>Attach</Button>
      </div>
      {amendmentDocs.length > 0 && (
        <Checkbox.Group value={selectedDocs} onChange={(ids) => setSelectedDocs(ids as number[])}>
          <Space direction="vertical">
            {amendmentDocs.map((doc) => (
              <Checkbox key={doc.id} value={doc.id}>
                {doc.original_filename} <Typography.Text type="secondary">({shortHash(doc.sha256)})</Typography.Text>
              </Checkbox>
            ))}
          </Space>
        </Checkbox.Group>
      )}
      <Form form={form} layout="vertical" onFinish={handleFinish} preserve={false} style={{ marginTop: 16 }}>
        <Form.Item
          name="reason"
          label="Reason (recorded in the audit trail)"
          rules={[{ required: true, message: 'A reason is required' }, { min: 5, message: 'Use at least 5 characters' }, { max: 2000 }]}
        >
          <Input.TextArea rows={2} placeholder="e.g. Vendor change order CO-3: two more probes" />
        </Form.Item>
      </Form>
      <UploadRequisitionDocumentModal
        open={uploadOpen}
        requisitionId={requisition.id}
        defaultType="order_amendment"
        title="Attach change order"
        onClose={() => setUploadOpen(false)}
        onUploaded={(doc) => setSelectedDocs((ids) => [...ids, doc.id])}
      />
    </Modal>
  );
};
