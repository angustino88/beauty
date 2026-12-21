import { useState } from 'react';
import { Button, Input, Popconfirm, Select, Space, Tag, Tooltip, Typography } from 'antd';
import { DeleteOutlined } from '@/shared/icons';
import {
  useLabsBenchesOptionsRetrieveQuery,
  useLabsEquipmentOptionsRetrieveQuery,
  useLabsLicensesRetrieveQuery,
  useLabsRoomsOptionsRetrieveQuery,
  useLabsStationsOptionsRetrieveQuery,
  useServiceDeskTicketsResourcesCreateByKeyMutation,
  type ResourceTypeEnum,
  type TicketResourceLinkRead,
} from '@/shared/api/generated/api';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { notify } from '@/shared/notifications';
import { formatDateTime } from '@/shared/utils/formatDate';
import { userLabel } from '@/shared/utils/userRef';
import { useUnlinkServiceDeskTicketResourceMutation } from '../api';
import { apiErrorMessage } from '../attachments';
import {
  RESOURCE_TYPE_OPTIONS,
  partitionResourceLinks,
  resourceBadge,
  resourceLinkLabel,
  resourceTypeLabel,
  toResourceOption,
} from '../ticketLinks';
import styles from './ServiceDeskTickets.module.css';

interface TicketResourceLinksSectionProps {
  ticketKey: string;
  links: TicketResourceLinkRead[];
  canManage: boolean;
  onChanged: () => Promise<unknown>;
}

