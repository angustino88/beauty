import { useId, useState } from 'react';
import { Button, Popconfirm, Select } from '@/components/ui/controls';
import { CloseOutlined } from '@/shared/icons';
import {
  useServiceDeskTicketsLinksCreateByKeyMutation,
  useServiceDeskTicketsLinksDestroyByKeyLinkIdMutation,
  useServiceDeskTicketsRetrieveQuery,
  type LinkTypeEnum,
  type TicketLinkRead,
} from '@/shared/api/generated/api';
import { DocKey } from '@/shared/components/DocKey';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { notify } from '@/shared/notifications';
import { apiErrorMessage } from '../attachments';
import { TicketStatusBadge } from './TicketBadges';
import { LINK_TYPE_OPTIONS, groupTicketLinks, linkedTicketKeys, splitTicketRefName } from '../ticketLinks';
import sidebar from './ServiceDeskTickets.module.css';
import styles from './TicketLinks.module.css';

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
  const typeFieldId = useId();
  const ticketFieldId = useId();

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
    <div className={styles.block}>
      <div className={sidebar.fieldLabelRow}>
        <span className={sidebar.fieldLabelGroup}>
          <span className={sidebar.fieldLabel}>Linked tickets</span>
          <span className={sidebar.watcherCountBadge}>{links.length}</span>
        </span>
        {canManage && !isAdding && (
          <button type="button" className={sidebar.quickActionBtn} onClick={() => setIsAdding(true)}>
            Link ticket
          </button>
        )}
      </div>

      {links.length === 0 && !isAdding && <p className={styles.empty}>No linked tickets yet.</p>}

      {groupTicketLinks(links).map((group) => (
        <div key={group.label} role="group" aria-label={`${group.label} tickets`}>
          <p className={styles.groupLabel}>{group.label}</p>
          <ul className={styles.list}>
            {group.links.map((link) => {
              const { key, subject } = splitTicketRefName(link.ticket.name);
              return (
                <li key={link.id} className={`${styles.row} ${styles.ticketRow}`}>
                  <span className={styles.keyCell}>
                    <DocKey value={key} to={`/service-desk/${encodeURIComponent(key)}`} title={`Open ${key}`} />
                  </span>
                  <span className={styles.statusCell}>
                    <TicketStatusBadge
                      status={link.ticket_status}
                      systemState={link.ticket_system_state}
                      compact
                    />
                  </span>
                  <span className={styles.subject} title={subject}>
                    {subject}
                  </span>
                  {canManage ? (
                    <Popconfirm
                      title={`Remove the link to ${key}?`}
                      okText="Remove"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => handleDelete(link)}
                    >
                      <Button
                        className={styles.rowAction}
                        type="text"
                        size="small"
                        aria-label={`Remove link to ${key}`}
                        icon={<CloseOutlined />}
                        disabled={deleting}
                      />
                    </Popconfirm>
                  ) : (
                    <span className={styles.actionCell} />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      {canManage && isAdding && (
        <div className={styles.form} role="group" aria-label="Link another ticket">
          <div className={styles.field}>
            <label className={styles.fieldCaption} htmlFor={typeFieldId}>
              This ticket
            </label>
            <Select<LinkTypeEnum>
              id={typeFieldId}
              aria-label="Link type"
              value={linkType}
              options={LINK_TYPE_OPTIONS}
              onChange={(next) => {
                setLinkType(next);
                if (targetKey && linkedTicketKeys(links, next).has(targetKey)) setTargetKey(null);
              }}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.fieldCaption} htmlFor={ticketFieldId}>
              Ticket
            </label>
            <TicketKeySelect id={ticketFieldId} value={targetKey} excludeKeys={excludeKeys} onChange={setTargetKey} />
          </div>
          <div className={styles.formActions}>
            <Button disabled={creating} onClick={resetForm}>
              Cancel
            </Button>
            <Button type="primary" loading={creating} disabled={!targetKey} onClick={handleCreate}>
              Link
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function TicketKeySelect({
  id,
  value,
  excludeKeys,
  onChange,
}: {
  id: string;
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
        .map((row) => ({
          value: row.key,
          // Plain text for the accessible name and the selected value; optionRender draws the row.
          label: `${row.key} · ${row.subject}`,
          subject: row.subject,
        }))
    : [];
  let emptyText = 'Type at least 2 characters of a key or subject';
  if (isFetching || !matchingSearch) emptyText = 'Searching…';
  else if (isError) emptyText = 'Could not load tickets. Try searching again.';
  else if (q) emptyText = 'No matching tickets';

  return (
    <Select<string | null>
      id={id}
      aria-label="Ticket to link"
      placeholder="Search by key or subject"
      value={value}
      options={options}
      loading={isFetching}
      notFoundContent={emptyText}
      showSearch={{ filterOption: false, onSearch: setSearch }}
      optionRender={(option) => (
        <span className={styles.option}>
          <span className={styles.optionKey}>{option.value}</span>
          <span className={styles.optionText}>{option.data.subject}</span>
        </span>
      )}
      onChange={onChange}
    />
  );
}
