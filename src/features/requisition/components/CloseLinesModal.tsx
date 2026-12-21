import React, { useState } from 'react';
import { Form, Input, Modal, Select } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { getApiErrorMessage, notify, InlineAlert } from '@/shared/notifications';
import type { IRequisition, IRequisitionItem, LineCloseReason } from '../types';
import { getRequisitionEtag } from '../mapper';
import { useCloseRemainingQuantityMutation } from '../receivingApi';
import { CLOSE_REASON_OPTIONS } from '../receivingMapper';
import { ChangeEvidencePicker } from './ChangeEvidencePicker';
import { countLabel } from '@/shared/utils/countLabel';

interface FormValues {
  reason_code: LineCloseReason;
  reason: string;
}

/**
 * Close the outstanding units of selected lines as never coming, with a reason code, a reason and the supplier's or
 * company's notice. The ordered quantity and what arrived stay on record; voiding a receipt reopens its units.
 */
export const CloseLinesModal: React.FC<{
  open: boolean;
  requisition: IRequisition;
  items: IRequisitionItem[];
  /** Lines selected when the dialog opens; all open lines when omitted. */
  initialItemIds?: number[];
  onClose: () => void;
}> = ({ open, requisition, items, initialItemIds, onClose }) => {
  const [form] = Form.useForm<FormValues>();
  const openLines = items.filter((item) => (item.quantity_outstanding ?? 0) > 0);
  const [selected, setSelected] = useState<number[]>(initialItemIds ?? openLines.map((item) => item.id));
  const [documentIds, setDocumentIds] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [close, { isLoading }] = useCloseRemainingQuantityMutation();
  const units = openLines.filter((item) => selected.includes(item.id)).reduce((sum, item) => sum + (item.quantity_outstanding ?? 0), 0);

  const handleFinish = async (values: FormValues) => {
    setSubmitted(true);
    if (selected.length === 0) {
      notify.error('Select at least one line to close');
      return;
    }
    if (documentIds.length === 0) {
      notify.error('Attach the supplier or company notice first');
      return;
    }
    try {
      await close({
        requisitionId: requisition.id,
        ifMatch: getRequisitionEtag(requisition),
        reason: values.reason.trim(),
        reasonCode: values.reason_code,
        itemIds: selected,
        documentIds,
      }).unwrap();
      notify.success(`${countLabel(units, 'unit')} closed as not coming`);
      onClose();
    } catch (err) {
      notify.error('Unable to close the lines', { description: getApiErrorMessage(err, 'Reload the requisition and try again.') });
    }
  };

  return (
    <Modal
      title="Close lines as not coming"
      open={open}
      width="min(820px, 100vw)"
      okText={`Close ${countLabel(units, 'unit')}`}
      okButtonProps={{ loading: isLoading, danger: true, disabled: selected.length === 0 }}
      onCancel={onClose}
      onOk={() => form.submit()}
      destroyOnClose
    >
      <InlineAlert
        variant="info"
        style={{ marginBottom: 12 }}
        title="The outstanding units of the selected lines are recorded as never coming."
        description="Use Replace on a line instead when another item will be supplied in its place. If nothing was received and every line would close, cancel the request instead."
      />
      <Table<IRequisitionItem>
        rowKey="id"
        size="small"
        pagination={false}
        scroll={{ y: 280 }}
        dataSource={openLines}
        rowSelection={{ selectedRowKeys: selected, onChange: (keys) => setSelected(keys as number[]) }}
        columns={[
          { title: 'Line', dataIndex: 'description', key: 'description', ellipsis: true },
          { title: 'Ordered', key: 'ordered', width: 90, render: (_, item) => `${item.quantity} ${item.unit || 'pcs'}` },
          { title: 'Received', key: 'received', width: 90, render: (_, item) => item.quantity_accepted ?? 0 },
          { title: 'To close', key: 'outstanding', width: 90, render: (_, item) => item.quantity_outstanding ?? 0 },
        ]}
      />
      <Form form={form} layout="vertical" onFinish={handleFinish} preserve={false} style={{ marginTop: 16 }}>
        <Form.Item name="reason_code" label="Why will they not come?" rules={[{ required: true, message: 'Choose a reason' }]}>
          <Select placeholder="Choose a reason" options={CLOSE_REASON_OPTIONS.map(({ value, label }) => ({ value, label }))} />
        </Form.Item>
        <Form.Item
          name="reason"
          label="Details (recorded in the audit trail)"
          rules={[{ required: true, message: 'Details are required' }, { min: 5, message: 'Use at least 5 characters' }, { max: 2000 }]}
        >
          <Input.TextArea rows={2} placeholder="e.g. Vendor letter 12 Dec: lens back-ordered until 2027, company cancelled it" />
        </Form.Item>
      </Form>
      <ChangeEvidencePicker
        requisitionId={requisition.id}
        value={documentIds}
        onChange={setDocumentIds}
        label="Supplier or company notice"
        hint="The document that says these units will not come: the supplier's or company's notice, a cancellation or a correction record."
        uploadTitle="Attach supplier or company notice"
        showMissing={submitted}
      />
    </Modal>
  );
};
