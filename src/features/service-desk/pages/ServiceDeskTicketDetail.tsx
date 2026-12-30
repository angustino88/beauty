import { useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { Button, Space, Typography } from '@/components/ui/controls';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CopyOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  ReloadOutlined,
} from '@/shared/icons';
import { useAppDispatch } from '@/app/store';
import { useAuthState } from '@/features/auth/hooks/useAuthState';
import { useCan } from '@/features/auth/hooks/useCan';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';
import { formatDateTime } from '@/shared/utils/formatDate';
import {
  generatedApi,
  useServiceDeskCannedResponsesRetrieveQuery,
  useServiceDeskCategoriesOptionsRetrieveQuery,
  useServiceDeskPrioritiesOptionsRetrieveQuery,
  useServiceDeskTeamsOptionsRetrieveQuery,
  useServiceDeskTicketsActionsAssignCreateByKeyMutation,
  useServiceDeskTicketsPartialUpdateByKeyMutation,
  useServiceDeskTicketsRetrieveByKeyQuery,
  useUsersRetrieveQuery,
  type PatchedTicketUpdateRequest,
  type TicketDetailRead,
} from '@/shared/api/generated/api';
import { InlineAlert, notify } from '@/shared/notifications';
import { userLabel } from '@/shared/utils/userRef';
import { useGetServiceDeskTicketActivityQuery, useGetServiceDeskTicketCommentsQuery } from '../api';
import { apiErrorMessage, toServiceDeskAttachments } from '../attachments';
import { TicketOutages } from '../components/TicketOutages';
import { TicketPresence } from '../components/TicketPresence';
import { TicketApprovalCard, TicketRequestCard } from '../components/TicketRequestCards';
import { useTicketConversation } from '../hooks/useTicketConversation';
import { useTicketWatchers } from '../hooks/useTicketWatchers';
import { buildUserDirectory } from '../ticketUserDirectory';
import { TicketCsatCard } from '../components/TicketCsatCard';
import styles from '../components/ServiceDeskTickets.module.css';
import {
  createTicketWriteQueue,
  isTicketVersionConflict,
  type RunTicketWrite,
} from '../ticketWriteQueue';
import { getTicketStatusMeta } from '../ticketPresentation';
import { ContentLoader } from '@/shared/components/ContentLoader';
import { TicketProperties } from '../components/TicketProperties';
import { TicketConversation } from '../components/TicketConversation';
import { TicketDescription } from '../components/TicketDescription';
import { TicketHeader } from '../components/TicketHeader';

export default function ServiceDeskTicketDetail() {
  const { key } = useParams<{ key: string }>();
  if (!key) return <InlineAlert variant="error" title="Missing ticket key" />;
  return <TicketDetail key={key} ticketKey={key} />;
}

