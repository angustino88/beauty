import { useMemo, useState } from 'react';
import { Button, Grid, Segmented } from '@/components/ui/controls';
import { ContentLoader } from '@/shared/components/ContentLoader';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { PlusOutlined } from '@/shared/icons';
import { InlineAlert } from '@/shared/notifications';
import type { BenchConnectionUnitRead, EquipmentConnectionRead } from '@/shared/api/generated/api';
import { countLabel } from '@/shared/utils/countLabel';
import { useBenchConnectionsQuery } from './api';
import { ConnectionDiagram } from './ConnectionDiagram';
import { ConnectionFormDialog, type ConnectionDraft } from './ConnectionFormDialog';
import { ConnectionRow } from './ConnectionRow';
import { SetupCheckPanel } from './SetupCheckPanel';
import { placeLabel, unitCode, unitLabel } from './connectionText';
import styles from './Connections.module.css';

type View = 'diagram' | 'list';
type Editing = { draft?: ConnectionDraft; connection?: EquipmentConnectionRead };

/** What is connected to what on one bench: as a diagram, as a list, and against the bench's set-up. */
export function BenchConnectionsTab({ benchId, benchName }: { benchId: number; benchName: string }) {
  const { currentData, isError, error, refetch } = useBenchConnectionsQuery({ benchId }, { refetchOnMountOrArgChange: true });
  const isPhone = Grid.useBreakpoint().xs;
  const [chosenView, setView] = useState<View | null>(null);
  const view = chosenView ?? (isPhone ? 'list' : 'diagram');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);

  const data = currentData?.data;
  const units = useMemo(() => data?.equipment ?? [], [data]);
  const connections = useMemo(() => data?.connections ?? [], [data]);
  const byId = useMemo(() => new Map(units.map((unit) => [unit.id, unit])), [units]);
  const codeOf = (unit: { id: number; name: string }) => unitCode(byId.get(unit.id) ?? { name: unit.name });

  if (isError && !data) return <LoadError what="the connections of this bench" error={error} onRetry={() => void refetch()} />;
  if (!data) return <ContentLoader label="Loading connections" />;

  const selected = selectedId === null ? undefined : byId.get(selectedId);
  const connectedIds = new Set(connections.flatMap(({ source, target }) => [source.id, target.id]));
  const unconnected = units.filter(({ id }) => !connectedIds.has(id));
  const isHere = (unit: BenchConnectionUnitRead) => unit.placement?.bench?.id === benchId;
  const whereabouts = (unit: BenchConnectionUnitRead) => [
    isHere(unit) ? 'On this bench' : `Stands at ${placeLabel(unit.placement)}`,
    unit.other_benches.length > 0 && `also used by ${unit.other_benches.map(({ name }) => name).join(', ')}`,
  ].filter(Boolean).join(', ');
  const fromElsewhere = units.filter((unit) => !isHere(unit) || unit.other_benches.length > 0);
  const listed = view === 'diagram' && selected
    ? connections.filter(({ source, target }) => source.id === selected.id || target.id === selected.id)
    : connections;
  const addButton = (
    <Button type="primary" icon={<PlusOutlined />} disabled={units.length === 0} onClick={() => setEditing({ draft: selected && { source_id: selected.id } })}>
      Add connection
    </Button>
  );
  const list = (
    <ul className={styles.list} aria-label={view === 'diagram' && selected ? `Connections of ${unitCode(selected)}` : 'Connections'}>
      {listed.map((connection) => (
        <ConnectionRow key={connection.id} connection={connection} codeOf={codeOf} onEdit={(row) => setEditing({ connection: row })} />
      ))}
    </ul>
  );

  return (
    <div className={styles.stack}>
      {isError && <StaleDataAlert what="the connections" onRetry={() => void refetch()} />}
      <section className={styles.panel} aria-label="What is connected on this bench" data-tour="bench-connections">
        <div className={styles.header}>
          <div>
            <h4>What is connected on this bench</h4>
            <p className={styles.hint}>{countLabel(connections.length, 'connection')} between {countLabel(connectedIds.size, 'unit')}</p>
          </div>
          <div className={styles.controls}>
            {connections.length > 0 && (
              <Segmented<View>
                aria-label="View"
                value={view}
                onChange={setView}
                options={[
                  { value: 'diagram', label: 'Diagram' },
                  { value: 'list', label: 'List' },
                ]}
              />
            )}
            {addButton}
          </div>
        </div>
        {data.is_truncated && (
          <InlineAlert variant="warning" title="Not everything is shown" description="This bench has more units or connections than one view can hold." style={{ marginTop: 12 }} />
        )}
        <div style={{ marginTop: 16 }}>
          {connections.length === 0 ? (
            <TableEmpty
              title="No connections yet"
              description={units.length === 0
                ? 'Assign equipment to this bench first, then record what is connected to what.'
                : 'Record what is connected to what, for example a power supply to an ECU.'}
            />
          ) : view === 'diagram' ? (
            <>
              <ConnectionDiagram units={units} connections={connections} benchId={benchId} selectedId={selected?.id ?? null} onSelect={setSelectedId} />
              {!selected && <p className={styles.hint} style={{ marginTop: 12 }}>Lines run from the supply or host to the unit it feeds or drives. Select a unit to see and change its connections.</p>}
            </>
          ) : list}
        </div>
      </section>

      {view === 'diagram' && selected && (
        <section className={styles.panel} aria-label={`Selected unit ${unitCode(selected)}`}>
          <div className={styles.header}>
            <div>
              <h4>{unitLabel(selected)}</h4>
              <p className={styles.hint}>{whereabouts(selected)}</p>
            </div>
            <Button size="small" onClick={() => setSelectedId(null)}>Show all units</Button>
          </div>
          <div style={{ marginTop: 12 }}>{list}</div>
        </section>
      )}

      {(unconnected.length > 0 || fromElsewhere.length > 0) && (
        <section className={styles.panel} aria-label="Good to know">
          <ul className={styles.list}>
            {fromElsewhere.map((unit) => (
              <li key={unit.id} className={styles.row}>
                <span className={styles.rowText}>
                  <span className={styles.route}><strong>{unitCode(unit)}</strong>{whereabouts(unit)}</span>
                </span>
              </li>
            ))}
            {unconnected.length > 0 && (
              <li className={styles.row}>
                <span className={styles.rowText}>
                  <span className={styles.route}>{countLabel(unconnected.length, 'unit')} on this bench without a connection</span>
                  <span className={styles.meta}>{unconnected.map(unitCode).join(', ')}</span>
                </span>
              </li>
            )}
          </ul>
        </section>
      )}

      <SetupCheckPanel benchId={benchId} onConnect={(draft) => setEditing({ draft })} />

      {editing && (
        <ConnectionFormDialog units={units} place={benchName} draft={editing.draft} connection={editing.connection} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
