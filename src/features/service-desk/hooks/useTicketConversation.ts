import { useState } from 'react';
import type { UploadFile } from '@/components/ui/controls';
import {
  useServiceDeskTicketsCommentsCreateByKeyMutation,
  useServiceDeskTicketsCommentsDestroyByKeyCommentIdMutation,
  useServiceDeskTicketsCommentsPartialUpdateByKeyCommentIdMutation,
  type VisibilityEnum,
} from '@/shared/api/generated/api';
import { notify } from '@/shared/notifications';
import { useUploadServiceDeskAttachmentMutation } from '../api';
import { apiErrorMessage } from '../attachments';

/** The reply being written, the comment being edited, and saving them. */
export function useTicketConversation(key: string, canManage: boolean, refetch: {
  comments: () => PromiseLike<unknown>;
  commentsAndActivity: () => PromiseLike<unknown>;
  ticket: () => PromiseLike<unknown>;
}) {
  const [comment, setComment] = useState('');
  const [replyVisibility, setReplyVisibility] = useState<VisibilityEnum>('public');
  const [replyFiles, setReplyFiles] = useState<UploadFile[]>([]);

  // Inline comment edit state
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editingCommentBody, setEditingCommentBody] = useState('');

  const [postComment, { isLoading: posting }] =
    useServiceDeskTicketsCommentsCreateByKeyMutation();
  const [updateComment, { isLoading: updatingComment }] =
    useServiceDeskTicketsCommentsPartialUpdateByKeyCommentIdMutation();
  const [deleteComment] =
    useServiceDeskTicketsCommentsDestroyByKeyCommentIdMutation();
  const [uploadAttachment, { isLoading: uploadingReplyFiles }] =
    useUploadServiceDeskAttachmentMutation();

  const submitComment = async () => {
    if (!key || !comment.trim()) return;
    const effectiveVisibility: VisibilityEnum = canManage
      ? replyVisibility
      : 'public';
    try {
      const posted = await postComment({
        key,
        commentCreateRequest: {
          body: comment.trim(),
          visibility: effectiveVisibility,
        },
      }).unwrap();
      setComment('');
      const files = replyFiles.flatMap((entry) =>
        entry.originFileObj ? [entry.originFileObj] : [],
      );
      const failed: string[] = [];
      for (const file of files) {
        try {
          await uploadAttachment({
            key,
            file,
            commentId: posted.data.id,
            isRestricted: effectiveVisibility === 'internal',
          }).unwrap();
        } catch (error) {
          failed.push(`${file.name}: ${apiErrorMessage(error)}`);
        }
      }
      setReplyFiles([]);
      await refetch.ticket();
      if (failed.length) {
        notify.warning('Reply posted, but some files were not attached', {
          description: failed.join(' '),
          duration: 8000,
        });
      } else {
        notify.success(
          effectiveVisibility === 'internal'
            ? 'Internal note added'
            : files.length
              ? 'Reply posted with attachments'
              : 'Reply posted',
        );
      }
    } catch (error) {
      notify.error('Unable to post reply', {
        description: apiErrorMessage(error),
      });
    }
  };

  const handleSaveCommentEdit = async (commentId: number) => {
    if (!key || !editingCommentBody.trim()) return;
    try {
      await updateComment({
        key,
        commentId,
        patchedCommentUpdateRequest: { body: editingCommentBody.trim() },
      }).unwrap();
      setEditingCommentId(null);
      setEditingCommentBody('');
      await refetch.comments();
      notify.success('Comment updated');
    } catch (error) {
      notify.error('Unable to update comment', {
        description: apiErrorMessage(error),
      });
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    if (!key) return;
    try {
      await deleteComment({ key, commentId }).unwrap();
      await refetch.commentsAndActivity();
      notify.success('Comment removed');
    } catch (error) {
      notify.error('Unable to delete comment', {
        description: apiErrorMessage(error),
      });
    }
  };

  return {
    comment,
    setComment,
    replyVisibility,
    setReplyVisibility,
    replyFiles,
    setReplyFiles,
    editingCommentId,
    setEditingCommentId,
    editingCommentBody,
    setEditingCommentBody,
    posting,
    updatingComment,
    uploadingReplyFiles,
    submitComment,
    handleSaveCommentEdit,
    handleDeleteComment,
  };
}

export type TicketConversationState = ReturnType<typeof useTicketConversation>;
