import React, { useState } from 'react';
import { Button, DatePicker, Form, Input, Modal, Select, Space, Table, Tooltip, Typography, Upload } from 'antd';
import type { UploadFile } from 'antd';
import { DownloadOutlined, PaperClipOutlined, StopOutlined, UploadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import type { IRequisitionDocument, RequisitionDocumentType } from '../types';
import {
  useDownloadRequisitionDocumentMutation,
  useGetRequisitionDocumentsQuery,
  useUploadRequisitionDocumentMutation,
  useVoidRequisitionDocumentMutation,
} from '../receivingApi';
import {
  ACCEPTED_DOCUMENT_EXTENSIONS,
  DOCUMENT_TYPE_OPTIONS,
  RECEIPT_EVIDENCE_TYPES,
  formatBytes,
  shortHash,
} from '../receivingMapper';
import { ReasonModal } from './ReasonModal';
import { FIELD } from '../labels';
import { StatusBadge } from '@/shared/components/StatusBadge';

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

export const RequisitionDocumentsPanel: React.FC<{
  requisitionId: number;
  /** Whether the caller may attach and void documents (owner, editors, storekeepers); others only download. */
  canUpload?: boolean;
}> = ({ requisitionId, canUpload = true }) => {
  const { data: documents = [], isFetching } = useGetRequisitionDocumentsQuery(requisitionId, { skip: !requisitionId });
  const [download] = useDownloadRequisitionDocumentMutation();
  const [voidDocument, { isLoading: voiding }] = useVoidRequisitionDocumentMutation();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState<IRequisitionDocument | null>(null);

  const handleDownload = async (doc: IRequisitionDocument) => {
    try {
      const result = await download({ url: doc.download_url, filename: doc.original_filename }).unwrap();
      if (result !== null) throw result;
    } catch (err) {
      notify.error('Download failed', { description: getApiErrorMessage(err, 'The stored file could not be verified.') });
    }
  };

  const handleVoid = async (reason: string) => {
    if (!voidTarget) return;
    try {
      await voidDocument({ requisitionId, documentId: voidTarget.id, reason }).unwrap();
      notify.success('Document voided');
      setVoidTarget(null);
    } catch (err) {
      notify.error('Unable to void document', { description: getApiErrorMessage(err, 'Please try again.') });
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 12 }}>
        <Typography.Text type="secondary">
          Quotations, delivery notes, receipts, invoices and photos. Documents are fingerprinted and never deleted.
        </Typography.Text>
        {canUpload && <Button type="primary" icon={<PaperClipOutlined />} onClick={() => setUploadOpen(true)}>Attach document</Button>}
      </div>
      <Table<IRequisitionDocument>
        rowKey="id"
        size="small"
        loading={isFetching}
        dataSource={documents}
        pagination={false}
        scroll={{ x: 820 }}
        rowClassName={(doc) => (doc.is_voided ? 'lm-row-voided' : '')}
        locale={{ emptyText: 'No documents attached yet' }}
        columns={[
          {
            title: 'Type',
            key: 'type',
            width: 170,
            render: (_, doc) => (
              <Space direction="vertical" size={0}>
                <span>{doc.document_type_label}</span>
                {RECEIPT_EVIDENCE_TYPES.has(doc.document_type) && <StatusBadge fit tone="success" label="Proof of delivery" />}
              </Space>
            ),
          },
          {
            title: 'File',
            key: 'file',
            render: (_, doc) => (
              <Space direction="vertical" size={0}>
                <Typography.Text delete={doc.is_voided}>{doc.original_filename}</Typography.Text>
                <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                  {formatBytes(doc.size)} · SHA-256 <Tooltip title={doc.sha256}><code>{shortHash(doc.sha256)}</code></Tooltip>
                  {doc.reference_number ? ` · No. ${doc.reference_number}` : ''}
                </Typography.Text>
              </Space>
            ),
          },
          {
            title: 'Receipt',
            key: 'receipt',
            width: 120,
            render: (_, doc) => doc.receipt_number ?? <Typography.Text type="secondary">—</Typography.Text>,
          },
          {
            title: 'Uploaded',
            key: 'uploaded',
            width: 150,
            render: (_, doc) => (
              <Space direction="vertical" size={0}>
                <span>{doc.uploaded_at ? dayjs(doc.uploaded_at).format('DD MMM YYYY HH:mm') : '—'}</span>
                <Typography.Text type="secondary" style={{ fontSize: 11 }}>{doc.uploaded_by?.name ?? 'Unknown'}</Typography.Text>
              </Space>
            ),
          },
          {
            title: 'Status',
            key: 'status',
            width: 100,
            render: (_, doc) =>
              doc.is_voided ? (
                <Tooltip title={`${doc.void_reason} — ${doc.voided_by?.name ?? 'unknown'}, ${doc.voided_at ? dayjs(doc.voided_at).format('DD MMM YYYY HH:mm') : ''}`}>
                  <span><StatusBadge tone="neutral" label="Voided" /></span>
                </Tooltip>
              ) : (
                <StatusBadge tone="success" label="Active" />
              ),
          },
          {
            title: '',
            key: 'actions',
            width: 90,
            render: (_, doc) => (
              <Space size={0}>
                <Tooltip title="Download (integrity verified)">
                  <Button type="text" size="small" icon={<DownloadOutlined />} onClick={() => void handleDownload(doc)} />
                </Tooltip>
                {!doc.is_voided && canUpload && (
                  <Tooltip title="Void (recorded by mistake)">
                    <Button type="text" size="small" danger icon={<StopOutlined />} onClick={() => setVoidTarget(doc)} />
                  </Tooltip>
                )}
              </Space>
            ),
          },
        ]}
      />
      <UploadRequisitionDocumentModal open={uploadOpen} requisitionId={requisitionId} onClose={() => setUploadOpen(false)} />
      <ReasonModal
        open={Boolean(voidTarget)}
        title={`Void ${voidTarget?.original_filename ?? 'document'}`}
        description="The document stays on record (and downloadable) but no longer counts as evidence. This cannot be undone."
        confirmLabel="Void document"
        loading={voiding}
        onCancel={() => setVoidTarget(null)}
        onConfirm={handleVoid}
      />
    </div>
  );
};
