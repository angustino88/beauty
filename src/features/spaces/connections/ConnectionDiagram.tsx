import { useMemo, type ReactNode } from 'react';
import type { BenchConnectionRead, BenchConnectionUnitRead } from '@/shared/api/generated/api';
import { PlusOutlined } from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import { DeviceTile } from './connectionIcons';
import { benchBadge, unitCode } from './connectionText';
import { Schematic, type SchematicSelection, type SchematicUnit, type SchematicWire } from './Schematic';
import type { MissingLink } from './setupCheck';
import styles from './Connections.module.css';

/** What is selected: one unit, or one connection. */
export type Selection = { unitId: number } | { connectionId: number };

/** A placeholder has no id of its own, so it gets one that no unit or connection can have. */
const placeholderId = (missing: MissingLink) => -(missing.sourcePosition + 1);
const missingWireId = (index: number) => -(index + 1);

interface ConnectionDiagramProps {
  units: BenchConnectionUnitRead[];
  connections: BenchConnectionRead[];
  /** Connections the bench's setup still needs; drawn dashed, and a click adds them. */
  missing: MissingLink[];
  benchId: number;
  selection: Selection | null;
  onSelect: (selection: Selection | null) => void;
  onConnect: (missing: MissingLink) => void;
  tools?: ReactNode;
}

/** What feeds or drives what on a bench. The list beside it holds the same facts as text. */
export function ConnectionDiagram({ units, connections, missing, benchId, selection, onSelect, onConnect, tools }: ConnectionDiagramProps) {
  const placeholders = useMemo(() => new Map(missing.filter(({ sourceId }) => sourceId === undefined).map((row) => [placeholderId(row), row])), [missing]);
  const blocks = useMemo(() => [
    ...units.map((unit): SchematicUnit => ({
      id: unit.id,
      code: unitCode(unit),
      detail: unit.kind.name,
      tile: <DeviceTile kind={unit.kind} category={unit.category} />,
      badge: benchBadge(unit, benchId) || undefined,
      title: unit.name,
    })),
    ...[...placeholders].map(([id, { sourceName, hasCandidates }]): SchematicUnit => ({
      id,
      code: sourceName,
      detail: hasCandidates ? 'Choose a unit' : 'Missing',
      tile: <span className={cn(styles.tile, styles.missing)} aria-hidden="true"><PlusOutlined aria-hidden="true" /></span>,
      title: 'Needed by the setup',
      isMissing: true,
    })),
  ], [units, placeholders, benchId]);
  const wires = useMemo(() => [
    ...connections.map((row): SchematicWire => ({
      id: row.id, source: row.source, target: row.target, type: row.connection_type, sourcePort: row.source_port, targetPort: row.target_port,
    })),
    ...missing.map((row, index): SchematicWire => ({
      id: missingWireId(index), source: { id: row.sourceId ?? placeholderId(row) }, target: { id: row.targetId }, type: row.type, look: 'missing',
    })),
  ], [connections, missing]);
  const shown: SchematicSelection | null = selection && ('unitId' in selection ? selection : { wireId: selection.connectionId });

  return (
    <Schematic
      label="Connection diagram"
      units={blocks}
      wires={wires}
      selection={shown}
      tools={tools}
      onUnit={(id) => {
        const placeholder = placeholders.get(id);
        if (placeholder) onConnect(placeholder);
        else onSelect(selection && 'unitId' in selection && selection.unitId === id ? null : { unitId: id });
      }}
      onWire={(id) => {
        const row = missing.find((_, index) => missingWireId(index) === id);
        if (row) onConnect(row);
        else onSelect(selection && 'connectionId' in selection && selection.connectionId === id ? null : { connectionId: id });
      }}
    />
  );
}