function TicketDetail({ ticketKey: key }: { ticketKey: string }) {
  const { state } = useLocation();
  const queueSearch = typeof state?.queueSearch === 'string' ? state.queueSearch : '';
  const dispatch = useAppDispatch();
  const { id: currentUserId } = useAuthState();
  const can = useCan();
  const canManage = can('service_desk.handle') || can('service_desk.administer');
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const activeTab = requestedTab && ['attachments', 'activity', 'work-logs'].includes(requestedTab)
    ? requestedTab
    : 'conversation';
  const setActiveTab = (tab: string) => setSearchParams((params) => {
    if (tab === 'conversation') params.delete('tab');
    else params.set('tab', tab);
    return params;
  }, { replace: true });

  // Conversation composer state
  const [activityPage, setActivityPage] = useState(1);
  // Inline Subject & Description & Labels edit state
  const [isEditingSubject, setIsEditingSubject] = useState(false);
  const [subjectDraft, setSubjectDraft] = useState('');
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState('');
  const [isEditingLabels, setIsEditingLabels] = useState(false);
  const [labelsDraft, setLabelsDraft] = useState<number[]>([]);

  const [enqueueWrite] = useState(() => createTicketWriteQueue<TicketDetailRead>());
  const pendingFields = useRef(new Set<string>());
  const [savingFields, setSavingFields] = useState<ReadonlySet<string>>(() => new Set());
  const isSaving = (field: string) => savingFields.has(field);

  const ticketArg = { key };

  const {
    currentData: detail,
    isLoading,
    isError,
    refetch: refetchDetail,
  } = useServiceDeskTicketsRetrieveByKeyQuery(ticketArg);
  const {
    data: comments,
    refetch: refetchComments,
    isError: commentsError,
  } = useGetServiceDeskTicketCommentsQuery(ticketArg);
  const {
    currentData: activity,
    refetch: refetchActivity,
    isError: activityError,
    isFetching: activityFetching,
  } = useGetServiceDeskTicketActivityQuery({ key, page: activityPage }, { refetchOnMountOrArgChange: true });

  const ticket = detail?.data;
  useDocumentTitle(ticket ? `${ticket.key} · ${ticket.subject}` : key);
  const isRequester = Boolean(
    currentUserId && ticket?.requester?.id === currentUserId,
  );
  const canEditCoreFields = canManage || isRequester;
  // An approver only reads the request and decides it; the API refuses anything they would add.
  const canContribute = canEditCoreFields
    || Boolean(currentUserId && ticket?.created_by?.id === currentUserId)
    || Boolean(ticket?.is_watching);
  // The API refuses requester changes to what an approver decides on (409 request_locked_by_approval).
  const canEditRequestText = canManage || (isRequester && !ticket?.approval);

  const { data: categories } = useServiceDeskCategoriesOptionsRetrieveQuery(
    {
      includeIds: ticket?.category?.id ? [ticket.category.id] : undefined,
    },
    { skip: !canManage },
  );
  const { data: priorities } = useServiceDeskPrioritiesOptionsRetrieveQuery(
    {
      includeIds: ticket?.priority?.id ? [ticket.priority.id] : undefined,
    },
    { skip: !canManage },
  );
  const { data: teams } = useServiceDeskTeamsOptionsRetrieveQuery(
    {
      includeIds: ticket?.team?.id ? [ticket.team.id] : undefined,
    },
    { skip: !canManage },
  );
  const { data: users } = useUsersRetrieveQuery(
    {},
    { skip: !canManage },
  );
  // The list is paged; one page of 100 covers the configured templates. `ticket` fills the placeholders.
  const { data: cannedResponses } = useServiceDeskCannedResponsesRetrieveQuery(
    { pageSize: 100, ticket: key },
    { skip: !canManage },
  );

  const [updateTicket] = useServiceDeskTicketsPartialUpdateByKeyMutation();
  const [assign] = useServiceDeskTicketsActionsAssignCreateByKeyMutation();
  const refreshLinks = () => Promise.all([refetchDetail(), refetchActivity()]);

  const refresh = async () => {
    await Promise.all([refetchDetail(), refetchComments(), refetchActivity()]);
  };

  const runTicketWrite: RunTicketWrite = async (field, write) => {
    if (!ticket || ticket.version === undefined) throw new Error('Refresh the ticket before saving.');
    if (pendingFields.current.has(field)) throw new Error('This field is already being saved.');
    pendingFields.current.add(field);
    setSavingFields(new Set(pendingFields.current));

    try {
      await enqueueWrite(ticket, async (current, version) => {
        try {
          const updated = await write(current, version);
          dispatch(generatedApi.util.updateQueryData('serviceDeskTicketsRetrieveByKey', ticketArg, (draft) => {
            if ((updated.version ?? -1) >= (draft.data.version ?? -1)) draft.data = updated;
          }));
          return updated;
        } catch (error) {
          if (isTicketVersionConflict(error)) await refetchDetail();
          throw error;
        }
      });
    } finally {
      pendingFields.current.delete(field);
      setSavingFields(new Set(pendingFields.current));
      if (!pendingFields.current.size) {
        void refetchDetail();
        void refetchActivity();
      }
    }
  };

  const reportWriteError = (title: string, error: unknown) => {
    if (isTicketVersionConflict(error)) {
      notify.warning('Ticket changed while you were editing', {
        description: 'Review the latest values and apply your change again.',
      });
    } else {
      notify.error(title, { description: apiErrorMessage(error) });
    }
  };

  const handleFieldPatch = async (
    fieldName: string,
    patch: Omit<PatchedTicketUpdateRequest, 'version'>,
    successMessage: string | ((before: TicketDetailRead, after: TicketDetailRead) => string),
  ) => {
    if (pendingFields.current.has(fieldName)) return false;
    let message = typeof successMessage === 'string' ? successMessage : '';
    try {
      await runTicketWrite(fieldName, async (current, version) => {
        const response = await updateTicket({
          key,
          patchedTicketUpdateRequest: { ...patch, version },
        }).unwrap();
        if (typeof successMessage === 'function') message = successMessage(current, response.data);
        return response.data;
      });
      notify.success(message);
      return true;
    } catch (error) {
      reportWriteError(`Unable to update ${fieldName.replaceAll('_', ' ')}`, error);
      return false;
    }
  };

  const handleDirectAssign = async (targetAssigneeId: number | null) => {
    if (pendingFields.current.has('assignee')) return;
    try {
      await runTicketWrite('assignee', async (current, version) => {
        if ((current.assignee?.id ?? null) === targetAssigneeId) return current;
        const response = await assign({
          key,
          ticketAssignRequest: { assignee_id: targetAssigneeId, version },
        }).unwrap();
        return response.data;
      });
      notify.success(
        targetAssigneeId === null
          ? 'Ticket unassigned'
          : targetAssigneeId === currentUserId
            ? 'Assigned to you'
            : 'Ticket assignee updated',
      );
    } catch (error) {
      reportWriteError('Unable to update assignment', error);
    }
  };

  const watchers = useTicketWatchers(key, ticket, currentUserId, refreshLinks);
  const { addingWatcher, removingWatcher, handleToggleWatch } = watchers;

  const conversation = useTicketConversation(key, canManage, {
    comments: refetchComments,
    commentsAndActivity: () => Promise.all([refetchComments(), refetchActivity()]),
    ticket: refresh,
  });
  const { comment } = conversation;

  const userDirectoryByUsername = useMemo(
    () => buildUserDirectory(users?.data ?? [], ticket, comments?.data ?? []),
    [users, ticket, comments],
  );

  if (isLoading) {
    return (
      <ContentLoader rows={10} minHeight={320} label="Loading ticket" />
    );
  }
  if (isError || !ticket) {
    return (
      <InlineAlert
        variant="error"
        title="Unable to load service desk ticket"
        onRetry={() => void refetchDetail()}
      />
    );
  }

  const attachmentsList = toServiceDeskAttachments(ticket.attachments);
  const commentsList = comments?.data ?? [];
  const activityList = activity?.data ?? [];
  const activityPagination = activity?.meta?.pagination;
  const currentState = ticket.status_system_state?.value;
  const currentStatusMeta = getTicketStatusMeta(ticket.status, currentState, ticket.is_status_final);

  return (
    <div className={styles.workspacePage}>
      {/* Top Breadcrumb & Utility Bar */}
      <div className={styles.topBar}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link to={{ pathname: '/service-desk', search: queueSearch }} className={styles.backLink}>
            <ArrowLeftOutlined />
            <span>Service desk</span>
          </Link>
          <span className={styles.breadcrumbSep}>/</span>
          <span className={styles.breadcrumbKey}>{ticket.key}</span>
        </nav>

        <Space size={8} wrap>
          {canContribute && <Button
            size="small"
            icon={
              ticket.is_watching ? <EyeInvisibleOutlined /> : <EyeOutlined />
            }
            loading={addingWatcher || removingWatcher}
            onClick={() => void handleToggleWatch()}
          >
            {ticket.is_watching ? 'Unwatch' : 'Watch'}{' '}
            {ticket.watchers?.length ? `(${ticket.watchers.length})` : ''}
          </Button>}
          <Button
            size="small"
            icon={<CopyOutlined />}
            onClick={() => {
              void navigator.clipboard?.writeText(ticket.key);
              notify.success('Copied ticket key', { description: ticket.key });
            }}
          >
            Copy key
          </Button>
          <Button
            size="small"
            icon={<ReloadOutlined />}
            onClick={() => void refresh()}
          >
            Refresh
          </Button>
        </Space>
      </div>

      {/* Hero Header Card */}
      <TicketHeader
        ticket={ticket}
        currentState={currentState}
        runTicketWrite={runTicketWrite}
        isSaving={isSaving}
        isEditingSubject={isEditingSubject}
        subjectDraft={subjectDraft}
        setSubjectDraft={setSubjectDraft}
        handleFieldPatch={handleFieldPatch}
        setIsEditingSubject={setIsEditingSubject}
        canEditRequestText={canEditRequestText}
      />

      {/* Main 2-Column Workspace */}
      <div className={styles.workspaceGrid}>
        {/* Left Main Column */}
        <div className={styles.mainColumn}>
          {canManage && <TicketPresence ticketKey={ticket.key} isReplying={Boolean(comment.trim())} />}
          <TicketApprovalCard ticket={ticket} onChanged={refreshLinks} />
          <TicketOutages ticket={ticket} onChanged={refreshLinks} />
          <TicketRequestCard ticket={ticket} canManage={canManage} onChanged={refreshLinks} />

          {/* Resolution Banner (shown when ticket has resolution summary or code) */}
          {currentStatusMeta.isTerminal && (ticket.resolution_summary || ticket.resolution_code) && (
            <section
              className={styles.resolutionBanner}
              aria-label="Ticket resolution"
            >
              <div className={styles.resolutionHeader}>
                <span className={styles.resolutionTitle}>
                  <CheckCircleOutlined />
                  <span>
                    {ticket.resolution_code ? ticket.resolution_code.label : 'Ticket outcome'}
                  </span>
                </span>
                {ticket.resolved_at && (
                  <Typography.Text type="secondary" style={{ fontSize: 'var(--lm-text-xs)' }}>
                    Resolved {formatDateTime(ticket.resolved_at)}
                    {ticket.resolved_by
                      ? ` by ${userLabel(ticket.resolved_by)}`
                      : ''}
                  </Typography.Text>
                )}
              </div>
              {ticket.resolution_summary && (
                <p className={styles.resolutionSummary}>
                  {ticket.resolution_summary}
                </p>
              )}
              {ticket.root_cause && (
                <Typography.Text type="secondary" style={{ fontSize: 'var(--lm-text-xs)' }}>
                  <strong>Root cause:</strong> {ticket.root_cause}
                </Typography.Text>
              )}
            </section>
          )}

          {/* Post-Resolution CSAT Satisfaction Rating */}
          {(currentStatusMeta.isTerminal || ticket.csat_score !== null) && (
            <TicketCsatCard
              ticketKey={ticket.key}
              canSubmit={Boolean(ticket.can_submit_csat)}
              score={ticket.csat_score}
              comment={ticket.csat_comment}
              submittedAt={ticket.csat_submitted_at}
              onSubmitted={() => {
                void refetchDetail();
                void refetchActivity();
              }}
            />
          )}

          {/* Description & Labels Card */}
          <TicketDescription
            canEditRequestText={canEditRequestText}
            isEditingDescription={isEditingDescription}
            setDescriptionDraft={setDescriptionDraft}
            ticket={ticket}
            setIsEditingDescription={setIsEditingDescription}
            isSaving={isSaving}
            descriptionDraft={descriptionDraft}
            handleFieldPatch={handleFieldPatch}
            isEditingLabels={isEditingLabels}
            labelsDraft={labelsDraft}
            setLabelsDraft={setLabelsDraft}
            setIsEditingLabels={setIsEditingLabels}
            canManage={canManage}
          />

          {/* Unified Conversation, Attachments & Activity Tabs */}
          <TicketConversation
            conversation={conversation}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            commentsList={commentsList}
            canManage={canManage}
            cannedResponses={cannedResponses}
            commentsError={commentsError}
            refetchComments={refetchComments}
            currentUserId={currentUserId}
            attachmentsList={attachmentsList}
            canContribute={canContribute}
            refetchDetail={refetchDetail}
            ticket={ticket}
            refetchActivity={refetchActivity}
            activityPagination={activityPagination}
            activityList={activityList}
            activityError={activityError}
            activityLoading={activityFetching && !activity}
            activityPage={activityPage}
            setActivityPage={setActivityPage}
            userDirectoryByUsername={userDirectoryByUsername}
            ticketKey={key}
          />
        </div>

        {/* Right Sticky Sidebar: Direct / Instant Properties & Triage */}
        <aside
          className={styles.sidebarColumn}
          aria-label="Ticket properties and triage"
        >
          <TicketProperties
            watchers={watchers}
            savingFields={savingFields}
            ticket={ticket}
            canManage={canManage}
            currentUserId={currentUserId}
            isSaving={isSaving}
            handleDirectAssign={handleDirectAssign}
            handleFieldPatch={handleFieldPatch}
            teams={teams}
            canContribute={canContribute}
            priorities={priorities}
            categories={categories}
            canEditRequestText={canEditRequestText}
            currentStatusMeta={currentStatusMeta}
            canEditCoreFields={canEditCoreFields}
            refreshLinks={refreshLinks}
          />
        </aside>
      </div>

    </div>
  );
}
