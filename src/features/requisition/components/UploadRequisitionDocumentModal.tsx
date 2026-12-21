import React, { useState } from 'react';
import { DatePicker, Form, Input, Modal, Select, Upload } from '@/components/ui/controls';
import type { UploadFile } from '@/components/ui/controls';
import { UploadOutlined } from '@/shared/icons';
import dayjs from 'dayjs';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import type { IRequisitionDocument, RequisitionDocumentType } from '../types';
import { useUploadRequisitionDocumentMutation } from '../receivingApi';
import { ACCEPTED_DOCUMENT_EXTENSIONS, DOCUMENT_TYPE_OPTIONS, shortHash } from '../receivingMapper';
import { FIELD } from '../labels';

interface UploadFormValues {
  document_type: RequisitionDocumentType;
  reference_number?: string;
  document_date?: dayjs.Dayjs;
  description?: string;
}

export const UploadRequisitionDocumentModal: React.FC<{
  open: boolean;
  requisitionId: number;
  defaultType?: RequisitionDocumentType;
  /** Link the upload to this goods receipt (e.g. the signed record). */
  receiptId?: number;
  title?: string;
  onClose: () => void;
  onUploaded?: (document: IRequisitionDocument) => void;
}> = ({ open, requisitionId, defaultType = 'delivery_note', receiptId, title = 'Attach document', onClose, onUploaded }) => {
  const [form] = Form.useForm<UploadFormValues>();
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [upload, { isLoading }] = useUploadRequisitionDocumentMutation();

  const handleFinish = async (values: UploadFormValues) => {
    const file = files[0]?.originFileObj;
    if (!file) {
      notify.error('Choose a file to upload');
      return;
    }
    try {
      const document = await upload({
        requisitionId,
        body: {
          file,
          document_type: values.document_type,
          reference_number: values.reference_number?.trim() || undefined,
          document_date: values.document_date?.format('YYYY-MM-DD'),
          description: values.description?.trim() || undefined,
          receipt_id: receiptId,
        },
      }).unwrap();
      notify.success('Document attached', { description: `Fingerprint ${shortHash(document.sha256)}` });
      setFiles([]);
      form.resetFields();
      onUploaded?.(document);
      onClose();
    } catch (err) {
      notify.error('Unable to attach document', { description: getApiErrorMessage(err, 'Check the file and try again.') });
    }
  };

  return (
    <Modal title={title} open={open} onCancel={onClose} onOk={() => form.submit()} okText="Upload" okButtonProps={{ loading: isLoading }} destroyOnClose>
      <Form form={form} layout="vertical" onFinish={handleFinish} initialValues={{ document_type: defaultType }} preserve={false}>
        <Form.Item label="File" required extra="PDF, image, Office or text file · max 25 MB. The file is fingerprinted (SHA-256) and can never be deleted, only voided.">
          <Upload.Dragger
            accept={ACCEPTED_DOCUMENT_EXTENSIONS}
            maxCount={1}
            fileList={files}
            beforeUpload={() => false}
            onChange={({ fileList }) => setFiles(fileList.slice(-1))}
          >
            <p><UploadOutlined /> Click or drop a file here</p>
          </Upload.Dragger>
        </Form.Item>
        <Form.Item name="document_type" label="Document type" rules={[{ required: true }]}>
          <Select options={DOCUMENT_TYPE_OPTIONS} showSearch optionFilterProp="label" />
        </Form.Item>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
          <Form.Item name="reference_number" label={FIELD.documentNo}>
            <Input maxLength={100} placeholder="e.g. DN-2026-118, INV-4471" />
          </Form.Item>
          <Form.Item name="document_date" label={FIELD.documentDate}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
        </div>
        <Form.Item name="description" label="Description">
          <Input maxLength={500} placeholder="Optional" />
        </Form.Item>
      </Form>
    </Modal>
  );
};
