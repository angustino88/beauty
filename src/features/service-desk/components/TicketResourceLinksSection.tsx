import { useId, useState } from 'react';
import { Button, Popconfirm, Select, Tag, Tooltip } from '@/components/ui/controls';
import {
  CloseOutlined,
  DownOutlined,
  RightOutlined,
  ToolOutlined,
} from '@/shared/icons';
import {
  useServiceDeskTicketsResourcesCreateByKeyMutation,
  type ResourceTypeEnum,
  type TicketResourceLinkRead,
} from '@/shared/api/generated/api';
import { notify } from '@/shared/notifications';
import { formatDateTime } from '@/shared/utils/formatDate';
import { userLabel } from '@/shared/utils/userRef';
import { useUnlinkServiceDeskTicketResourceMutation } from '../api';
import { apiErrorMessage } from '../attachments';
import {
  RESOURCE_TYPE_OPTIONS,
  partitionResourceLinks,
  resourceBadge,
  resourceTypeLabel,
} from '../ticketLinks';
import { ResourceSelect } from './ResourceSelect';
import { RESOURCE_ICONS } from './resourceIcons';
import sidebar from './ServiceDeskTickets.module.css';
import styles from './TicketLinks.module.css';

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
  const [showHistory, setShowHistory] = useState(false);
  const [linkResource, { isLoading: linking }] = useServiceDeskTicketsResourcesCreateByKeyMutation();
  const [unlinkResource, { isLoading: unlinking }] = useUnlinkServiceDeskTicketResourceMutation();
  const { active, history } = partitionResourceLinks(links);
  const typeFieldId = useId();
  const resourceFieldId = useId();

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
      }).unwrap();
      notify.success(`Unlinked ${link.resource.name}`);
      await onChanged();
    } catch (error) {
      notify.error('Unable to unlink resource', { description: apiErrorMessage(error) });
    }
  };

  const linkedIds = new Set(active.filter((l) => l.resource.type === resourceType).map((l) => l.resource.id));

  return (
    <div className={styles.block}>
      <div className={sidebar.fieldLabelRow}>
        <span className={sidebar.fieldLabelGroup}>
          <span className={sidebar.fieldLabel}>Lab resources</span>
          <span className={sidebar.watcherCountBadge}>{active.length}</span>
        </span>
        {canManage && !isAdding && (
          <button type="button" className={sidebar.quickActionBtn} onClick={() => setIsAdding(true)}>
            Link resource
          </button>
        )}
      </div>

      {active.length === 0 && !isAdding && <p className={styles.empty}>No linked resources yet.</p>}

      {active.length > 0 && (
        <ul className={styles.list} aria-label="Linked lab resources">
          {active.map((link) => (
            <li
              key={link.id}
              className={styles.row}
              title={`Linked by ${userLabel(link.linked_by) || link.linked_by.username}, ${formatDateTime(link.linked_at)}`}
            >
              <ResourceIcon type={link.resource.type} />
              <ResourceText link={link} />
              <span className={styles.trailing}>
                <ResourceBadge badge={link.badge?.value} />
                {canManage && (
                  <Popconfirm
                    title={`Unlink ${link.resource.name}?`}
                    okText="Unlink"
                    okButtonProps={{ danger: true }}
                    onConfirm={() => handleUnlink(link)}
                  >
                    <Button
                      className={styles.rowAction}
                      type="text"
                      size="small"
                      aria-label={`Unlink ${link.resource.name}`}
                      icon={<CloseOutlined />}
                      disabled={unlinking}
                    />
                  </Popconfirm>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {history.length > 0 && (
        <>
          <button
            type="button"
            className={styles.historyToggle}
            aria-expanded={showHistory}
            onClick={() => setShowHistory((v) => !v)}
          >
            {showHistory ? <DownOutlined /> : <RightOutlined />}
            {showHistory ? 'Hide' : 'Show'} unlinked ({history.length})
          </button>
          {showHistory && (
            <ul className={styles.list} aria-label="Unlinked resources">
              {history.map((link) => (
                <li key={link.id} className={`${styles.row} ${styles.historyRow}`}>
                  <ResourceIcon type={link.resource.type} />
                  <span className={styles.resourceText}>
                    <span className={styles.subject} title={link.resource.name}>
                      {link.resource.name}
                    </span>
                    <span className={styles.resourceMeta} title={unlinkSummary(link)}>
                      {unlinkSummary(link)}
                    </span>
                  </span>
                  <span />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {canManage && isAdding && (
        <div className={styles.form} role="group" aria-label="Link a lab resource">
          <div className={styles.field}>
            <label className={styles.fieldCaption} htmlFor={typeFieldId}>
              Type
            </label>
            <Select<ResourceTypeEnum>
              id={typeFieldId}
              aria-label="Resource type"
              value={resourceType}
              options={RESOURCE_TYPE_OPTIONS.map((option) => ({
                ...option,
                label: (
                  <span className={styles.option}>
                    {RESOURCE_ICONS[option.value]}
                    {option.label}
                  </span>
                ),
              }))}
              onChange={(next) => {
                setResourceType(next);
                setResourceId(null);
              }}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.fieldCaption} htmlFor={resourceFieldId}>
              {resourceTypeLabel(resourceType)}
            </label>
            <ResourceSelect
              key={resourceType}
              id={resourceFieldId}
              resourceType={resourceType}
              value={resourceId}
              excludeIds={linkedIds}
              onChange={setResourceId}
            />
          </div>
          <div className={styles.formActions}>
            <Button disabled={linking} onClick={resetForm}>
              Cancel
            </Button>
            <Button type="primary" loading={linking} disabled={!resourceId} onClick={handleLink}>
              Link
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function ResourceIcon({ type }: { type: ResourceTypeEnum }) {
  return (
    <span className={styles.resourceIcon} aria-hidden="true">
      {RESOURCE_ICONS[type] ?? <ToolOutlined />}
    </span>
  );
}

function ResourceText({ link }: { link: TicketResourceLinkRead }) {
  const code = typeof link.snapshot?.code === 'string' ? link.snapshot.code : '';
  const meta = [resourceTypeLabel(link.resource.type), code && code !== link.resource.name ? code : '']
    .filter(Boolean)
    .join(' · ');
  return (
    <span className={styles.resourceText}>
      <span className={styles.subject} title={link.resource.name}>
        {link.resource.name}
      </span>
      <span className={styles.resourceMeta}>{meta}</span>
    </span>
  );
}

function unlinkSummary(link: TicketResourceLinkRead): string {
  const who = link.unlinked_by ? userLabel(link.unlinked_by) || link.unlinked_by.username : '';
  return [
    link.unlinked_at ? `Unlinked ${formatDateTime(link.unlinked_at)}` : 'Unlinked',
    who,
    link.unlink_reason ? `“${link.unlink_reason}”` : '',
  ]
    .filter(Boolean)
    .join(' · ');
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
