import React, { useMemo, useRef, useState } from 'react';
import { Alert, Button, DatePicker, Form, Input, InputNumber, Modal, Select, Table, Typography, Upload } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import type { IOutstandingLine, RequisitionDocumentType } from '../types';
import { useRecordDeliveryMutation, useUploadRequisitionDocumentMutation } from '../receivingApi';
import { DOCUMENT_TYPE_OPTIONS, RECEIPT_EVIDENCE_TYPES } from '../receivingMapper';
import { RefId } from './RefId';

interface HeaderValues {
  received_at: dayjs.Dayjs;
  delivery_note_number?: string;
  carrier?: string;
  received_by_name?: string;
  notes?: string;
  document_type: RequisitionDocumentType;
}

const EVIDENCE_OPTIONS = DOCUMENT_TYPE_OPTIONS.filter((option) => RECEIPT_EVIDENCE_TYPES.has(option.value));

/**
 * One physical delivery that covers lines of several requisitions. The proof of delivery is uploaded
 * to each requisition, then one goods receipt per requisition is recorded in a single all-or-nothing call.
 * Deliveries with damage, substitutions or rejections go through the receive dialog of each requisition.
 */
export const MultiDeliveryModal: React.FC<{
  open: boolean;
  lines: IOutstandingLine[];
  onClose: () => void;
  onRecorded: () => void;
}> = ({ open, lines, onClose, onRecorded }) => {
  const [form] = Form.useForm<HeaderValues>();
  const [upload] = useUploadRequisitionDocumentMutation();
  const [recordDelivery] = useRecordDeliveryMutation();
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  // A retry after a failed delivery must not upload the same file twice to a requisition.
  const uploaded = useRef(new Map<string, number>());

  const requisitionCount = useMemo(() => new Set(lines.map((line) => line.requisition.id)).size, [lines]);
  const quantity = (line: IOutstandingLine) => quantities[line.id] ?? line.quantity_outstanding;

  const handleFinish = async (values: HeaderValues) => {
    const chosen = lines.filter((line) => quantity(line) > 0);
    if (chosen.length === 0) {
      notify.error('Enter the received quantity of at least one line');
      return;
    }
    if (!file) {
      notify.error('Attach the proof of delivery', { description: 'It is filed on every requisition in this delivery.' });
      return;
    }
    const byRequisition = new Map<number, IOutstandingLine[]>();
    chosen.forEach((line) => byRequisition.set(line.requisition.id, [...(byRequisition.get(line.requisition.id) ?? []), line]));

    setSaving(true);
    try {
      const parts = [];
      for (const [requisitionId, group] of byRequisition) {
        const key = `${requisitionId}:${file.name}:${file.size}:${file.lastModified}:${values.document_type}`;
        let documentId = uploaded.current.get(key);
        if (documentId === undefined) {
          const document = await upload({
            requisitionId,
            body: {
              file,
              document_type: values.document_type,
              reference_number: values.delivery_note_number?.trim() || undefined,
              document_date: values.received_at.format('YYYY-MM-DD'),
              description: 'Proof of a delivery covering several requisitions',
            },
          }).unwrap();
          documentId = document.id;
          uploaded.current.set(key, documentId);
        }
        parts.push({
          requisition_id: requisitionId,
          if_match: group[0].requisition_etag,
          document_ids: [documentId],
          lines: group.map((line) => ({ item_id: line.id, quantity_accepted: quantity(line), quantity_rejected: 0 })),
        });
      }
      const receipts = await recordDelivery({
        received_at: values.received_at.toISOString(),
        delivery_note_number: values.delivery_note_number?.trim() || undefined,
        carrier: values.carrier?.trim() || undefined,
        received_by_name: values.received_by_name?.trim() || undefined,
        notes: values.notes?.trim() || undefined,
        parts,
      }).unwrap();
      notify.success(`${receipts.length} goods receipts recorded`, {
        description: receipts.map((receipt) => receipt.receipt_number).join(', '),
      });
      uploaded.current.clear();
      setQuantities({});
      setFile(null);
      onRecorded();
    } catch (err) {
      notify.error('Unable to record the delivery', {
        description: getApiErrorMessage(err, 'Nothing was recorded. Reload the list and try again.'),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={`Record one delivery for ${requisitionCount} requisition${requisitionCount === 1 ? '' : 's'}`}
      open={open}
      width="min(1040px, 100vw)"
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="Record delivery"
      okButtonProps={{ loading: saving }}
      destroyOnClose
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="Each requisition gets its own goods receipt; either all of them are recorded or none."
        description="For damaged, wrong or rejected goods, receive that requisition on its own so the deviation is recorded."
      />
      <Form form={form} layout="vertical" onFinish={handleFinish} initialValues={{ received_at: dayjs(), document_type: 'delivery_note' }} preserve={false}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0 16px' }}>
          <Form.Item name="received_at" label="Received at" rules={[{ required: true }]}>
            <DatePicker showTime style={{ width: '100%' }} disabledDate={(d) => d.isAfter(dayjs().endOf('day'))} />
          </Form.Item>
          <Form.Item name="delivery_note_number" label="Delivery note no.">
            <Input maxLength={100} />
          </Form.Item>
          <Form.Item name="carrier" label="Carrier / courier">
            <Input maxLength={255} />
          </Form.Item>
          <Form.Item name="received_by_name" label="Physically received by">
            <Input maxLength={255} placeholder="If not you" />
          </Form.Item>
        </div>

        <Table<IOutstandingLine>
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={lines}
          scroll={{ x: 720, y: 320 }}
          style={{ marginBottom: 16 }}
          columns={[
            { title: 'Requisition', key: 'requisition', width: 150, render: (_, line) => <RefId value={line.requisition.name} /> },
            { title: 'Line', dataIndex: 'description', key: 'description' },
            { title: 'Outstanding', key: 'outstanding', width: 120, render: (_, line) => `${line.quantity_outstanding} ${line.unit || 'pcs'}` },
            {
              title: 'Received',
              key: 'received',
              width: 120,
              render: (_, line) => (
                <InputNumber
                  min={0}
                  max={line.quantity_outstanding}
                  value={quantity(line)}
                  onChange={(value) => setQuantities((prev) => ({ ...prev, [line.id]: Number(value ?? 0) }))}
                />
              ),
            },
          ]}
        />

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(200px, 1fr) 2fr', gap: '0 16px' }}>
          <Form.Item name="document_type" label="Proof of delivery" rules={[{ required: true }]}>
            <Select options={EVIDENCE_OPTIONS} />
          </Form.Item>
          <Form.Item label="File" required>
            <Upload
              maxCount={1}
              beforeUpload={(next) => {
                setFile(next);
                uploaded.current.clear();
                return false;
              }}
              onRemove={() => setFile(null)}
              fileList={file ? [{ uid: 'proof', name: file.name, status: 'done' }] : []}
            >
              <Button icon={<UploadOutlined />}>Choose file</Button>
            </Upload>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Filed on each requisition in this delivery.
            </Typography.Text>
          </Form.Item>
        </div>
        <Form.Item name="notes" label="Notes">
          <Input.TextArea rows={2} maxLength={2000} />
        </Form.Item>
      </Form>
    </Modal>
  );
};
