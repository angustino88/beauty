import React from 'react';
import { useGetRequisitionByIdQuery, useGetRequisitionItemsQuery } from '../api';
import { getRequisitionEtag } from '../mapper';
import { ReceiveGoodsModal } from './ReceiveGoodsModal';

/** The receive dialog opened from a list: loads the requisition's lines and current ETag first. */
export const ReceiveForRequisition: React.FC<{ requisitionId: number; onClose: () => void }> = ({ requisitionId, onClose }) => {
  const { data: requisition } = useGetRequisitionByIdQuery(requisitionId);
  const { data: items } = useGetRequisitionItemsQuery({ requisitionId, pageSize: 100 });
  if (!requisition || !items) return null;
  return (
    <ReceiveGoodsModal
      open
      requisitionId={requisitionId}
      ifMatch={getRequisitionEtag(requisition)}
      items={items.data}
      onClose={onClose}
    />
  );
};
