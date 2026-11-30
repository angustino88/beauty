import React, { useState } from 'react';
import { Button, Empty, List, Space, Tag, Tooltip, Typography } from 'antd';
import { InboxOutlined, StopOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import type { IPurchaseItem, IPurchaseReceipt } from '../types';
import { useGetPurchaseReceiptsQuery, useVoidGoodsReceiptMutation } from '../receivingApi';
import { ReasonModal } from './ReasonModal';
import { ReceiveGoodsModal } from './ReceiveGoodsModal';

export const PurchaseReceiptsPanel: React.FC<{
  purchaseId: number;
  status: string;
  ifMatch: string;
  items: IPurchaseItem[];
}> = ({ purchaseId, status, ifMatch, items }) => {
  const { data: receipts = [], isFetching } = useGetPurchaseReceiptsQuery(purchaseId, { skip: !purchaseId });
  const [voidReceipt, { isLoading: voiding }] = useVoidGoodsReceiptMutation();
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState<IPurchaseReceipt | null>(null);
  const canReceive = status === 'ordered';

  const handleVoid = async (reason: string) => {
    if (!voidTarget) return;
    try {
      await voidReceipt({ purchaseId, receiptId: voidTarget.id, ifMatch, reason }).unwrap();
      notify.success(`${voidTarget.receipt_number} voided`);
      setVoidTarget(null);
    } catch (err) {
      notify.error('Unable to void goods receipt', { description: getApiErrorMessage(err, 'Reload the order and try again.') });
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 12 }}>
        <Typography.Text type="secondary">
          {status === 'draft'
            ? 'Place the order before receiving goods.'
            : 'Each delivery is a goods receipt note (GRN) backed by evidence. Mistakes are voided, never deleted.'}
        </Typography.Text>
        <Tooltip title={canReceive ? undefined : 'Only ordered purchases can receive goods'}>
          <Button type="primary" icon={<InboxOutlined />} disabled={!canReceive} onClick={() => setReceiveOpen(true)}>Receive goods</Button>
        </Tooltip>
      </div>
      {receipts.length === 0 && !isFetching ? (
        <Empty description="No goods received yet" />
      ) : (
        <List<IPurchaseReceipt>
          loading={isFetching}
          dataSource={receipts}
          renderItem={(receipt) => (
            <List.Item
              actions={
                receipt.is_voided
                  ? []
                  : [<Button key="void" size="small" danger type="text" icon={<StopOutlined />} onClick={() => setVoidTarget(receipt)}>Void</Button>]
              }
            >
              <List.Item.Meta
                title={
                  <Space wrap>
                    <Typography.Text strong delete={receipt.is_voided}>{receipt.receipt_number}</Typography.Text>
                    {receipt.is_voided ? <Tag>Voided</Tag> : <Tag color="green">Active</Tag>}
                    <Typography.Text type="secondary">{dayjs(receipt.received_at).format('DD MMM YYYY HH:mm')}</Typography.Text>
                  </Space>
                }
                description={
                  <Space direction="vertical" size={2}>
                    <span>
                      Recorded by {receipt.recorded_by?.name ?? 'unknown'}
                      {receipt.received_by_name ? ` · received by ${receipt.received_by_name}` : ''}
                      {receipt.delivery_note_number ? ` · DN ${receipt.delivery_note_number}` : ''}
                      {receipt.carrier ? ` · ${receipt.carrier}` : ''} · {receipt.document_ids.length} document(s)
                    </span>
                    {receipt.lines.map((line) => (
                      <span key={line.id}>
                        {line.item_name}: <strong>{line.quantity_accepted}</strong> accepted
                        {line.quantity_rejected ? `, ${line.quantity_rejected} rejected` : ''}
                        {line.serial_numbers.length ? ` · S/N ${line.serial_numbers.join(', ')}` : ''}
                        {line.condition_notes ? ` · ${line.condition_notes}` : ''}
                      </span>
                    ))}
                    {receipt.is_voided && (
                      <Typography.Text type="danger">
                        Voided by {receipt.voided_by?.name ?? 'unknown'} on {receipt.voided_at ? dayjs(receipt.voided_at).format('DD MMM YYYY HH:mm') : '—'}: {receipt.void_reason}
                      </Typography.Text>
                    )}
                  </Space>
                }
              />
            </List.Item>
          )}
        />
      )}
      <ReceiveGoodsModal open={receiveOpen} purchaseId={purchaseId} ifMatch={ifMatch} items={items} onClose={() => setReceiveOpen(false)} />
      <ReasonModal
        open={Boolean(voidTarget)}
        title={`Void ${voidTarget?.receipt_number ?? 'goods receipt'}`}
        description="The receipt stays on record but its quantities no longer count; a received order returns to ordered. Not possible while its units are registered as lab resources."
        confirmLabel="Void receipt"
        loading={voiding}
        onCancel={() => setVoidTarget(null)}
        onConfirm={handleVoid}
      />
    </div>
  );
};