/** Lab resources (equipment, benches, …) this ticket is about; unlinked ones stay as history. */
export function TicketResourceLinksSection({ ticketKey, links, canManage, onChanged }: TicketResourceLinksSectionProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [resourceType, setResourceType] = useState<ResourceTypeEnum>('equipment');
  const [resourceId, setResourceId] = useState<string | null>(null);
  const [unlinkReason, setUnlinkReason] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [linkResource, { isLoading: linking }] = useServiceDeskTicketsResourcesCreateByKeyMutation();
  const [unlinkResource, { isLoading: unlinking }] = useUnlinkServiceDeskTicketResourceMutation();
  const { active, history } = partitionResourceLinks(links);

  const resetForm = () => {
    setIsAdding(false);
    setResourceType('equipment');
    setResourceId(null);
  };

  const handleLink = async () => {
    if (!resourceId) return;
    try {
      await linkResource({
        key: ticketKey,
        linkResourceRequest: { resource_type: resourceType, resource_id: resourceId },
      }).unwrap();
      notify.success(`${resourceTypeLabel(resourceType)} linked`);
      resetForm();
      await onChanged();
    } catch (error) {
      notify.error('Unable to link resource', { description: apiErrorMessage(error) });
    }
  };

  const handleUnlink = async (link: TicketResourceLinkRead) => {
    try {
      await unlinkResource({
        key: ticketKey,
        resourceType: link.resource.type,
        resourceId: link.resource.id,
        reason: unlinkReason.trim(),
      }).unwrap();
      notify.success(`Unlinked ${link.resource.name}`);
      await onChanged();
    } catch (error) {
      notify.error('Unable to unlink resource', { description: apiErrorMessage(error) });
    }
  };

  const linkedIds = new Set(active.filter((l) => l.resource.type === resourceType).map((l) => l.resource.id));

  return (
    <div className={styles.fieldRow}>
      <div className={styles.fieldLabelRow}>
        <span className={styles.fieldLabelGroup}>
          <span className={styles.fieldLabel}>Linked lab resources</span>
          <span className={styles.watcherCountBadge}>{active.length}</span>
        </span>
        {canManage && !isAdding && (
          <button type="button" className={styles.quickActionBtn} onClick={() => setIsAdding(true)}>
            Link resource
          </button>
        )}
      </div>

      {active.length === 0 && !isAdding && (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          No linked resources.
        </Typography.Text>
      )}

      {active.length > 0 && (
        <Space orientation="vertical" size={2} style={{ width: '100%' }}>
          {active.map((link) => (
            <Space key={link.id} size={6} style={{ width: '100%', justifyContent: 'space-between' }}>
              <Space size={4}>
                <Tooltip
                  title={`Linked by ${userLabel(link.linked_by) || link.linked_by.username} on ${formatDateTime(link.linked_at)}`}
                >
                  <span className={styles.categoryChip}>
                    {resourceTypeLabel(link.resource.type)}: {resourceLinkLabel(link)}
                  </span>
                </Tooltip>
                <ResourceBadge badge={link.badge} />
              </Space>
              {canManage && (
                <Popconfirm
                  title={`Unlink ${link.resource.name}?`}
                  description={
                    <Input
                      aria-label="Reason for unlinking"
                      placeholder="Reason (optional)"
                      value={unlinkReason}
                      maxLength={500}
                      onChange={(event) => setUnlinkReason(event.target.value)}
                    />
                  }
                  okText="Unlink"
                  onConfirm={() => handleUnlink(link)}
                  onOpenChange={(open) => {
                    // A fresh reason per row; also covers closing by clicking outside.
                    if (open) setUnlinkReason('');
                  }}
                >
                  <Button
                    type="text"
                    size="small"
                    aria-label={`Unlink ${link.resource.name}`}
                    icon={<DeleteOutlined />}
                    disabled={unlinking}
                  />
                </Popconfirm>
              )}
            </Space>
          ))}
        </Space>
      )}

      {history.length > 0 && (
        <>
          <button type="button" className={styles.quickActionBtn} onClick={() => setShowHistory((v) => !v)}>
            {showHistory ? 'Hide' : 'Show'} unlinked ({history.length})
          </button>
          {showHistory && (
            <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12 }} aria-label="Unlinked resources">
              {history.map((link) => (
                <li key={link.id}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {resourceTypeLabel(link.resource.type)}: {resourceLinkLabel(link)}
                    {link.unlinked_at ? ` · unlinked ${formatDateTime(link.unlinked_at)}` : ''}
                    {link.unlinked_by ? ` by ${userLabel(link.unlinked_by) || link.unlinked_by.username}` : ''}
                    {link.unlink_reason ? ` · “${link.unlink_reason}”` : ''}
                  </Typography.Text>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {canManage && isAdding && (
        <Space orientation="vertical" size={6} style={{ width: '100%', marginTop: 4 }}>
          <Select<ResourceTypeEnum>
            aria-label="Resource type"
            value={resourceType}
            options={RESOURCE_TYPE_OPTIONS}
            onChange={(next) => {
              setResourceType(next);
              setResourceId(null);
            }}
            style={{ width: '100%' }}
          />
          <ResourceSelect
            key={resourceType}
            resourceType={resourceType}
            value={resourceId}
            excludeIds={linkedIds}
            onChange={setResourceId}
          />
          <Space size={6}>
            <Button type="primary" size="small" loading={linking} disabled={!resourceId} onClick={handleLink}>
              Link
            </Button>
            <Button size="small" disabled={linking} onClick={resetForm}>
              Cancel
            </Button>
          </Space>
        </Space>
      )}
    </div>
  );
}

function ResourceBadge({ badge }: { badge?: string }) {
  const meta = resourceBadge(badge);
  if (!meta) return null;
  return (
    <Tooltip title={meta.hint}>
      <Tag color={badge === 'deleted' ? 'error' : 'warning'} style={{ marginInlineEnd: 0 }}>
        {meta.label}
      </Tag>
    </Tooltip>
  );
}

function ResourceSelect({
  resourceType,
  value,
  excludeIds,
  onChange,
}: {
  resourceType: ResourceTypeEnum;
  value: string | null;
  excludeIds: Set<string>;
  onChange: (id: string | null) => void;
}) {
  const [search, setSearch] = useState('');
  const term = search.trim();
  const debouncedTerm = useDebouncedValue(term, 250);
  const q = debouncedTerm.length >= 2 ? debouncedTerm : undefined;
  const results = useResourceSearch(resourceType, q);

  const matchingSearch = term === debouncedTerm;
  const options = matchingSearch
    ? results.rows.map(toResourceOption).filter((option) => !excludeIds.has(option.value))
    : [];
  let emptyText = 'Type at least 2 characters of a name or SKU';
  if (results.isFetching || !matchingSearch) emptyText = 'Searching…';
  else if (results.isError) emptyText = 'Could not load resources. Try searching again.';
  else if (q) emptyText = 'No matching resources';

  return (
    <Select<string | null>
      aria-label={`${resourceTypeLabel(resourceType)} to link`}
      placeholder={`Search ${resourceTypeLabel(resourceType).toLowerCase()} by name or SKU`}
      value={value}
      options={options}
      loading={results.isFetching}
      notFoundContent={emptyText}
      showSearch={{ filterOption: false, onSearch: setSearch }}
      onChange={onChange}
      style={{ width: '100%' }}
    />
  );
}

/** Search the chosen resource type through its existing labs endpoint; only that type's query runs. */
function useResourceSearch(resourceType: ResourceTypeEnum, q: string | undefined) {
  const skip = (type: ResourceTypeEnum) => !q || resourceType !== type;
  const rooms = useLabsRoomsOptionsRetrieveQuery({ q }, { skip: skip('room') });
  const stations = useLabsStationsOptionsRetrieveQuery({ q }, { skip: skip('station') });
  const benches = useLabsBenchesOptionsRetrieveQuery({ q }, { skip: skip('bench') });
  const equipment = useLabsEquipmentOptionsRetrieveQuery({ q }, { skip: skip('equipment') });
  const licenses = useLabsLicensesRetrieveQuery({ q, pageSize: 20 }, { skip: skip('license') });
  const byType = { room: rooms, station: stations, bench: benches, equipment, license: licenses } as const;
  const current = byType[resourceType];
  return {
    rows: (current.currentData?.data ?? []) as { id: number | string; name: string; sku?: string | null }[],
    isFetching: current.isFetching,
    isError: current.isError,
  };
}
