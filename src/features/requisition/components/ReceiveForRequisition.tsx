import React from 'react';
import { useGetEveryRequisitionItemQuery, useGetRequisitionByIdQuery } from '../api';
import { getRequisitionEtag } from '../mapper';
import { ReceiveGoodsModal } from './ReceiveGoodsModal';

/**
 * The receive dialog opened from a list, with every line of the requisition and its current ETag. The list loads
 * both first (and says so when it cannot), so this only reads them from the cache.
 */
export const ReceiveForRequisition: React.FC<{ requisitionId: number; onClose: () => void }> = ({ requisitionId, onClose }) => {
  const { data: requisition } = useGetRequisitionByIdQuery(requisitionId);
  const { data: items } = useGetEveryRequisitionItemQuery(requisitionId);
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
