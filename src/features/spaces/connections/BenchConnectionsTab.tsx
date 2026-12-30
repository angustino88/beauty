import { useMemo, useState } from 'react';
import { Button, Grid, Modal, Segmented, Tooltip } from '@/components/ui/controls';
import { ContentLoader } from '@/shared/components/ContentLoader';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { CloseOutlined, ExpandOutlined, PlusOutlined } from '@/shared/icons';
import { InlineAlert } from '@/shared/notifications';
import { WorkbookImportButton } from '@/features/data-import';
import type { BenchConnectionRead, EquipmentConnectionRead } from '@/shared/api/generated/api';
import { cn } from '@/shared/lib/utils';
import { countLabel } from '@/shared/utils/countLabel';
import { useBenchConnectionsQuery } from './api';
import { ConnectionDiagram, type Selection } from './ConnectionDiagram';
import { ConnectionFormDialog, type ConnectionDraft } from './ConnectionFormDialog';
import { ConnectionRow } from './ConnectionRow';
import { SetupCheckPanel } from './SetupCheckPanel';
import { DeviceTile } from './connectionIcons';
import { TONE_LABELS, benchBadge, connectionTone, unitCode, unitLabel, whereabouts } from './connectionText';
import { missingLinks } from './setupCheck';
import { useBenchSetupCheck } from './useBenchSetupCheck';
import styles from './Connections.module.css';

type View = 'diagram' | 'list';
type Editing = { draft?: ConnectionDraft; connection?: EquipmentConnectionRead };

