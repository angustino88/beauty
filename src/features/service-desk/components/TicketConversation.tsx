import {
  Button,
  Empty,
  Input,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Tabs,
  Typography,
  Upload,
} from '@/components/ui/controls';
import {
  ClockCircleOutlined,
  CommentOutlined,
  DeleteOutlined,
  EditOutlined,
  HistoryOutlined,
  LockOutlined,
  PaperClipOutlined,
  SendOutlined,
} from '@/shared/icons';
import { formatDateTime } from '@/shared/utils/formatDate';
import type {
  TicketDetailRead,
  VisibilityEnum,
  CannedResponseListSerializersCannedResponseListItemPaginatedResponseRead,
  PaginationMeta,
  TicketActivityRead,
  TicketAttachmentRead,
  TicketCommentRead,
} from '@/shared/api/generated/api';
import { InlineAlert } from '@/shared/notifications';
import { SERVICE_DESK_ATTACHMENT_ACCEPT } from '../attachments';
import { TicketAttachments } from './TicketAttachments';
import { TicketActivityTab } from './TicketActivityTab';
import { TicketWorkLogs } from './TicketWorkLogs';
import { TicketUserChip } from './TicketBadges';
import styles from './ServiceDeskTickets.module.css';
import type { TicketConversationState } from '../hooks/useTicketConversation';
import type { DirectoryUser } from '../ticketUserDirectory';

