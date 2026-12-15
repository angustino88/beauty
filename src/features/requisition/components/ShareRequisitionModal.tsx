import React, { useState } from 'react';
import { Alert, Avatar, Button, Empty, List, Modal, Popconfirm, Select, Space, Tag, Typography } from 'antd';
import { DeleteOutlined, UserAddOutlined } from '@ant-design/icons';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import {
  useGetCollaboratorCandidatesQuery,
  useGetRequisitionCollaboratorsQuery,
  useRemoveRequisitionCollaboratorMutation,
  useSetRequisitionCollaboratorMutation,
} from '../api';
import type { CollaboratorRole, IRequisition } from '../types';

const ROLE_OPTIONS: { value: CollaboratorRole; label: string; description: string }[] = [
  { value: 'editor', label: 'Editor', description: 'Changes the draft and its lines, and can send or cancel it' },
  { value: 'viewer', label: 'Viewer', description: 'Follows the requisition; cannot change the draft' },
];

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || '?';

/**
 * Share a requisition draft with other lab coordinators or administrators.
 * The creator invites, changes roles and removes; a collaborator can leave; everyone else sees who works on it.
 */
export const ShareRequisitionModal: React.FC<{
  open: boolean;
  requisition: IRequisition;
  currentUserId?: number;
  onClose: () => void;
}> = ({ open, requisition, currentUserId, onClose }) => {
  const requisitionId = requisition.id;
  const { data, isFetching } = useGetRequisitionCollaboratorsQuery(requisitionId, { skip: !open });
  const canManage = data?.access.can_manage_collaborators ?? false;
  const [search, setSearch] = useState('');
  const q = useDebouncedValue(search, 250);
  const { data: candidates = [], isFetching: searching } = useGetCollaboratorCandidatesQuery(
    { requisitionId, q },
    { skip: !open || !canManage },
  );
  const [picked, setPicked] = useState<number | undefined>();
  const [role, setRole] = useState<CollaboratorRole>('editor');
  const [setCollaborator, { isLoading: saving }] = useSetRequisitionCollaboratorMutation();
  const [removeCollaborator] = useRemoveRequisitionCollaboratorMutation();

  const invite = async () => {
    if (!picked) return;
    try {
      await setCollaborator({ requisitionId, userId: picked, role }).unwrap();
      notify.success('Collaborator invited');
      setPicked(undefined);
      setSearch('');
    } catch (err) {
      notify.error('Unable to invite', { description: getApiErrorMessage(err, 'Please try again.') });
    }
  };

  const changeRole = async (userId: number, next: CollaboratorRole) => {
    try {
      await setCollaborator({ requisitionId, userId, role: next }).unwrap();
    } catch (err) {
      notify.error('Unable to change the role', { description: getApiErrorMessage(err, 'Please try again.') });
    }
  };

  const remove = async (userId: number, leaving: boolean) => {
    try {
      await removeCollaborator({ requisitionId, userId }).unwrap();
      notify.success(leaving ? 'You left this requisition' : 'Access removed');
      if (leaving) onClose();
    } catch (err) {
      notify.error('Unable to remove access', { description: getApiErrorMessage(err, 'Please try again.') });
    }
  };

  const owner = data?.owner ?? requisition.owner ?? null;
  const collaborators = data?.collaborators ?? [];

  return (
    <Modal
      title={`Share ${requisition.requisition_number}`}
      open={open}
      onCancel={onClose}
      footer={<Button onClick={onClose}>Done</Button>}
      width={560}
      destroyOnHidden
    >
      <Typography.Paragraph type="secondary">
        Only the creator and invited editors can change this draft. Other coordinators and administrators can still
        open it. Downloaded Excel copies cannot be recalled.
      </Typography.Paragraph>

      {canManage && (
        <Space.Compact style={{ width: '100%', marginBottom: 16 }}>
          <Select
            showSearch
            allowClear
            aria-label="Coordinator or administrator to invite"
            placeholder="Find a coordinator or administrator"
            style={{ flex: 1 }}
            filterOption={false}
            onSearch={setSearch}
            value={picked}
            onChange={setPicked}
            loading={searching}
            notFoundContent={searching ? 'Searching…' : 'No coordinator or administrator matches'}
            options={candidates.map((c) => ({
              value: c.id,
              label: c.name === c.username || !c.username ? c.name : `${c.name} (${c.username})`,
            }))}
          />
          <Select
            aria-label="Role"
            value={role}
            onChange={setRole}
            style={{ width: 120 }}
            options={ROLE_OPTIONS.map(({ value, label }) => ({ value, label }))}
          />
          <Button type="primary" icon={<UserAddOutlined />} disabled={!picked} loading={saving} onClick={invite}>
            Invite
          </Button>
        </Space.Compact>
      )}

      {!owner && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message="This draft has no active owner, so every coordinator and administrator can edit it."
        />
      )}

      <List
        loading={isFetching && !data}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nobody invited yet" /> }}
        dataSource={[
          ...(owner ? [{ key: `owner-${owner.id}`, user: owner, owner: true as const }] : []),
          ...collaborators.map((c) => ({ key: `c-${c.user.id}`, user: c.user, owner: false as const, collaborator: c })),
        ]}
        renderItem={(row) => {
          const self = row.user.id === currentUserId;
          const collaborator = 'collaborator' in row ? row.collaborator : undefined;
          return (
            <List.Item
              actions={
                row.owner || !collaborator
                  ? []
                  : [
                      canManage ? (
                        <Select
                          key="role"
                          size="small"
                          aria-label={`Role of ${row.user.name}`}
                          value={collaborator.role}
                          style={{ width: 100 }}
                          onChange={(next) => void changeRole(row.user.id, next)}
                          options={ROLE_OPTIONS.map(({ value, label }) => ({ value, label }))}
                        />
                      ) : (
                        <Tag key="role">{collaborator.role_label}</Tag>
                      ),
                      (canManage || self) && (
                        <Popconfirm
                          key="remove"
                          title={self ? 'Leave this requisition?' : `Remove ${row.user.name}?`}
                          okText={self ? 'Leave' : 'Remove'}
                          okButtonProps={{ danger: true }}
                          onConfirm={() => remove(row.user.id, self)}
                        >
                          <Button
                            size="small"
                            type="text"
                            danger
                            icon={<DeleteOutlined />}
                            aria-label={self ? 'Leave requisition' : `Remove ${row.user.name}`}
                          />
                        </Popconfirm>
                      ),
                    ].filter(Boolean)
              }
            >
              <List.Item.Meta
                avatar={<Avatar size="small">{initials(row.user.name)}</Avatar>}
                title={<span>{row.user.name}{self ? ' (you)' : ''}</span>}
                description={
                  row.owner
                    ? 'Creator · owns the draft'
                    : ROLE_OPTIONS.find((option) => option.value === collaborator?.role)?.description
                }
              />
            </List.Item>
          );
        }}
      />
    </Modal>
  );
};
