import { useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button, Checkbox, Pagination } from '@/components/ui/controls';
import { ContentLoader } from '@/shared/components/ContentLoader';
import { LoadError } from '@/shared/components/LoadError';
import { PlusOutlined } from '@/shared/icons';
import type { EquipmentConnectionRead } from '@/shared/api/generated/api';
import { useBenchConnectionsQuery, useUnitConnectionsQuery } from './api';
import { ConnectionFormDialog, type ConnectionUnit } from './ConnectionFormDialog';
import { ConnectionRow } from './ConnectionRow';
import { placeLabel, unitCode } from './connectionText';
import styles from './Connections.module.css';

const PAGE_SIZE = 10;

interface UnitConnectionsProps {
  unit: ConnectionUnit;
  /** The bench the unit stands on; its other units are offered first. */
  benchId?: number;
}

/** One unit's connections in both directions, with the ended ones on request. */
export function UnitConnections({ unit, benchId }: UnitConnectionsProps) {
  const [includeEnded, setIncludeEnded] = useState(false);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<{ connection?: EquipmentConnectionRead } | null>(null);
  const { currentData, isError, error, refetch } = useUnitConnectionsQuery(
    { equipmentId: unit.id, includeEnded: includeEnded || undefined, page, pageSize: PAGE_SIZE },
    { refetchOnMountOrArgChange: true },
  );
  const bench = useBenchConnectionsQuery(editing && benchId !== undefined ? { benchId } : skipToken);
  const rows = currentData?.data ?? [];
  const total = currentData?.meta.pagination.count ?? 0;
  const onBench = bench.currentData?.data.equipment ?? [];
  const units = onBench.some(({ id }) => id === unit.id) ? onBench : [unit, ...onBench];

  return (
    <section className={styles.panel} aria-label="Connections" style={{ marginBlock: 16 }}>
      <div className={styles.header}>
        <div>
          <h4>Connections</h4>
          <p className={styles.hint}>Moving this unit to another place ends its connections. They stay in the history.</p>
        </div>
        <div className={styles.controls}>
          <Checkbox checked={includeEnded} onChange={(event) => { setIncludeEnded(event.target.checked); setPage(1); }}>Show ended</Checkbox>
          <Button size="small" icon={<PlusOutlined />} onClick={() => setEditing({})}>Add connection</Button>
        </div>
      </div>
      <div style={{ marginTop: 12 }}>
        {isError ? (
          <LoadError what="the connections" error={error} onRetry={() => void refetch()} />
        ) : !currentData ? (
          <ContentLoader rows={2} label="Loading connections" />
        ) : rows.length === 0 ? (
          <p className={styles.hint}>{includeEnded ? 'This unit was never connected to another unit.' : 'This unit is not connected to another unit.'}</p>
        ) : (
          <ul className={styles.list} aria-label={`Connections of ${unitCode(unit)}`}>
            {rows.map((row) => {
              const other = row.connected_equipment;
              return (
                <ConnectionRow
                  key={row.id}
                  connection={row}
                  codeOf={({ id }) => unitCode(id === other.id ? other : unit)}
                  place={row.disconnected_at === null ? `${unitCode(other)} stands at ${placeLabel(other.placement)}` : undefined}
                  onEdit={(connection) => setEditing({ connection })}
                />
              );
            })}
          </ul>
        )}
        {total > PAGE_SIZE && <Pagination size="small" current={page} pageSize={PAGE_SIZE} total={total} showSizeChanger={false} onChange={setPage} />}
      </div>
      {editing && (
        <ConnectionFormDialog
          units={units}
          place={unitCode(unit)}
          draft={{ source_id: unit.id }}
          connection={editing.connection}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}
