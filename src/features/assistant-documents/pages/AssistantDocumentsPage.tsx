import { useState } from 'react';
import { Trash2, Upload as UploadIcon } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { Table } from '@/components/tables/Table';
import tableStyles from '@/components/tables/AppTable.module.css';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Upload, type ColumnsType } from '@/components/ui/controls';
import { formatFileSize } from '@/features/service-desk/attachments';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { InlineAlert, getApiErrorMessage, notify } from '@/shared/notifications';
import { formatDateTime } from '@/shared/utils/formatDate';
import {
  CHATBOT_URL,
  useDeleteAssistantDocumentMutation,
  useGetAssistantLibraryQuery,
  useUploadAssistantDocumentMutation,
} from '../api';
import { asSentence, isDocumentExists, isUploaded, uploadProblem } from '../documents';
import type { AssistantDocument } from '../types';

const SOURCE_LABEL: Record<AssistantDocument['source'], string> = {
  upload: 'Uploaded',
  folder: 'Server folder',
  example: 'Sample',
};

/** The policies, rules and procedures the chat assistant answers from (lab administrators). */
export default function AssistantDocumentsPage() {
  const { data, isLoading, isFetching, error, refetch } = useGetAssistantLibraryQuery(undefined, { skip: !CHATBOT_URL });
  const [upload] = useUploadAssistantDocumentMutation();
  const [remove] = useDeleteAssistantDocumentMutation();
  const [uploading, setUploading] = useState(false);
  /** Files whose name is taken, waiting for a yes or no, one after the other. */
  const [toReplace, setToReplace] = useState<File[]>([]);
  const [toDelete, setToDelete] = useState<AssistantDocument | null>(null);

  const documents = data?.documents ?? [];
  const canUpload = Boolean(data?.can_upload);
  const onlySamples = documents.length > 0 && documents.every((document) => document.source === 'example');

  const send = async (file: File, replace: boolean) => {
    try {
      const saved = await upload({ file, replace }).unwrap();
      notify.success(replace ? 'Document replaced' : 'Document added', { description: saved.name });
    } catch (problem) {
      if (!replace && isDocumentExists(problem)) {
        setToReplace((files) => [...files, file]);
        return;
      }
      notify.error('Unable to add document', { description: `${file.name}: ${getApiErrorMessage(problem)}` });
    }
  };

  const addFiles = async (files: File[]) => {
    if (!data) return;
    setUploading(true);
    for (const file of files) {
      const problem = uploadProblem(file, data);
      if (problem) notify.error('Unable to add document', { description: `${file.name}: ${problem}` });
      else if (isUploaded(file.name, documents)) setToReplace((waiting) => [...waiting, file]);
      else await send(file, false);
    }
    setUploading(false);
  };

  const deleteDocument = async (document: AssistantDocument) => {
    try {
      await remove(document.name).unwrap();
      notify.success('Document deleted', { description: document.name });
    } catch (problem) {
      notify.error('Unable to delete document', { description: getApiErrorMessage(problem) });
      throw problem; // keeps the dialog open
    }
  };

  const columns: ColumnsType<AssistantDocument> = [
    {
      title: 'Document',
      key: 'name',
      render: (_, row) => (
        <div className="tw:flex tw:min-w-0 tw:flex-col tw:text-left">
          <span className="tw:font-medium tw:text-foreground tw:wrap-anywhere">{row.title ?? row.name}</span>
          {row.title && <span className="tw:text-xs tw:font-regular tw:text-text-secondary tw:wrap-anywhere">{row.name}</span>}
        </div>
      ),
    },
    {
      title: 'Status',
      key: 'status',
      width: 280,
      render: (_, row) => (
        <div className="tw:flex tw:flex-col tw:items-start tw:gap-1">
          {!row.is_used && <StatusBadge tone="danger" label="Not used" fit />}
          {row.is_used && <StatusBadge tone={row.problem ? 'warning' : 'success'} label={row.problem ? 'Partly used' : 'In use'} fit />}
          {row.problem && <span className="tw:text-xs tw:text-text-secondary">{asSentence(row.problem)}</span>}
        </div>
      ),
    },
    { title: 'Added from', key: 'source', width: 130, render: (_, row) => SOURCE_LABEL[row.source] },
    { title: 'Size', key: 'size', width: 100, render: (_, row) => formatFileSize(row.size_bytes) },
    { title: 'Updated', key: 'modified', width: 170, render: (_, row) => formatDateTime(row.modified_at) },
    {
      title: '',
      key: 'actions',
      width: 60,
      render: (_, row) =>
        row.source === 'upload' && canUpload ? (
          <Button variant="ghost" size="icon" aria-label={`Delete ${row.name}`} onClick={() => setToDelete(row)}>
            <Trash2 />
          </Button>
        ) : null,
    },
  ];

  const uploadButton = (
    <Upload
      multiple
      accept={data?.accepted_extensions.join(',')}
      showUploadList={false}
      disabled={uploading}
      beforeUpload={(file, files) => {
        if (file === files[0]) void addFiles(files);
        return false;
      }}
    >
      <Button disabled={uploading}>
        <UploadIcon />
        {uploading ? 'Uploading…' : 'Upload documents'}
      </Button>
    </Upload>
  );

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      <PageHeader
        title="Assistant documents"
        description="The policies, rules and procedures the chat assistant answers from. Everyone who uses the assistant can ask about them, so leave out anything confidential."
        controls={canUpload && uploadButton}
      />

      {!CHATBOT_URL && (
        <InlineAlert variant="info" title="The assistant is not configured for this environment" />
      )}
      {error && (
        <InlineAlert
          variant="error"
          title="Unable to load the documents"
          description={getApiErrorMessage(error)}
          onRetry={() => void refetch()}
        />
      )}
      {data && !canUpload && (
        <InlineAlert
          variant="info"
          title="Uploading is turned off"
          description="Documents come from the assistant's server. Ask whoever runs it to turn uploading on."
        />
      )}
      {onlySamples && canUpload && (
        <InlineAlert
          variant="warning"
          title="The assistant is using sample documents"
          description="They are not your lab's rules. They are left out as soon as you upload a document."
        />
      )}

      {isLoading && <TableSkeleton rows={4} />}
      {data && (
        <>
          <Table<AssistantDocument>
            className={`${tableStyles.table} ${tableStyles.stackOnPhone}`}
            rowKey={(row) => `${row.source}/${row.name}`}
            columns={stackOnPhone(columns)}
            dataSource={documents}
            loading={isFetching}
            pagination={false}
            locale={{
              emptyText: (
                <TableEmpty
                  title="No documents yet"
                  description="Until you add one, the assistant cannot answer questions about lab rules."
                />
              ),
            }}
          />
          {canUpload && (
            <p className="tw:m-0 tw:text-sm tw:text-text-secondary">
              {`Accepted: ${data.accepted_extensions.join(', ')}, up to ${formatFileSize(data.max_file_bytes)} each. A scanned PDF needs text recognition (OCR) first.`}
            </p>
          )}
        </>
      )}

      {toReplace[0] && (
        <ConfirmDialog
          key={`${toReplace.length}/${toReplace[0].name}`}
          open
          onOpenChange={() => setToReplace((files) => files.slice(1))}
          variant="warning"
          title="Replace this document?"
          description={`"${toReplace[0].name}" is already there. The assistant will use the new version, and the current one is deleted.`}
          confirmText="Replace"
          onConfirm={() => send(toReplace[0], true)}
        />
      )}
      {toDelete && (
        <ConfirmDialog
          open
          onOpenChange={() => setToDelete(null)}
          variant="danger"
          title="Delete this document?"
          description={`The assistant stops answering from "${toDelete.title ?? toDelete.name}". This cannot be undone.`}
          confirmText="Delete"
          onConfirm={() => deleteDocument(toDelete)}
        />
      )}
    </div>
  );
}
