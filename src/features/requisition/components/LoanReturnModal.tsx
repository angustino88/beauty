import React, { useState } from 'react';
import { Button, Checkbox, DatePicker, Form, Input, Modal, Space, Typography } from '@/components/ui/controls';
import { PaperClipOutlined } from '@/shared/icons';
import dayjs from 'dayjs';
import { getApiErrorMessage, notify, InlineAlert } from '@/shared/notifications';
import type { IRequisition } from '../types';
import { getRequisitionEtag } from '../mapper';
import { useGetRequisitionDocumentsQuery, useRecordLoanReturnMutation } from '../receivingApi';
import { shortHash } from '../receivingMapper';
import { UploadRequisitionDocumentModal } from './UploadRequisitionDocumentModal';
import { countLabel } from '@/shared/utils/countLabel';

interface ReturnValues {
  returned_at: dayjs.Dayjs;
  notes?: string;
}

/** Loans: the equipment went back to the lender. Needs the signed return record; closes the loan. */
export const LoanReturnModal: React.FC<{ open: boolean; requisition: IRequisition; onClose: () => void }> = ({
  open,
  requisition,
  onClose,
}) => {
  const [form] = Form.useForm<ReturnValues>();
  const { data: documents = [] } = useGetRequisitionDocumentsQuery(requisition.id, { skip: !open });
  const [recordReturn, { isLoading }] = useRecordLoanReturnMutation();
  const [selected, setSelected] = useState<number[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const available = documents.filter((doc) => !doc.is_voided && doc.receipt_id === null);
  const hasRecord = available.some((doc) => selected.includes(doc.id) && doc.document_type === 'return_record');
  const allocated = requisition.receiving?.allocated_quantity ?? 0;

  const handleFinish = async (values: ReturnValues) => {
    if (!hasRecord) {
      notify.error('Select the signed return record', { description: 'Attach it first if it is not listed.' });
      return;
    }
    try {
      await recordReturn({
        requisitionId: requisition.id,
        ifMatch: getRequisitionEtag(requisition),
        returnedAt: values.returned_at.toISOString(),
        documentIds: selected,
        notes: values.notes?.trim(),
      }).unwrap();
      notify.success('Return to the lender recorded');
      setSelected([]);
      onClose();
    } catch (err) {
      notify.error('Unable to record the return', { description: getApiErrorMessage(err, 'Reload the requisition and try again.') });
    }
  };

  return (
    <Modal
      title="Return to lender"
      open={open}
      okText="Record return"
      okButtonProps={{ loading: isLoading, disabled: allocated > 0 }}
      onCancel={onClose}
      onOk={() => form.submit()}
      destroyOnClose
    >
      {allocated > 0 && (
        <InlineAlert
          variant="warning"
          style={{ marginBottom: 12 }}
          title={`${countLabel(allocated, 'resource')} ${allocated === 1 ? 'is' : 'are'} still registered against this loan.`}
          description="Remove those links first (Line items → “linked” in the Assets column); they describe equipment the lab no longer holds."
        />
      )}
      <Form form={form} layout="vertical" onFinish={handleFinish} initialValues={{ returned_at: dayjs() }} preserve={false}>
        <Form.Item name="returned_at" label="Returned at" rules={[{ required: true }]}>
          <DatePicker showTime style={{ width: '100%' }} disabledDate={(d) => d.isAfter(dayjs().endOf('day'))} />
        </Form.Item>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <Typography.Text strong>Evidence</Typography.Text>
          <Button size="small" icon={<PaperClipOutlined />} onClick={() => setUploadOpen(true)}>Attach return record</Button>
        </div>
        {available.length === 0 ? (
          <Typography.Text type="secondary">No documents yet. Attach the return / handback record signed by the lender.</Typography.Text>
        ) : (
          <Checkbox.Group value={selected} onChange={(ids) => setSelected(ids as number[])} style={{ width: '100%' }}>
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
          <Input.TextArea rows={2} maxLength={2000} placeholder="Condition on return, who received it" />
        </Form.Item>
      </Form>
      <UploadRequisitionDocumentModal
        open={uploadOpen}
        requisitionId={requisition.id}
        defaultType="return_record"
        title="Attach return record"
        onClose={() => setUploadOpen(false)}
        onUploaded={(doc) => setSelected((ids) => [...ids, doc.id])}
      />
    </Modal>
  );
};
