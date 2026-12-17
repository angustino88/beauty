import React, { useMemo, useState } from 'react';
import { Alert, Button, Checkbox, DatePicker, Form, Input, InputNumber, Modal, Select, Space, Table, Typography } from 'antd';
import { CheckSquareOutlined, PaperClipOutlined } from '@/shared/icons';
import dayjs from 'dayjs';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import type { IRequisitionItem, ReceiptDiscrepancy } from '../types';
import { useGetRequisitionDocumentsQuery, useRecordGoodsReceiptMutation } from '../receivingApi';
import { DISCREPANCY_OPTIONS, RECEIPT_EVIDENCE_TYPES, REJECT_ONLY_DISCREPANCIES, shortHash } from '../receivingMapper';
import { UploadRequisitionDocumentModal } from './UploadRequisitionDocumentModal';
import { TableEmpty } from '@/shared/components/TableEmpty';

interface LineState {
  accepted: number;
  rejected: number;
  serials: string[];
  notes: string;
  discrepancy: ReceiptDiscrepancy;
  actual: string;
}

interface HeaderValues {
  received_at: dayjs.Dayjs;
  delivery_note_number?: string;
  carrier?: string;
  received_by_name?: string;
  notes?: string;
}

/** Goods receipt (GRN): what arrived, what was accepted or rejected, and the documents that prove it. */
export const ReceiveGoodsModal: React.FC<{
  open: boolean;
  requisitionId: number;
  ifMatch: string;
  items: IRequisitionItem[];
  onClose: () => void;
}> = ({ open, requisitionId, ifMatch, items, onClose }) => {
  const [form] = Form.useForm<HeaderValues>();
  const { data: documents = [] } = useGetRequisitionDocumentsQuery(requisitionId, { skip: !open });
  const [record, { isLoading }] = useRecordGoodsReceiptMutation();
  const [lines, setLines] = useState<Record<number, LineState>>({});
  const [selectedDocs, setSelectedDocs] = useState<number[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);

  const outstanding = (item: IRequisitionItem) =>
    item.quantity_outstanding ?? Math.max(item.quantity - (item.quantity_accepted ?? 0) - (item.quantity_closed ?? 0), 0);
  const openItems = items.filter((item) => outstanding(item) > 0);
  const available = documents.filter((doc) => !doc.is_voided && doc.receipt_id === null);
  const hasProof = available.some((doc) => selectedDocs.includes(doc.id) && RECEIPT_EVIDENCE_TYPES.has(doc.document_type));
  const line = (id: number): LineState =>
    lines[id] ?? { accepted: 0, rejected: 0, serials: [], notes: '', discrepancy: 'none', actual: '' };
  const update = (id: number, patch: Partial<LineState>) => setLines((prev) => ({ ...prev, [id]: { ...line(id), ...patch } }));
  const chosenLines = useMemo(
    () => openItems.filter((item) => line(item.id).accepted + line(item.id).rejected > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lines, items],
  );

  /** Everything still expected arrived in good order: accept the outstanding units of every open line. */
  const receiveAll = () =>
    setLines((prev) =>
      Object.fromEntries(
        openItems.map((item) => [
          item.id,
          { ...(prev[item.id] ?? line(item.id)), accepted: outstanding(item), rejected: 0, discrepancy: 'none' as ReceiptDiscrepancy },
        ]),
      ),
    );

  const handleFinish = async (values: HeaderValues) => {
    if (chosenLines.length === 0) {
      notify.error('Enter the received quantity of at least one line');
      return;
    }
    const undescribed = chosenLines.find((item) => line(item.id).discrepancy !== 'none' && !line(item.id).actual.trim() && !line(item.id).notes.trim());
    if (undescribed) {
      notify.error(`Describe the deviation of “${undescribed.description}”`, { description: 'State what actually arrived or how it differs.' });
      return;
    }
    if (!hasProof) {
      notify.error('Select at least one proof of delivery', { description: 'Delivery note, signed receipt, handover record, inspection report or photo.' });
      return;
    }
    try {
      const receipt = await record({
        requisitionId,
        ifMatch,
        body: {
          received_at: values.received_at.toISOString(),
          delivery_note_number: values.delivery_note_number?.trim() || undefined,
          carrier: values.carrier?.trim() || undefined,
          received_by_name: values.received_by_name?.trim() || undefined,
          notes: values.notes?.trim() || undefined,
          document_ids: selectedDocs,
          lines: chosenLines.map((item) => ({
            item_id: item.id,
            quantity_accepted: line(item.id).accepted,
            quantity_rejected: line(item.id).rejected,
            serial_numbers: line(item.id).serials,
            condition_notes: line(item.id).notes || undefined,
            discrepancy: line(item.id).discrepancy,
            received_description: line(item.id).actual.trim() || undefined,
          })),
        },
      }).unwrap();
      notify.success(`Goods receipt ${receipt.receipt_number} recorded`);
      setLines({});
      setSelectedDocs([]);
      onClose();
    } catch (err) {
      notify.error('Unable to record goods receipt', { description: getApiErrorMessage(err, 'Reload the order and try again.') });
    }
  };

  return (
    <Modal title="Receive goods (goods receipt note)" open={open} width="min(1180px, 100vw)" onCancel={onClose} onOk={() => form.submit()} okText="Record receipt" okButtonProps={{ loading: isLoading }} destroyOnClose>
      <Form form={form} layout="vertical" onFinish={handleFinish} initialValues={{ received_at: dayjs() }} preserve={false}>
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

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <Typography.Title level={5} style={{ margin: 0 }}>Quantities</Typography.Title>
          {openItems.length > 0 && (
            <Button size="small" icon={<CheckSquareOutlined />} onClick={receiveAll}>
              Receive all outstanding
            </Button>
          )}
        </div>
        <Table<IRequisitionItem>
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={openItems}
          scroll={{ x: 900, y: 420 }}
          locale={{ emptyText: <TableEmpty description="Every ordered unit has already been received." /> }}
          columns={[
            { title: 'Line', dataIndex: 'description', key: 'description', width: 180 },
            { title: 'Outstanding', key: 'outstanding', width: 100, render: (_, item) => `${outstanding(item)} ${item.unit || 'pcs'}` },
            {
              title: 'Accepted',
              key: 'accepted',
              width: 100,
              render: (_, item) => (
                <InputNumber
                  min={0}
                  max={REJECT_ONLY_DISCREPANCIES.has(line(item.id).discrepancy) ? 0 : outstanding(item)}
                  disabled={REJECT_ONLY_DISCREPANCIES.has(line(item.id).discrepancy)}
                  value={line(item.id).accepted}
                  onChange={(v) => update(item.id, { accepted: Number(v ?? 0) })}
                />
              ),
            },
            {
              title: 'Rejected',
              key: 'rejected',
              width: 100,
              render: (_, item) => (
                <InputNumber min={0} value={line(item.id).rejected} onChange={(v) => update(item.id, { rejected: Number(v ?? 0) })} />
              ),
            },
            {
              title: 'Serial numbers',
              key: 'serials',
              render: (_, item) => (
                <Select
                  mode="tags"
                  style={{ width: '100%', minWidth: 160 }}
                  placeholder="Type and press Enter"
                  value={line(item.id).serials}
                  maxCount={line(item.id).accepted || undefined}
                  onChange={(serials: string[]) => update(item.id, { serials })}
                  tokenSeparators={[',', ' ']}
                />
              ),
            },
            {
              title: 'Matches order?',
              key: 'discrepancy',
              width: 230,
              render: (_, item) => (
                <Space direction="vertical" size={4} style={{ width: '100%' }}>
                  <Select<ReceiptDiscrepancy>
                    style={{ width: '100%' }}
                    options={DISCREPANCY_OPTIONS}
                    value={line(item.id).discrepancy}
                    onChange={(discrepancy) =>
                      update(item.id, REJECT_ONLY_DISCREPANCIES.has(discrepancy)
                        ? { discrepancy, rejected: line(item.id).rejected + line(item.id).accepted, accepted: 0 }
                        : { discrepancy })
                    }
                  />
                  {line(item.id).discrepancy !== 'none' && (
                    <Input
                      placeholder="What actually arrived (brand / model / spec)"
                      maxLength={255}
                      value={line(item.id).actual}
                      onChange={(e) => update(item.id, { actual: e.target.value })}
                    />
                  )}
                  <Input placeholder="Condition notes, e.g. box damaged" value={line(item.id).notes} onChange={(e) => update(item.id, { notes: e.target.value })} />
                </Space>
              ),
            },
          ]}
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '16px 0 8px' }}>
          <Typography.Title level={5} style={{ margin: 0 }}>Evidence</Typography.Title>
          <Button size="small" icon={<PaperClipOutlined />} onClick={() => setUploadOpen(true)}>Attach new document</Button>
        </div>
        {!hasProof && (
          <Alert type="warning" showIcon style={{ marginBottom: 8 }} message="A goods receipt needs at least one proof of delivery: delivery note, signed goods receipt, handover record, inspection report or photo." />
        )}
        {available.length === 0 ? (
          <Typography.Text type="secondary">No unassigned documents. Attach the delivery note or a photo first.</Typography.Text>
        ) : (
          <Checkbox.Group value={selectedDocs} onChange={(ids) => setSelectedDocs(ids as number[])} style={{ width: '100%' }}>
            <Space direction="vertical">
              {available.map((doc) => (
                <Checkbox key={doc.id} value={doc.id}>
                  {doc.document_type_label} · {doc.original_filename} <Typography.Text type="secondary">({shortHash(doc.sha256)})</Typography.Text>
                </Checkbox>
              ))}
            </Space>
          </Checkbox.Group>
        )}
        <Form.Item name="notes" label="Notes" style={{ marginTop: 16 }}>
          <Input.TextArea rows={2} maxLength={2000} />
        </Form.Item>
      </Form>
      <UploadRequisitionDocumentModal
        open={uploadOpen}
        requisitionId={requisitionId}
        onClose={() => setUploadOpen(false)}
        onUploaded={(doc) => setSelectedDocs((ids) => [...ids, doc.id])}
      />
    </Modal>
  );
};
