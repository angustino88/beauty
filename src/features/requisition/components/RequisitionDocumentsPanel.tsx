import React, { useState } from 'react';
import { Button, Space, Tooltip, Typography } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { DownloadOutlined, PaperClipOutlined, StopOutlined } from '@/shared/icons';
import dayjs from 'dayjs';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import type { IRequisitionDocument } from '../types';
import {
  useDownloadRequisitionDocumentMutation,
  useGetRequisitionDocumentsQuery,
  useVoidRequisitionDocumentMutation,
} from '../receivingApi';
import { RECEIPT_EVIDENCE_TYPES, formatBytes, shortHash } from '../receivingMapper';
import { ReasonModal } from './ReasonModal';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { UploadRequisitionDocumentModal } from './UploadRequisitionDocumentModal';
import { TableEmpty } from '@/shared/components/TableEmpty';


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

  const handleVoid = async (reason: string, documentIds: number[]) => {
    if (!voidTarget) return;
    try {
      await voidDocument({ requisitionId, documentId: voidTarget.id, reason, documentIds }).unwrap();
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
        locale={{ emptyText: <TableEmpty description="No documents attached yet" /> }}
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
                <Typography.Text type="secondary" style={{ fontSize: 'var(--lm-text-xs)' }}>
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
                <span>{doc.uploaded_at ? dayjs(doc.uploaded_at).format('DD MMM YYYY, HH:mm') : '—'}</span>
                <Typography.Text type="secondary" style={{ fontSize: 'var(--lm-text-xs)' }}>{doc.uploaded_by?.display_name ?? 'Unknown'}</Typography.Text>
              </Space>
            ),
          },
          {
            title: 'Status',
            key: 'status',
            width: 100,
            render: (_, doc) =>
              doc.is_voided ? (
                <Tooltip title={`${doc.void_reason} — ${doc.voided_by?.display_name ?? 'unknown'}, ${doc.voided_at ? dayjs(doc.voided_at).format('DD MMM YYYY, HH:mm') : ''}`}>
                  <span><StatusBadge tone="neutral" label="Voided" /></span>
                </Tooltip>
              ) : (
                <StatusBadge tone="success" label="Active" />
              ),
          },
          {
            title: 'Actions',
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
        evidence={{
          requisitionId,
          exclude: voidTarget?.id,
          hint: 'Attach the correction record behind the void (another document than the one being voided).',
        }}
        onCancel={() => setVoidTarget(null)}
        onConfirm={handleVoid}
      />
    </div>
  );
};
