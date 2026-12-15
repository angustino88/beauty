import { useRef, useState } from 'react';
import { Alert, Button, Input, Select, Space, Typography } from 'antd';
import dayjs from 'dayjs';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { useGetRequisitionCollaboratorsQuery, useGetRequisitionDiscussionQuery, usePostRequisitionCommentMutation } from '../api';
import type { IRequisitionItem } from '../types';

interface Props {
  id: number;
  lines: IRequisitionItem[];
  canEdit: boolean;
  currentUserId?: number | null;
}

export function Discussion({ id, lines, canEdit, currentUserId }: Props) {
  const { currentData: comments, isError, refetch } = useGetRequisitionDiscussionQuery(id, { pollingInterval: 15000 });
  const { currentData: members } = useGetRequisitionCollaboratorsQuery(id);
  const [post, { isLoading }] = usePostRequisitionCommentMutation();
  const [body, setBody] = useState('');
  const [mentions, setMentions] = useState<number[]>([]);
  const [line, setLine] = useState<number>();
  const attempt = useRef<{ key: string; uuid: string } | null>(null);
  const names = new Map<number, string>();
  if (members?.owner) names.set(members.owner.id, members.owner.name);
  for (const { user } of members?.collaborators ?? []) names.set(user.id, user.name);
  const send = async () => {
    if (isLoading || !body.trim()) return;
    const payload = { body: body.trim(), item_id: line ?? null, mentions, requisitionId: id };
    const key = JSON.stringify(payload);
    if (attempt.current?.key !== key) attempt.current = { key, uuid: crypto.randomUUID() };
    try {
      await post({ ...payload, client_id: attempt.current.uuid }).unwrap();
      attempt.current = null;
      setBody('');
      setMentions([]);
    } catch (err) {
      notify.error('Comment not posted', { description: getApiErrorMessage(err, 'Try again.') });
    }
  };
  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {canEdit && <>
        <Select style={{ width: '100%' }} allowClear showSearch optionFilterProp="label" aria-label="Comment on line"
          placeholder="Whole requisition" disabled={isLoading} value={line} onChange={(value: number | undefined) => setLine(value)}
          options={lines.map(item => ({ value: item.id, label: '#' + item.id + ' · ' + item.description }))} />
        <Input.TextArea aria-label="Comment" disabled={isLoading} rows={3} maxLength={2000} showCount
          value={body} onChange={event => setBody(event.target.value)} placeholder="Add a comment visible to everyone who can read this request" />
        <Select style={{ width: '100%' }} mode="multiple" maxCount={10} optionFilterProp="label" aria-label="Mention collaborators"
          disabled={isLoading} value={mentions} onChange={(value: number[]) => setMentions(value)} placeholder="@ Mention the owner or collaborators"
          options={[...names].filter(([key]) => key !== currentUserId).map(([value, label]) => ({ value, label }))} />
        <Button type="primary" loading={isLoading} disabled={!body.trim()} onClick={() => void send()}>Post comment</Button>
      </>}
      {isError ? <Alert type="error" message="Discussion unavailable" action={<Button onClick={() => void refetch()}>Retry</Button>} /> :
        !comments ? 'Loading discussion…' : !comments.length ? 'No comments yet.' : (
          <>
            <Typography.Text type="secondary">Latest {comments.length} comments · newest first</Typography.Text>
            {comments.map(entry => (
              <article key={entry.id}>
                <strong>{entry.author.name}</strong> · {dayjs(entry.created_at).format('DD MMM YYYY, HH:mm')}
                {entry.item_id && <div>#{entry.item_id} · {lines.find(item => item.id === entry.item_id)?.description ?? 'Line unavailable'}</div>}
                <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{entry.body}</p>
                {entry.mentions.map(key => <Typography.Text type="secondary" key={key}>@{names.get(key) ?? 'Former member'} </Typography.Text>)}
              </article>
            ))}
          </>
        )}
    </Space>
  );
}
