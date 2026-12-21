import React, { useState } from 'react';
import { Button, Empty, List, Space, Tooltip, Typography } from '@/components/ui/controls';
import { FilePdfOutlined, InboxOutlined, StopOutlined, UploadOutlined } from '@/shared/icons';
import dayjs from 'dayjs';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import type { IRequisitionItem, IGoodsReceipt } from '../types';
import {
  useDownloadRequisitionDocumentMutation,
  useGetGoodsReceiptsQuery,
  useVoidGoodsReceiptMutation,
} from '../receivingApi';
import { shortHash } from '../receivingMapper';
import { goodsReceiptLink } from '../links';
import { DocKey } from '@/shared/components/DocKey';
import { countLabel } from '@/shared/utils/countLabel';
import { UploadRequisitionDocumentModal } from './UploadRequisitionDocumentModal';
import { ReasonModal } from './ReasonModal';
import { ReceiveGoodsModal } from './ReceiveGoodsModal';
import { StatusBadge } from '@/shared/components/StatusBadge';

export const GoodsReceiptsPanel: React.FC<{
  requisitionId: number;
  status: string;
  ifMatch: string;
  items: IRequisitionItem[];
  /** Whether the caller may record and void receipts on this requisition (owner, editors, storekeepers). */
  canReceive?: boolean;
}> = ({ requisitionId, status, ifMatch, items, canReceive: mayReceive = true }) => {
  const { data: receipts = [], isFetching } = useGetGoodsReceiptsQuery(requisitionId, { skip: !requisitionId });
  const [voidReceipt, { isLoading: voiding }] = useVoidGoodsReceiptMutation();
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState<IGoodsReceipt | null>(null);
  const [signTarget, setSignTarget] = useState<IGoodsReceipt | null>(null);
  const [download, { isLoading: printing }] = useDownloadRequisitionDocumentMutation();
  // The company may deliver before reporting its PO, so a request sent to the company can be received.
  const canReceive = status === 'ordered' || status === 'submitted';

  const handlePrint = async (receipt: IGoodsReceipt) => {
    try {
      const result = await download({ url: receipt.record_url, filename: `${receipt.receipt_number}.pdf` }).unwrap();
      if (result !== null) throw result;
    } catch (err) {
      notify.error('Unable to generate the receipt record', { description: getApiErrorMessage(err, 'Please try again.') });
    }
  };

  const handleVoid = async (reason: string, documentIds: number[]) => {
    if (!voidTarget) return;
    try {
      await voidReceipt({ requisitionId, receiptId: voidTarget.id, ifMatch, reason, documentIds }).unwrap();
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
            ? 'Send the request to the company before receiving goods.'
            : 'Each delivery is a goods receipt note (GRN) backed by evidence. Mistakes are voided, never deleted.'}
        </Typography.Text>
        {mayReceive && (
          <Tooltip title={canReceive ? undefined : 'Goods are received after the request was sent to the company'}>
            <Button type="primary" icon={<InboxOutlined />} disabled={!canReceive} onClick={() => setReceiveOpen(true)}>Receive goods</Button>
          </Tooltip>
        )}
      </div>
      {receipts.length === 0 && !isFetching ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No goods received yet" />
      ) : (
        <List<IGoodsReceipt>
          loading={isFetching}
          dataSource={receipts}
          renderItem={(receipt) => (
            <List.Item
              actions={[
                <Tooltip key="print" title="Bilingual record (biên bản giao nhận) for the parties to sign">
                  <Button size="small" type="text" icon={<FilePdfOutlined />} loading={printing} onClick={() => void handlePrint(receipt)}>Print record</Button>
                </Tooltip>,
                ...(receipt.is_voided || !mayReceive
                  ? []
                  : [
                      <Button key="sign" size="small" type="text" icon={<UploadOutlined />} onClick={() => setSignTarget(receipt)}>Upload signed copy</Button>,
                      <Button key="void" size="small" danger type="text" icon={<StopOutlined />} onClick={() => setVoidTarget(receipt)}>Void</Button>,
                    ]),
              ]}
            >
              <List.Item.Meta
                title={
                  <Space wrap>
                    <DocKey value={receipt.receipt_number} voided={receipt.is_voided} to={goodsReceiptLink(receipt.receipt_number)} title="Open in Receiving management" />
                    {receipt.is_voided ? <StatusBadge fit tone="neutral" label="Voided" /> : <StatusBadge fit tone="success" label="Active" />}
                    {!receipt.is_voided && (receipt.signed_record_count > 0
                      ? <StatusBadge fit tone="success" label="Signed record on file" />
                      : <StatusBadge fit tone="warning" label="Awaiting signed record" />)}
                    {receipt.lines.some((line) => line.discrepancy !== 'none') && <StatusBadge fit tone="danger" label="Deviation" />}
                    <Typography.Text type="secondary">{dayjs(receipt.received_at).format('DD MMM YYYY, HH:mm')}</Typography.Text>
                  </Space>
                }
                description={
                  <Space direction="vertical" size={2}>
                    <span>
                      Recorded by {receipt.recorded_by?.display_name ?? 'unknown'}
                      {receipt.received_by_name ? ` · received by ${receipt.received_by_name}` : ''}
                      {receipt.delivery_note_number ? ` · DN ${receipt.delivery_note_number}` : ''}
                      {receipt.carrier ? ` · ${receipt.carrier}` : ''} · {countLabel(receipt.document_ids.length, 'document')}
                    </span>
                    {receipt.lines.map((line) => (
                      <span key={line.id}>
                        {line.item_name}: <strong>{line.quantity_accepted}</strong> accepted
                        {line.quantity_rejected ? `, ${line.quantity_rejected} rejected` : ''}
                        {line.serial_numbers.length ? ` · S/N ${line.serial_numbers.join(', ')}` : ''}
                        {line.discrepancy !== 'none' && (
                          <Typography.Text type="warning">
                            {' '}· {line.discrepancy_label}{line.received_description ? `: ${line.received_description}` : ''}
                          </Typography.Text>
                        )}
                        {line.condition_notes ? ` · ${line.condition_notes}` : ''}
                      </span>
                    ))}
                    <Typography.Text type="secondary" style={{ fontSize: 'var(--lm-text-xs)' }}>
                      Record fingerprint <Tooltip title={receipt.record_fingerprint}><code>{shortHash(receipt.record_fingerprint)}</code></Tooltip>
                    </Typography.Text>
                    {receipt.is_voided && (
                      <Typography.Text type="danger">
                        Voided by {receipt.voided_by?.display_name ?? 'unknown'} on {receipt.voided_at ? dayjs(receipt.voided_at).format('DD MMM YYYY, HH:mm') : '—'}: {receipt.void_reason}
                      </Typography.Text>
                    )}
                  </Space>
                }
              />
            </List.Item>
          )}
        />
      )}
      <UploadRequisitionDocumentModal
        open={Boolean(signTarget)}
        requisitionId={requisitionId}
        receiptId={signTarget?.id}
        defaultType="goods_receipt"
        title={`Upload signed record for ${signTarget?.receipt_number ?? ''}`}
        onClose={() => setSignTarget(null)}
      />
      <ReceiveGoodsModal open={receiveOpen} requisitionId={requisitionId} ifMatch={ifMatch} items={items} onClose={() => setReceiveOpen(false)} />
      <ReasonModal
        open={Boolean(voidTarget)}
        title={`Void ${voidTarget?.receipt_number ?? 'goods receipt'}`}
        description="The receipt stays on record but its quantities no longer count; a received order returns to ordered. Not possible while its units are registered as lab resources."
        confirmLabel="Void receipt"
        loading={voiding}
        evidence={{
          requisitionId,
          hint: 'Attach the record behind the void: a signed correction note, or the supplier’s notice (e.g. the delivery was for another site).',
        }}
        onCancel={() => setVoidTarget(null)}
        onConfirm={handleVoid}
      />
    </div>
  );
};
