import dayjs from 'dayjs';
import { DatePicker, Select, Space, Spin, Tooltip, Typography } from '@/components/ui/controls';
import { InfoCircleOutlined } from '@/shared/icons';
import type { TicketDetailRead, TicketTypeEnum, UrgencyEnum, CatalogOptionListRead } from '@/shared/api/generated/api';
import { InlineAlert } from '@/shared/notifications';
import { userLabel } from '@/shared/utils/userRef';
import { TicketRecordDetails } from './TicketRecordDetails';
import { TicketLinksSection } from './TicketLinksSection';
import { TicketResourceLinksSection } from './TicketResourceLinksSection';
import { ServiceDeskPeopleSelect } from './ServiceDeskPeopleSelect';
import { TicketPriorityBadge, TicketTypeBadge, TicketUserChip } from './TicketBadges';
import styles from './ServiceDeskTickets.module.css';
import { TICKET_TYPE_OPTIONS, IMPACT_URGENCY_OPTIONS, type TicketStatusMeta } from '../ticketPresentation';
import { impactSavedMessage } from '../ticketWorkflowView';
import type { TicketWatchers } from '../hooks/useTicketWatchers';
import type { TicketFieldPatch } from '../ticketWriteQueue';

/** Ownership, classification and links; each field saves on its own. */
export function TicketProperties({
  watchers,
  savingFields,
  ticket,
  canManage,
  currentUserId,
  isSaving,
  handleDirectAssign,
  handleFieldPatch,
  teams,
  canContribute,
  priorities,
  categories,
  canEditRequestText,
  currentStatusMeta,
  canEditCoreFields,
  refreshLinks,
}: {
  watchers: TicketWatchers;
  savingFields: ReadonlySet<string>;
  ticket: TicketDetailRead;
  canManage: boolean;
  currentUserId: number | null;
  isSaving: (field: string) => boolean;
  handleDirectAssign: (targetAssigneeId: number | null) => Promise<void>;
  handleFieldPatch: TicketFieldPatch;
  teams: CatalogOptionListRead | undefined;
  canContribute: boolean;
  priorities: CatalogOptionListRead | undefined;
  categories: CatalogOptionListRead | undefined;
  canEditRequestText: boolean;
  currentStatusMeta: TicketStatusMeta;
  canEditCoreFields: boolean;
  refreshLinks: () => Promise<unknown>;
}) {
  const {
    addingWatcher,
    removingWatcher,
    handleToggleWatch,
    handleRemoveWatcher,
    watcherIds,
    handleAddWatcher,
  } = watchers;
  return (
    <div className={styles.panelCard}>
      <header className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>Ticket properties</h2>
        {savingFields.size > 0 && (
          <Spin size="small" />
        )}
      </header>

      {ticket.version === undefined && (
        <div style={{ padding: '12px 16px 0' }}>
          <InlineAlert
            variant="warning"
            compact
            title="Updates temporarily unavailable"
            description="Refresh the ticket to retrieve its latest version."
          />
        </div>
      )}

      {/* Section 1: Workflow & Ownership */}
      <div className={styles.sidebarSection}>
        <h3 className={styles.sidebarSectionTitle}>
          Workflow & ownership
        </h3>

        {/* Assignee Field */}
        <div className={styles.fieldRow}>
          <div className={styles.fieldLabelRow}>
            <span className={styles.fieldLabel}>Assignee</span>
            {canManage && (
              <Space size={8}>
                {currentUserId &&
                  ticket.assignee?.id !== currentUserId && (
                    <button
                      type="button"
                      className={styles.quickActionBtn}
                      disabled={isSaving('assignee')}
                      onClick={() =>
                        void handleDirectAssign(currentUserId)
                      }
                    >
                      Assign to me
                    </button>
                  )}
                {ticket.assignee && (
                  <button
                    type="button"
                    className={styles.quickActionBtn}
                    disabled={isSaving('assignee')}
                    onClick={() => void handleDirectAssign(null)}
                  >
                    Unassign
                  </button>
                )}
              </Space>
            )}
          </div>
          {canManage ? (
            <ServiceDeskPeopleSelect<number | null>
              aria-label="Assign ticket"
              value={ticket.assignee?.id ?? null}
              assigneesOnly
              suggestIds={currentUserId ? [currentUserId] : []}
              includePeople={ticket.assignee ? [{
                value: ticket.assignee.id,
                label: userLabel(ticket.assignee) || ticket.assignee.username,
              }] : []}
              placeholder="Unassigned"
              disabled={isSaving('assignee') || ticket.version === undefined}
              onChange={(value) => void handleDirectAssign(value)}
              style={{ width: '100%' }}
            />
          ) : (
            <div>
              <TicketUserChip
                user={ticket.assignee}
                emptyLabel="Unassigned"
              />
            </div>
          )}
        </div>

        {/* Team Field */}
        <div className={styles.fieldRow}>
          <div className={styles.fieldLabelRow}>
            <span className={styles.fieldLabelGroup}>
              <span className={styles.fieldLabel}>Team</span>
              <Tooltip title="Resolver group (queue) responsible for this ticket. Team members receive routing alerts and the team lead receives SLA breach escalations.">
                <InfoCircleOutlined className={styles.fieldInfoIcon} />
              </Tooltip>
            </span>
          </div>
          {canManage ? (
            <Select<number>
              aria-label="Service desk team"
              placeholder="No team assigned"
              allowClear
              showSearch
              optionFilterProp="label"
              notFoundContent="No service desk teams configured"
              value={ticket.team?.id ?? undefined}
              loading={isSaving('team')}
              disabled={ticket.version === undefined || isSaving('team')}
              onChange={(val) =>
                void handleFieldPatch(
                  'team',
                  { team_id: val ?? null },
                  val ? 'Team updated' : 'Team cleared',
                )
              }
              style={{ width: '100%' }}
              options={(teams?.data ?? []).map((t) => ({
                value: t.id,
                label: t.name,
              }))}
            />
          ) : (
            <Typography.Text style={{ fontSize: 'var(--lm-text-sm)' }}>
              {ticket.team?.name || 'Unassigned'}
            </Typography.Text>
          )}
        </div>

        {/* Watchers Field */}
        <div className={styles.fieldRow}>
          <div className={styles.fieldLabelRow}>
            <span className={styles.fieldLabelGroup}>
              <span className={styles.fieldLabel}>Watchers</span>
              <span className={styles.watcherCountBadge}>
                {ticket.watchers?.length ?? 0}
              </span>
              <Tooltip title="People subscribed to receive notifications whenever this ticket is updated or commented on.">
                <InfoCircleOutlined className={styles.fieldInfoIcon} />
              </Tooltip>
            </span>
            {canContribute && <button
              type="button"
              className={styles.quickActionBtn}
              disabled={addingWatcher || removingWatcher}
              onClick={() => void handleToggleWatch()}
            >
              {ticket.is_watching ? 'Stop watching' : 'Watch'}
            </button>}
          </div>

          {ticket.watchers && ticket.watchers.length > 0 ? (
            <div className={styles.watchersList}>
              {ticket.watchers.map((watcher) => {
                const canRemoveThis =
                  canManage ||
                  (currentUserId !== null &&
                    watcher.user.id === currentUserId);
                const watcherName =
                  userLabel(watcher.user) || watcher.user.username;
                return (
                  <TicketUserChip
                    key={watcher.user.id}
                    user={watcher.user}
                    removing={removingWatcher}
                    onRemove={
                      canRemoveThis
                        ? () =>
                            void handleRemoveWatcher(
                              watcher.user.id,
                              watcherName,
                            )
                        : undefined
                    }
                  />
                );
              })}
            </div>
          ) : (
            <Typography.Text type="secondary" style={{ fontSize: 'var(--lm-text-xs)' }}>
              No watchers subscribed yet.
            </Typography.Text>
          )}

          {canManage && (
            <ServiceDeskPeopleSelect<number | null>
              aria-label="Add watcher"
              placeholder="Add watcher"
              value={null}
              disabled={addingWatcher}
              excludeIds={watcherIds}
              onChange={(userId) => {
                if (userId) void handleAddWatcher(userId);
              }}
              style={{ width: '100%', marginTop: 4 }}
            />
          )}
        </div>
      </div>

      {/* Section 2: Classification & Triage */}
      <div className={styles.sidebarSection}>
        <h3 className={styles.sidebarSectionTitle}>
          Classification & triage
        </h3>

        {/* Priority Field */}
        <div className={styles.fieldRow}>
          <span className={styles.fieldLabel}>Priority</span>
          {canManage && (priorities?.data?.length ?? 0) > 0 ? (
            <Select<number>
              aria-label="Ticket priority"
              value={ticket.priority?.id}
              loading={isSaving('priority')}
              disabled={ticket.version === undefined || isSaving('priority')}
              onChange={(nextPriorityId) =>
                void handleFieldPatch(
                  'priority',
                  { priority_id: nextPriorityId },
                  'Priority updated',
                )
              }
              style={{ width: '100%' }}
              options={(priorities?.data ?? []).map((p) => ({
                value: p.id,
                label: (
                  <TicketPriorityBadge
                    priority={p.name}
                    showTooltip={false}
                  />
                ),
              }))}
            />
          ) : (
            <div>
              <TicketPriorityBadge
                priority={ticket.priority?.name ?? 'Medium'}
              />
            </div>
          )}
        </div>

        {/* Category Field */}
        <div className={styles.fieldRow}>
          <span className={styles.fieldLabel}>Category</span>
          {canManage && (categories?.data?.length ?? 0) > 0 ? (
            <Select<number>
              aria-label="Ticket category"
              showSearch
              optionFilterProp="label"
              value={ticket.category?.id}
              loading={isSaving('category')}
              disabled={ticket.version === undefined || isSaving('category')}
              onChange={(nextCategoryId) =>
                void handleFieldPatch(
                  'category',
                  { category_id: nextCategoryId },
                  'Category updated',
                )
              }
              style={{ width: '100%' }}
              options={(categories?.data ?? []).map((c) => ({
                value: c.id,
                label: c.name,
              }))}
            />
          ) : (
            <div>
              <span className={styles.categoryChip}>
                {ticket.category?.name ?? '–'}
              </span>
            </div>
          )}
        </div>

        {/* Request Type Field */}
        <div className={styles.fieldRow}>
          <span className={styles.fieldLabel}>Request type</span>
          {canEditRequestText && !currentStatusMeta.isTerminal ? (
            <Select<TicketTypeEnum>
              aria-label="Request type"
              value={
                (ticket.ticket_type?.value as TicketTypeEnum) ??
                'incident'
              }
              loading={isSaving('ticket_type')}
              disabled={ticket.version === undefined || isSaving('ticket_type')}
              onChange={(nextType) =>
                void handleFieldPatch(
                  'ticket_type',
                  { ticket_type: nextType },
                  'Request type updated',
                )
              }
              style={{ width: '100%' }}
              options={TICKET_TYPE_OPTIONS.map((opt) => ({
                value: opt.value,
                label: opt.label,
              }))}
            />
          ) : (
            <div>
              <TicketTypeBadge ticketType={ticket.ticket_type} />
            </div>
          )}
        </div>

        {/* Impact & Urgency 2-Column Grid */}
        <div className={styles.fieldGrid2}>
          <div className={styles.fieldRow}>
            <span className={styles.fieldLabel}>Impact</span>
            {canEditCoreFields && !currentStatusMeta.isTerminal ? (
              <Select<UrgencyEnum>
                aria-label="Impact"
                placeholder="Not set"
                allowClear
                value={(ticket.impact?.value as UrgencyEnum | undefined) ?? undefined}
                loading={isSaving('impact')}
                disabled={ticket.version === undefined || isSaving('impact')}
                onChange={(val) =>
                  void handleFieldPatch(
                    'impact',
                    { impact: val ?? '' },
                    (before, after) => impactSavedMessage('Impact', before.priority, after.priority),
                  )
                }
                style={{ width: '100%' }}
                options={[...IMPACT_URGENCY_OPTIONS]}
              />
            ) : (
              <Typography.Text style={{ fontSize: 'var(--lm-text-sm)' }}>
                {ticket.impact?.label || '–'}
              </Typography.Text>
            )}
          </div>

          <div className={styles.fieldRow}>
            <span className={styles.fieldLabel}>Urgency</span>
            {canEditCoreFields && !currentStatusMeta.isTerminal ? (
              <Select<UrgencyEnum>
                aria-label="Urgency"
                placeholder="Not set"
                allowClear
                value={(ticket.urgency?.value as UrgencyEnum | undefined) ?? undefined}
                loading={isSaving('urgency')}
                disabled={ticket.version === undefined || isSaving('urgency')}
                onChange={(val) =>
                  void handleFieldPatch(
                    'urgency',
                    { urgency: val ?? '' },
                    (before, after) => impactSavedMessage('Urgency', before.priority, after.priority),
                  )
                }
                style={{ width: '100%' }}
                options={[...IMPACT_URGENCY_OPTIONS]}
              />
            ) : (
              <Typography.Text style={{ fontSize: 'var(--lm-text-sm)' }}>
                {ticket.urgency?.label || '–'}
              </Typography.Text>
            )}
          </div>
        </div>

        {/* Target Due Date Field */}
        <div className={styles.fieldRow}>
          <span className={styles.fieldLabel}>Target due date</span>
          {canEditCoreFields && !currentStatusMeta.isTerminal ? (
            <DatePicker
              aria-label="Target due date"
              style={{ width: '100%' }}
              value={ticket.due_date ? dayjs(ticket.due_date) : null}
              disabled={ticket.version === undefined || isSaving('due_date')}
              onChange={(dateVal) =>
                void handleFieldPatch(
                  'due_date',
                  {
                    due_date: dateVal
                      ? dateVal.format('YYYY-MM-DD')
                      : null,
                  },
                  dateVal ? 'Due date updated' : 'Due date cleared',
                )
              }
            />
          ) : (
            <Typography.Text style={{ fontSize: 'var(--lm-text-sm)' }}>
              {ticket.due_date || 'None'}
            </Typography.Text>
          )}
        </div>
      </div>

      {/* Section 3: Traceability links */}
      <div className={styles.sidebarSection}>
        <h3 className={styles.sidebarSectionTitle}>Links</h3>
        <TicketLinksSection
          ticketKey={ticket.key}
          links={ticket.ticket_links ?? []}
          canManage={canManage}
          onChanged={refreshLinks}
        />
        <TicketResourceLinksSection
          ticketKey={ticket.key}
          links={ticket.resource_links ?? []}
          canManage={canManage}
          onChanged={refreshLinks}
        />
      </div>

      {/* Section 4: Metadata & External Reference */}
      <TicketRecordDetails
        ticket={ticket}
        canEditCoreFields={canEditCoreFields}
        isSavingExternalRef={isSaving('external_reference')}
        onPatchField={handleFieldPatch}
      />
    </div>
  );
}
