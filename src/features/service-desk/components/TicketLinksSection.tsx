import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Popconfirm, Select, Space, Tooltip, Typography } from 'antd';
import { DeleteOutlined } from '@/shared/icons';
import {
  useServiceDeskTicketsLinksCreateByKeyMutation,
  useServiceDeskTicketsLinksDestroyByKeyLinkIdMutation,
  useServiceDeskTicketsRetrieveQuery,
  type LinkTypeEnum,
  type TicketLinkRead,
} from '@/shared/api/generated/api';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { notify } from '@/shared/notifications';
import { apiErrorMessage } from '../attachments';
import { LINK_TYPE_OPTIONS, groupTicketLinks, linkedTicketKeys, splitTicketRefName } from '../ticketLinks';
import styles from './ServiceDeskTickets.module.css';

interface TicketLinksSectionProps {
  ticketKey: string;
  links: TicketLinkRead[];
  canManage: boolean;
  onChanged: () => Promise<unknown>;
}

/** Ticket-to-ticket links (blocks / duplicates / relates to / caused by), like Jira issue links. */
export function TicketLinksSection({ ticketKey, links, canManage, onChanged }: TicketLinksSectionProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [linkType, setLinkType] = useState<LinkTypeEnum>('relates_to');
  const [targetKey, setTargetKey] = useState<string | null>(null);
  const [createLink, { isLoading: creating }] = useServiceDeskTicketsLinksCreateByKeyMutation();
  const [deleteLink, { isLoading: deleting }] = useServiceDeskTicketsLinksDestroyByKeyLinkIdMutation();

  const resetForm = () => {
    setIsAdding(false);
    setLinkType('relates_to');
    setTargetKey(null);
  };

  const handleCreate = async () => {
    if (!targetKey) return;
    try {
      await createLink({ key: ticketKey, ticketLinkRequest: { target_key: targetKey, link_type: linkType } }).unwrap();
      notify.success(`Linked to ${targetKey}`);
      resetForm();
      await onChanged();
    } catch (error) {
      notify.error('Unable to link tickets', { description: apiErrorMessage(error) });
    }
  };

  const handleDelete = async (link: TicketLinkRead) => {
    try {
      await deleteLink({ key: ticketKey, linkId: link.id }).unwrap();
      notify.success(`Removed link to ${splitTicketRefName(link.ticket.name).key}`);
      await onChanged();
    } catch (error) {
      notify.error('Unable to remove link', { description: apiErrorMessage(error) });
    }
  };

  const excludeKeys = linkedTicketKeys(links, linkType);
  excludeKeys.add(ticketKey);

  return (
    <div className={styles.fieldRow}>
      <div className={styles.fieldLabelRow}>
        <span className={styles.fieldLabelGroup}>
          <span className={styles.fieldLabel}>Linked tickets</span>
          <span className={styles.watcherCountBadge}>{links.length}</span>
        </span>
        {canManage && !isAdding && (
          <button type="button" className={styles.quickActionBtn} onClick={() => setIsAdding(true)}>
            Link ticket
          </button>
        )}
      </div>

      {links.length === 0 && !isAdding && (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          No linked tickets.
        </Typography.Text>
      )}

      {groupTicketLinks(links).map((group) => (
        <div key={group.label} role="group" aria-label={`${group.label} tickets`}>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {group.label}
          </Typography.Text>
          <Space orientation="vertical" size={2} style={{ width: '100%' }}>
            {group.links.map((link) => {
              const { key, subject } = splitTicketRefName(link.ticket.name);
              return (
                <Space key={link.id} size={6} style={{ width: '100%', justifyContent: 'space-between' }}>
                  <Tooltip title={subject}>
                    <Link to={`/service-desk/${encodeURIComponent(key)}`} style={{ fontSize: 12.5 }}>
                      <strong>{key}</strong>
                      {subject ? ` · ${subject}` : ''}
                    </Link>
                  </Tooltip>
                  {canManage && (
                    <Popconfirm
                      title={`Remove the link to ${key}?`}
                      okText="Remove"
                      onConfirm={() => handleDelete(link)}
                    >
                      <Button
                        type="text"
                        size="small"
                        aria-label={`Remove link to ${key}`}
                        icon={<DeleteOutlined />}
                        disabled={deleting}
                      />
                    </Popconfirm>
                  )}
                </Space>
              );
            })}
          </Space>
        </div>
      ))}

      {canManage && isAdding && (
        <Space orientation="vertical" size={6} style={{ width: '100%', marginTop: 4 }}>
          <Select<LinkTypeEnum>
            aria-label="Link type"
            value={linkType}
            options={LINK_TYPE_OPTIONS}
            onChange={(next) => {
              setLinkType(next);
              if (targetKey && linkedTicketKeys(links, next).has(targetKey)) setTargetKey(null);
            }}
            style={{ width: '100%' }}
          />
          <TicketKeySelect value={targetKey} excludeKeys={excludeKeys} onChange={setTargetKey} />
          <Space size={6}>
            <Button type="primary" size="small" loading={creating} disabled={!targetKey} onClick={handleCreate}>
              Link
            </Button>
            <Button size="small" disabled={creating} onClick={resetForm}>
              Cancel
            </Button>
          </Space>
        </Space>
      )}
    </div>
  );
}

function TicketKeySelect({
  value,
  excludeKeys,
  onChange,
}: {
  value: string | null;
  excludeKeys: Set<string>;
  onChange: (key: string | null) => void;
}) {
  const [search, setSearch] = useState('');
  const term = search.trim();
  const debouncedTerm = useDebouncedValue(term, 250);
  const q = debouncedTerm.length >= 2 ? debouncedTerm : undefined;
  const { currentData, isFetching, isError } = useServiceDeskTicketsRetrieveQuery(
    { q, pageSize: 20 },
    { skip: !q },
  );

  const matchingSearch = term === debouncedTerm;
  const options = matchingSearch
    ? (currentData?.data ?? [])
        .filter((row) => !excludeKeys.has(row.key))
        .map((row) => ({ value: row.key, label: `${row.key} · ${row.subject}` }))
    : [];
  let emptyText = 'Type at least 2 characters of a key or subject';
  if (isFetching || !matchingSearch) emptyText = 'Searching…';
  else if (isError) emptyText = 'Could not load tickets. Try searching again.';
  else if (q) emptyText = 'No matching tickets';

  return (
    <Select<string | null>
      aria-label="Ticket to link"
      placeholder="Search tickets by key or subject"
      value={value}
      options={options}
      loading={isFetching}
      notFoundContent={emptyText}
      showSearch={{ filterOption: false, onSearch: setSearch }}
      onChange={onChange}
      style={{ width: '100%' }}
    />
  );
}
