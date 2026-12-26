import { InlineAlert } from '@/shared/notifications';
import { countLabel } from '@/shared/utils/countLabel';
import { useUnitConnectionsQuery } from './api';
import { connectedUnitsText, unitCode } from './connectionText';

/** Shown before a unit moves: what it is connected to, because a move to another place ends that. */
export function MoveEndsConnections({ unitId }: { unitId: number }) {
  const { currentData } = useUnitConnectionsQuery({ equipmentId: unitId, pageSize: 50 }, { refetchOnMountOrArgChange: true });
  const rows = currentData?.data ?? [];
  if (rows.length === 0) return null;
  const units = new Map(rows.map(({ connected_equipment: unit }) => [unit.id, unit]));
  const total = currentData?.meta.pagination.count ?? rows.length;
  return (
    <InlineAlert
      variant="warning"
      title={`Moving this unit to another place ends ${countLabel(total, 'connection')}`}
      description={`Connected to ${connectedUnitsText(unitId, rows, (id) => unitCode(units.get(id)))}. The connections stay in the history.`}
      style={{ marginBottom: 16 }}
    />
  );
}
