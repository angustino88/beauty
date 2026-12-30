import React, { useMemo, useState } from 'react';
import { Button, DatePicker, Form, Input, InputNumber, Modal, Select, Typography, Upload } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { UploadOutlined } from '@/shared/icons';
import dayjs from 'dayjs';
import { getApiErrorMessage, notify, InlineAlert } from '@/shared/notifications';
import type { IOutstandingLine, RequisitionDocumentType } from '../types';
import { useRecordDeliveryMutation } from '../receivingApi';
import { DOCUMENT_TYPE_OPTIONS, RECEIPT_EVIDENCE_TYPES } from '../receivingMapper';
import { DocKey } from '@/shared/components/DocKey';
import { documentNumber } from '@/shared/utils/countLabel';

interface HeaderValues {
  received_at: dayjs.Dayjs;
  delivery_note_number?: string;
  carrier?: string;
  received_by_name?: string;
  notes?: string;
  document_type: RequisitionDocumentType;
}

const EVIDENCE_OPTIONS = DOCUMENT_TYPE_OPTIONS.filter((option) => RECEIPT_EVIDENCE_TYPES.has(option.value));

const errorStatus = (err: unknown) =>
  err && typeof err === 'object' && 'status' in err ? (err as { status: unknown }).status : undefined;

/**
 * One physical delivery that covers lines of several requisitions, recorded in one all-or-nothing call: the
 * proof of delivery is sent once and the server files it on every requisition together with its goods receipt,
 * so a refused delivery leaves nothing behind. Deliveries with damage, substitutions or rejections go through
 * the receive dialog of each requisition.
 */
export const MultiDeliveryModal: React.FC<{
  open: boolean;
  lines: IOutstandingLine[];
  onClose: () => void;
  onRecorded: () => void;
  /** Someone changed a requisition meanwhile: reload the selected lines (versions and outstanding quantities). */
  onStale: () => Promise<void>;
}> = ({ open, lines, onClose, onRecorded, onStale }) => {
  const [form] = Form.useForm<HeaderValues>();
  const [recordDelivery] = useRecordDeliveryMutation();
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const requisitionCount = useMemo(() => new Set(lines.map((line) => line.requisition.id)).size, [lines]);
  // Never more than is still outstanding: the selection may have been refreshed after someone else received.
  const quantity = (line: IOutstandingLine) => Math.min(quantities[line.id] ?? line.quantity_outstanding, line.quantity_outstanding);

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
      const receipts = await recordDelivery({
        received_at: values.received_at.toISOString(),
        delivery_note_number: values.delivery_note_number?.trim() || undefined,
        carrier: values.carrier?.trim() || undefined,
        received_by_name: values.received_by_name?.trim() || undefined,
        notes: values.notes?.trim() || undefined,
        parts: [...byRequisition].map(([requisitionId, group]) => ({
          requisition_id: requisitionId,
          if_match: group[0].requisition_etag,
          lines: group.map((line) => ({ item_id: line.id, quantity_accepted: quantity(line), quantity_rejected: 0 })),
        })),
        proof: file,
        proof_type: values.document_type,
      }).unwrap();
      notify.success(`${receipts.length} goods receipts recorded`, {
        description: receipts.map((receipt) => receipt.receipt_number).join(', '),
      });
      setQuantities({});
      setFile(null);
      onRecorded();
    } catch (err) {
      const status = errorStatus(err);
      if (status === 412 || status === 409) {
        // Another delivery or change landed first. Nothing was recorded; reload the selection so the next try
        // uses current versions and quantities.
        await onStale();
        const changed = getApiErrorMessage(err, '').match(/RQN-\d+/)?.[0] ?? 'A requisition';
        notify.warning('A requisition changed while you were recording', {
          description: `${changed} was changed by someone else. Nothing was recorded. The lines are up to date now: check the quantities and record again.`,
        });
      } else {
        notify.error('Unable to record the delivery', {
          description: getApiErrorMessage(err, 'Nothing was recorded. Try again.'),
        });
      }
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
      <InlineAlert
        variant="info"
        style={{ marginBottom: 16 }}
        title="Each requisition gets its own goods receipt; either all of them are recorded or none."
        description="For damaged, wrong or rejected goods, receive that requisition on its own so the deviation is recorded."
      />
      <Form form={form} layout="vertical" onFinish={handleFinish} initialValues={{ received_at: dayjs(), document_type: 'delivery_note' }} preserve={false}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0 16px' }}>
          <Form.Item name="received_at" label="Received at" rules={[{ required: true }]}>
            <DatePicker showTime format="DD MMM YYYY, HH:mm" style={{ width: '100%' }} disabledDate={(d) => d.isAfter(dayjs().endOf('day'))} />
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
            {
              title: 'Requisition',
              key: 'requisition',
              width: 150,
              render: (_, line) => <DocKey value={documentNumber(line.requisition.name)} />,
            },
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
                return false;
              }}
              onRemove={() => setFile(null)}
              fileList={file ? [{ uid: 'proof', name: file.name, status: 'done' }] : []}
            >
              <Button icon={<UploadOutlined />}>Choose file</Button>
            </Upload>
            <Typography.Text type="secondary" style={{ fontSize: 'var(--lm-text-xs)' }}>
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
