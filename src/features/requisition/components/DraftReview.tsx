import { useState } from 'react';
import { Alert, Input, Space, Timeline, Typography } from 'antd';
import dayjs from 'dayjs';
import type { IRequisition, IRequisitionItem } from '../types';
import { money, reviewLines } from '../review';

interface Props {
  order: IRequisition;
  lines: IRequisitionItem[];
  warning: string;
  ready: boolean;
}

export function DraftReview({ order, lines, warning, ready }: Props) {
  const [limit, setLimit] = useState('');
  const approval = order.approval;
  const review = reviewLines(lines);
  const complete = ready && lines.length === order.item_count && !warning;
  const valid = /^\d{1,15}(\.\d{1,2})?$/.test(limit);
  const [whole, part = ''] = limit.split('.');
  const balance = valid ? BigInt(whole) * 100n + BigInt(part.padEnd(2, '0')) - review.cents : 0n;
  const date = (value: string) => dayjs(value).format('DD MMM YYYY, HH:mm');
  const stages = [
    { children: `Created by ${order.owner?.name ?? 'original requester'} · ${date(order.created_at)}` },
    ...(approval?.requested_at ? [{ children: `Requested by ${approval.requested_by?.name ?? 'requester'} · ${date(approval.requested_at)} · ${approval.approvers.map(a => a.name).join(', ')}` }] : []),
    ...(approval?.decided_at ? [{ children: `${approval.status_label} · ${approval.decided_by?.name ?? 'approver'} · ${date(approval.decided_at)} ${approval.reason}` }] : []),
    ...(order.submitted_at ? [{ children: 'Submitted · ' + date(order.submitted_at) }] : []),
  ];
  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Typography.Title level={5}>Approval · {approval?.status_label ?? 'No decision'}</Typography.Title>
      {approval && <span>{approval.is_required ? 'Approval required' : 'Approval optional'} · Version {order.version}</span>}
      <Timeline items={stages} />
      {!complete ? <Alert type="warning" message={warning || 'The complete set of lines is unavailable.'} /> : (
        <>
          <Typography.Title level={5}>Line review · {lines.length} items</Typography.Title>
          {!lines.length && <Alert type="warning" message="Add a line to begin." />}
          {!!review.issues.length && <ul>{review.issues.map(issue => (
            <li key={issue.itemId + issue.field}>{lines.find(line => line.id === issue.itemId)?.description || 'Unnamed item'} · {issue.message}</li>
          ))}</ul>}
          {!!review.unquoted && <Alert type="info" message={review.unquoted + ' lines awaiting quotes. Estimates exclude these prices.'} />}
          <strong>Estimated lines · {order.currency} {money(review.cents)}</strong>
          <Input aria-label="Planning budget" inputMode="decimal" placeholder="Planning budget" prefix={order.currency}
            value={limit} onChange={event => setLimit(event.target.value)} maxLength={18} />
          {limit && <div role="status">{!valid ? 'Use a positive amount with up to two decimals.'
            : (balance < 0n ? 'Over budget by ' : 'Remaining estimate ') + order.currency + ' ' + money(balance < 0n ? -balance : balance)}</div>}
          <Typography.Text type="secondary">For planning only. This amount stays in this view and does not reserve funds.</Typography.Text>
        </>
      )}
    </Space>
  );
}