/** What is connected to what on one bench: as a diagram, as a list, and against the bench's set-up. */
export function BenchConnectionsTab({ benchId, benchName }: { benchId: number; benchName: string }) {
  const { currentData, isError, error, refetch } = useBenchConnectionsQuery({ benchId }, { refetchOnMountOrArgChange: true });
  const isPhone = Grid.useBreakpoint().xs;
  const [chosenView, setView] = useState<View | null>(null);
  const view = chosenView ?? (isPhone ? 'list' : 'diagram');
  const [selection, setSelection] = useState<Selection | null>(null);
  const [isLarge, setLarge] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);

  const data = currentData?.data;
  const units = useMemo(() => data?.equipment ?? [], [data]);
  const connections = useMemo(() => data?.connections ?? [], [data]);
  const { result: setupCheck } = useBenchSetupCheck(benchId);
  const missing = useMemo(() => (setupCheck ? missingLinks(setupCheck) : []), [setupCheck]);
  const byId = useMemo(() => new Map(units.map((unit) => [unit.id, unit])), [units]);
  const codeOf = (unit: { id: number; name: string }) => unitCode(byId.get(unit.id) ?? { name: unit.name });

  if (isError && !data) return <LoadError what="the connections of this bench" error={error} onRetry={() => void refetch()} />;
  if (!data) return <ContentLoader label="Loading connections" />;

  const unit = selection && 'unitId' in selection ? byId.get(selection.unitId) : undefined;
  const connectionId = selection && 'connectionId' in selection ? selection.connectionId : null;
  const ofSelection = unit
    ? connections.filter(({ source, target }) => source.id === unit.id || target.id === unit.id)
    : connections.filter(({ id }) => id === connectionId);
  // A connection that has ended is no longer there to be selected.
  const shown = unit || ofSelection.length > 0 ? selection : null;
  const connectedIds = new Set(connections.flatMap(({ source, target }) => [source.id, target.id]));
  const unconnected = units.filter(({ id }) => !connectedIds.has(id));
  const tones = new Set(connections.map(({ connection_type: type }) => connectionTone(type.value)));
  const legend = TONE_LABELS.filter(([tone]) => tones.has(tone));
  const isEmpty = connections.length === 0 && missing.length === 0;
  const placeOf = ({ source, target }: BenchConnectionRead) => [source, target]
    .map(({ id }) => byId.get(id))
    .filter((end) => end !== undefined)
    .map((end) => [unitCode(end), benchBadge(end, benchId)])
    .filter(([, badge]) => badge)
    .map(([code, badge]) => `${code} ${badge.charAt(0).toLowerCase()}${badge.slice(1)}`)
    .join(' · ');
  const rows = (listed: BenchConnectionRead[], label: string) => (
    <ul className={styles.list} aria-label={label}>
      {listed.map((connection) => (
        <ConnectionRow key={connection.id} connection={connection} codeOf={codeOf} place={placeOf(connection)} onEdit={(row) => setEditing({ connection: row })} />
      ))}
    </ul>
  );

  const diagram = (inDialog: boolean) => (
    <>
      <ConnectionDiagram
        units={units}
        connections={connections}
        missing={missing}
        benchId={benchId}
        selection={shown}
        onSelect={setSelection}
        onConnect={({ draft }) => setEditing({ draft })}
        tools={!inDialog && (
          <Tooltip title="Open larger">
            <Button size="small" type="text" icon={<ExpandOutlined />} aria-label="Open larger" onClick={() => setLarge(true)} />
          </Tooltip>
        )}
      />
      {shown ? (
        <section className={styles.inspector} aria-label={unit ? `Selected unit ${unitCode(unit)}` : 'Selected connection'}>
          <div className={styles.inspectorHead}>
            {unit && <DeviceTile kind={unit.kind} category={unit.category} />}
            <div>
              <h4>{unit ? unitLabel(unit) : 'Selected connection'}</h4>
              {unit && <p className={styles.hint}>{unit.kind.name} · {whereabouts(unit, benchId)}</p>}
            </div>
            <Button size="small" type="text" icon={<CloseOutlined />} aria-label="Clear selection" onClick={() => setSelection(null)} />
          </div>
          {ofSelection.length > 0
            ? rows(ofSelection, unit ? `Connections of ${unitCode(unit)}` : 'Selected connection')
            : <p className={styles.hint}>This unit is not connected yet.</p>}
        </section>
      ) : (
        <div className={cn(styles.boardPart, styles.legend)}>
          {legend.map(([tone, label]) => <span key={tone} className={cn(styles.legendItem, styles[tone])}><i aria-hidden="true" />{label}</span>)}
          {missing.length > 0 && <span className={cn(styles.legendItem, styles.missing, styles.legendDashed)}><i aria-hidden="true" />Needed by the setup</span>}
          <span className={styles.hint}>Arrows point to the unit that receives. Select a unit or a line for its details.</span>
        </div>
      )}
    </>
  );

  return (
    <div className={styles.stack}>
      {isError && <StaleDataAlert what="the connections" onRetry={() => void refetch()} />}
      <section className={styles.board} aria-label="What is connected on this bench" data-tour="bench-connections">
        <div className={styles.header}>
          <div>
            <h4>What is connected on this bench</h4>
            <p className={styles.hint}>{countLabel(connections.length, 'connection')} between {countLabel(connectedIds.size, 'unit')}</p>
          </div>
          <div className={styles.controls}>
            {!isEmpty && (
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
            <WorkbookImportButton variant="shared" />
            <Button type="primary" icon={<PlusOutlined />} disabled={units.length === 0} onClick={() => setEditing({ draft: unit && { source_id: unit.id } })}>
              Add connection
            </Button>
          </div>
        </div>
        {data.is_truncated && (
          <div className={styles.boardPart}>
            <InlineAlert variant="warning" title="Not everything is shown" description="This bench has more units or connections than one view can hold." />
          </div>
        )}
        {isEmpty || (view === 'list' && connections.length === 0) ? (
          <div className={styles.boardPart}>
            <TableEmpty
              title="No connections yet"
              description={units.length === 0
                ? 'Assign equipment to this bench first, then record what is connected to what.'
                : 'Record what is connected to what, for example a power supply to an ECU.'}
            />
          </div>
        ) : view === 'diagram' ? (
          diagram(false)
        ) : <div className={styles.boardPart}>{rows(connections, 'Connections')}</div>}
        {unconnected.length > 0 && (
          <div className={styles.tray} role="group" aria-label="Units without a connection">
            <span className={styles.hint}>Not connected</span>
            {unconnected.map((row) => (
              <button key={row.id} type="button" className={styles.chip} aria-label={`Connect ${unitCode(row)}`} title={unitLabel(row)} onClick={() => setEditing({ draft: { source_id: row.id } })}>
                <PlusOutlined aria-hidden="true" />{unitCode(row)}
              </button>
            ))}
          </div>
        )}
      </section>

      <SetupCheckPanel benchId={benchId} onConnect={(draft) => setEditing({ draft })} />

      <Modal open={isLarge} onCancel={() => setLarge(false)} title={`Connections of ${benchName}`} footer={null} width="min(1500px, 96vw)">
        <div className={styles.large}>{isLarge && !isEmpty && diagram(true)}</div>
      </Modal>
      {editing && (
        <ConnectionFormDialog units={units} place={benchName} draft={editing.draft} connection={editing.connection} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