/** Replies, attachments, activity and work logs. */
export function TicketConversation({
  conversation,
  activeTab,
  setActiveTab,
  commentsList,
  canManage,
  cannedResponses,
  commentsError,
  refetchComments,
  currentUserId,
  attachmentsList,
  canContribute,
  refetchDetail,
  ticket,
  refetchActivity,
  activityPagination,
  activityList,
  activityError,
  activityLoading,
  activityPage,
  setActivityPage,
  userDirectoryByUsername,
  ticketKey,
}: {
  conversation: TicketConversationState;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  commentsList: TicketCommentRead[];
  canManage: boolean;
  cannedResponses: CannedResponseListSerializersCannedResponseListItemPaginatedResponseRead | undefined;
  commentsError: boolean;
  refetchComments: () => Promise<unknown>;
  currentUserId: number | null;
  attachmentsList: TicketAttachmentRead[];
  canContribute: boolean;
  refetchDetail: () => Promise<unknown>;
  ticket: TicketDetailRead;
  refetchActivity: () => Promise<unknown>;
  activityPagination: PaginationMeta | undefined;
  activityList: TicketActivityRead[];
  activityError: boolean;
  activityLoading: boolean;
  activityPage: number;
  setActivityPage: (page: number) => void;
  userDirectoryByUsername: Map<string, DirectoryUser>;
  ticketKey: string;
}) {
  const {
    replyVisibility,
    setReplyVisibility,
    setComment,
    comment,
    submitComment,
    replyFiles,
    setReplyFiles,
    posting,
    uploadingReplyFiles,
    editingCommentId,
    setEditingCommentId,
    setEditingCommentBody,
    handleDeleteComment,
    editingCommentBody,
    updatingComment,
    handleSaveCommentEdit,
  } = conversation;
  return (
    <section
      className={styles.panelCard}
      aria-label="Ticket collaboration and history"
    >
      <div style={{ padding: '4px 18px 18px' }}>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: 'conversation',
              label: (
                <Space size={6}>
                  <CommentOutlined />
                  <span>Conversation ({commentsList.length})</span>
                </Space>
              ),
              children: (
                <div>
                  {/* Reply & Internal Note Composer */}
                  <div
                    className={`${styles.composerBox} ${
                      canManage && replyVisibility === 'internal'
                        ? styles.composerInternal
                        : ''
                    }`}
                  >
                    <div className={styles.composerToolbar}>
                      {canManage ? (
                        <Segmented<VisibilityEnum>
                          size="small"
                          aria-label="Reply visibility"
                          value={replyVisibility}
                          onChange={setReplyVisibility}
                          options={[
                            {
                              value: 'public',
                              label: 'Public reply (visible to requester)',
                            },
                            {
                              value: 'internal',
                              label: 'Internal note (staff only)',
                            },
                          ]}
                        />
                      ) : (
                        <Typography.Text
                          strong
                          style={{ fontSize: 'var(--lm-text-sm)' }}
                        >
                          Reply to the service desk
                        </Typography.Text>
                      )}

                      {canManage &&
                        (cannedResponses?.data?.length ?? 0) > 0 && (
                          <Select
                            size="small"
                            aria-label="Insert canned response"
                            placeholder="Insert canned response…"
                            style={{ width: 210 }}
                            value={null}
                            onChange={(bodyText: string) => {
                              setComment((prev) =>
                                prev
                                  ? `${prev}\n\n${bodyText}`
                                  : bodyText,
                              );
                            }}
                            options={(cannedResponses?.data ?? []).map(
                              (item) => ({
                                value: item.rendered_body ?? item.body,
                                label: item.title,
                              }),
                            )}
                          />
                        )}
                    </div>

                    <Input.TextArea
                      rows={4}
                      value={comment}
                      onChange={(event) => setComment(event.target.value)}
                      onKeyDown={(event) => {
                        if (
                          (event.metaKey || event.ctrlKey) &&
                          event.key === 'Enter' &&
                          comment.trim()
                        ) {
                          event.preventDefault();
                          void submitComment();
                        }
                      }}
                      placeholder={
                        canManage && replyVisibility === 'internal'
                          ? 'Write a private internal note visible only to service desk agents and administrators…'
                          : 'Write a reply visible to the requester… (Ctrl+Enter to send)'
                      }
                    />

                    <div className={styles.composerFooter}>
                      <Upload
                        multiple
                        accept={SERVICE_DESK_ATTACHMENT_ACCEPT}
                        fileList={replyFiles}
                        beforeUpload={() => false}
                        onChange={({ fileList }) =>
                          setReplyFiles(fileList)
                        }
                      >
                        <Button
                          size="small"
                          icon={<PaperClipOutlined />}
                        >
                          Attach files
                        </Button>
                      </Upload>

                      <Button
                        type="primary"
                        icon={
                          canManage && replyVisibility === 'internal' ? (
                            <LockOutlined />
                          ) : (
                            <SendOutlined />
                          )
                        }
                        disabled={!comment.trim()}
                        loading={posting || uploadingReplyFiles}
                        onClick={() => void submitComment()}
                      >
                        {canManage && replyVisibility === 'internal'
                          ? 'Add internal note'
                          : 'Post reply'}
                      </Button>
                    </div>
                  </div>

                  {commentsError && (
                    <InlineAlert
                      variant="error"
                      title="Unable to load conversation"
                      onRetry={() => void refetchComments()}
                    />
                  )}

                  {!commentsError &&
                    (commentsList.length ? (
                      <div className={styles.commentList}>
                        {commentsList.map((entry) => {
                          const isInternal =
                            entry.visibility?.value === 'internal';
                          const canModifyComment =
                            canManage ||
                            (currentUserId !== null &&
                              entry.author?.id === currentUserId);
                          const isEditingThis =
                            editingCommentId === entry.id;

                          return (
                            <article
                              key={entry.id}
                              className={`${styles.commentItem} ${
                                isInternal
                                  ? styles.commentItemInternal
                                  : ''
                              }`}
                            >
                              <div className={styles.commentHeader}>
                                <div
                                  className={styles.commentAuthorGroup}
                                >
                                  <TicketUserChip user={entry.author} />
                                  {isInternal && (
                                    <span
                                      className={styles.internalBadge}
                                    >
                                      <LockOutlined />
                                      <span>Internal note</span>
                                    </span>
                                  )}
                                  <Typography.Text
                                    type="secondary"
                                    style={{ fontSize: 'var(--lm-text-xs)' }}
                                  >
                                    {formatDateTime(entry.created_at)}
                                    {entry.edited_at ? ' (edited)' : ''}
                                  </Typography.Text>
                                </div>

                                {canModifyComment && !isEditingThis && (
                                  <Space size={2}>
                                    <Button
                                      type="text"
                                      size="small"
                                      icon={<EditOutlined />}
                                      aria-label="Edit comment"
                                      onClick={() => {
                                        setEditingCommentId(entry.id);
                                        setEditingCommentBody(entry.body);
                                      }}
                                    />
                                    <Popconfirm
                                      title="Delete this comment?"
                                      okText="Delete"
                                      okButtonProps={{ danger: true }}
                                      onConfirm={() =>
                                        void handleDeleteComment(entry.id)
                                      }
                                    >
                                      <Button
                                        type="text"
                                        size="small"
                                        danger
                                        icon={<DeleteOutlined />}
                                        aria-label="Delete comment"
                                      />
                                    </Popconfirm>
                                  </Space>
                                )}
                              </div>

                              {isEditingThis ? (
                                <Space
                                  direction="vertical"
                                  size={8}
                                  style={{ width: '100%' }}
                                >
                                  <Input.TextArea
                                    rows={3}
                                    value={editingCommentBody}
                                    onChange={(e) =>
                                      setEditingCommentBody(
                                        e.target.value,
                                      )
                                    }
                                  />
                                  <Space>
                                    <Button
                                      type="primary"
                                      size="small"
                                      loading={updatingComment}
                                      disabled={
                                        !editingCommentBody.trim()
                                      }
                                      onClick={() =>
                                        void handleSaveCommentEdit(
                                          entry.id,
                                        )
                                      }
                                    >
                                      Save
                                    </Button>
                                    <Button
                                      size="small"
                                      onClick={() =>
                                        setEditingCommentId(null)
                                      }
                                    >
                                      Cancel
                                    </Button>
                                  </Space>
                                </Space>
                              ) : (
                                <p className={styles.commentBody}>
                                  {entry.body}
                                </p>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    ) : (
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description="No replies yet. Start the conversation above."
                      />
                    ))}
                </div>
              ),
            },
            {
              key: 'attachments',
              label: (
                <Space size={6}>
                  <PaperClipOutlined />
                  <span>Attachments ({attachmentsList.length})</span>
                </Space>
              ),
              children: (
                <TicketAttachments
                  ticketKey={ticketKey}
                  attachments={attachmentsList}
                  currentUserId={currentUserId}
                  canManage={canManage}
                  canUpload={canContribute}
                  onChanged={refetchDetail}
                />
              ),
            },
            {
              key: 'work-logs',
              label: <Space size={6}><ClockCircleOutlined /><span>Work logs</span></Space>,
              children: <TicketWorkLogs key={ticket.key} ticketKey={ticket.key} canLog={canContribute} onUpdated={refetchActivity} />,
            },
            {
              key: 'activity',
              label: (
                <Space size={6}>
                  <HistoryOutlined />
                  <span>Activity ({activityPagination?.count ?? activityList.length})</span>
                </Space>
              ),
              children: (
                <TicketActivityTab
                  activities={activityList}
                  isError={activityError}
                  isLoading={activityLoading}
                  page={activityPage}
                  pagination={activityPagination}
                  onPageChange={setActivityPage}
                  onRetry={() => void refetchActivity()}
                  userDirectoryByUsername={userDirectoryByUsername}
                />
              ),
            },
          ]}
        />
      </div>
    </section>
  );
}
