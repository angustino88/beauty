import React, { useMemo, useState } from 'react';
import { Form, Input, Modal, Select, Spin, Typography } from '@/components/ui/controls';
import { InlineAlert } from '@/shared/notifications';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { useGetApproverCandidatesQuery } from '../receivingApi';
import type { IUserRef } from '../types';
import { ContentLoader } from '@/shared/components/ContentLoader';

const MAX_APPROVERS = 5;

interface Values {
  approver_ids: number[];
  note?: string;
}

/**
 * Ask named lab administrators (who neither own nor edit the draft) to approve it as it stands now.
 * Only the people chosen are notified and only they may decide. Asking again replaces a pending request.
 */
export const RequestApprovalModal: React.FC<{
  open: boolean;
  requisitionId: number;
  isRequired: boolean;
  /** Approvers of the pending request, when changing them. */
  currentApprovers?: IUserRef[];
  loading?: boolean;
  onCancel: () => void;
  onConfirm: (approverIds: number[], note: string) => void | Promise<void>;
}> = ({ open, requisitionId, isRequired, currentApprovers = [], loading, onCancel, onConfirm }) => {
  const [form] = Form.useForm<Values>();
  const [search, setSearch] = useState('');
  const q = useDebouncedValue(search, 250);
  const { data: initial, isLoading } = useGetApproverCandidatesQuery({ requisitionId }, { skip: !open });
  const { data: matches, isFetching } = useGetApproverCandidatesQuery({ requisitionId, q }, { skip: !open || !q.trim() });
  const changing = currentApprovers.length > 0;

  // Keep chosen people selectable while a search narrows the list.
  const options = useMemo(() => {
    const byId = new Map<number, { id: number; name: string; username: string }>();
    [
      ...currentApprovers.map((user) => ({ id: user.id, name: user.display_name, username: user.username })),
      ...(initial ?? []),
      ...(q.trim() ? matches ?? [] : []),
    ].forEach((person) => byId.set(person.id, person));
    return [...byId.values()].map((person) => ({
      value: person.id,
      label: person.username ? `${person.name} (${person.username})` : person.name,
    }));
  }, [currentApprovers, initial, matches, q]);

  const preselected = changing
    ? currentApprovers.map((user) => user.id)
    : initial?.length === 1 ? [initial[0].id] : [];

  return (
    <Modal
      title={changing ? 'Change approvers' : 'Request approval'}
      open={open}
      okText={changing ? 'Ask again' : 'Request approval'}
      okButtonProps={{ loading, disabled: isLoading || (initial?.length ?? 0) === 0 }}
      onCancel={onCancel}
      onOk={() => form.submit()}
      destroyOnClose
    >
      <InlineAlert
        variant="info"
        style={{ marginBottom: 16 }}
        title="Only the people you choose are notified and may decide. The approval covers the draft as it is now; any later edit needs a new approval."
        description={isRequired ? 'This lab requires an approval before a requisition is committed.' : undefined}
      />
      {isLoading ? (
        <ContentLoader rows={3} label="Loading approvers" />
      ) : (initial?.length ?? 0) === 0 ? (
        <InlineAlert
          variant="warning"
          title="Nobody can approve this requisition"
          description="Approvers hold requisition approval and may not own or edit this draft. Ask an administrator, or remove an editor who should approve it."
        />
      ) : (
        <Form<Values>
          form={form}
          layout="vertical"
          initialValues={{ approver_ids: preselected }}
          onFinish={(values) => onConfirm(values.approver_ids, (values.note ?? '').trim())}
          preserve={false}
        >
          <Form.Item
            name="approver_ids"
            label="Approvers"
            extra={<Typography.Text type="secondary" style={{ fontSize: 'var(--lm-text-xs)' }}>Up to {MAX_APPROVERS}. Any one of them can decide.</Typography.Text>}
            rules={[{ required: true, type: 'array', min: 1, message: 'Choose who should approve' }]}
          >
            <Select
              mode="multiple"
              showSearch
              filterOption={false}
              onSearch={setSearch}
              onBlur={() => setSearch('')}
              maxCount={MAX_APPROVERS}
              options={options}
              placeholder="Search by name"
              notFoundContent={isFetching ? <Spin size="small" /> : 'No eligible approver matches'}
              autoFocus
            />
          </Form.Item>
          <Form.Item name="note" label="Note to the approvers" rules={[{ max: 2000 }]}>
            <Input.TextArea rows={3} placeholder="e.g. Needed for the January course; quotation attached" />
          </Form.Item>
        </Form>
      )}
    </Modal>
  );
};
