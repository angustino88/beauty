import { useMemo } from 'react';
import type { BenchConnectionRead, BenchConnectionUnitRead } from '@/shared/api/generated/api';
import { EnvironmentOutlined, PlusOutlined } from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import { NODE_HEIGHT, NODE_WIDTH, layoutConnections, type Link } from './connectionGraph';
import { ConnectionTypeIcon, UnitTile } from './connectionIcons';
import { benchBadge, connectionTone, shortTypeLabel, unitCode } from './connectionText';
import type { MissingLink } from './setupCheck';
import styles from './Connections.module.css';

const ARROW = 8;

/** What is selected: one unit, or the line between two units. */
export type Selection = { unitId: number } | { between: readonly [number, number] };

/** A recorded connection, or one the setup needs and the bench does not have. */
interface Wire {
  id: number;
  source: { id: number };
  target: { id: number };
  recorded?: BenchConnectionRead;
  missing?: MissingLink;
}
const recordedOf = (link: Link<Wire>) => link.connections.flatMap(({ recorded }) => recorded ?? []);
const missingOf = (link: Link<Wire>) => link.connections.flatMap(({ missing }) => missing ?? []);

/** Lines between two units share one colour when they are of one family. */
const toneOf = (connections: BenchConnectionRead[]) => {
  if (connections.length === 0) return 'missing';
  const tones = new Set(connections.map((connection) => connectionTone(connection.connection_type.value)));
  return tones.size === 1 ? [...tones][0] : 'other';
};
const typesOf = (connections: BenchConnectionRead[]) =>
  [...new Set(connections.map((connection) => shortTypeLabel(connection.connection_type.label)))].join(', ');
/** A placeholder has no unit id, so it gets one that no unit can have. */
const placeholderId = (missing: MissingLink) => -(missing.sourcePosition + 1);

interface ConnectionDiagramProps {
  units: BenchConnectionUnitRead[];
  connections: BenchConnectionRead[];
  /** Connections the bench's setup still needs; drawn dashed, with a button to add them. */
  missing: MissingLink[];
  benchId: number;
  selection: Selection | null;
  onSelect: (selection: Selection | null) => void;
  onConnect: (missing: MissingLink) => void;
}

/** What feeds or drives what, from left to right. The list beside it holds the same facts as text. */
export function ConnectionDiagram({ units, connections, missing, benchId, selection, onSelect, onConnect }: ConnectionDiagramProps) {
  const placeholders = useMemo(() => new Map(missing.filter(({ sourceId }) => sourceId === undefined).map((row) => [placeholderId(row), row])), [missing]);
  const graph = useMemo(() => {
    const wires: Wire[] = [
      ...connections.map((recorded) => ({ id: recorded.id, source: recorded.source, target: recorded.target, recorded })),
      ...missing.map((row, index) => ({ id: -(index + 1), source: { id: row.sourceId ?? placeholderId(row) }, target: { id: row.targetId }, missing: row })),
    ];
    return layoutConnections([...units.map(({ id }) => id), ...placeholders.keys()], wires);
  }, [units, connections, missing, placeholders]);
  const byId = useMemo(() => new Map(units.map((unit) => [unit.id, unit])), [units]);

  const isActive = ({ from, to }: Link<Wire>) => selection !== null && ('unitId' in selection
    ? from === selection.unitId || to === selection.unitId
    : selection.between.includes(from) && selection.between.includes(to));
  const near = selection === null ? null : new Set([
    ...('unitId' in selection ? [selection.unitId] : selection.between),
    ...graph.links.filter(isActive).flatMap(({ from, to }) => [from, to]),
  ]);
  const nameOf = (id: number) => placeholders.get(id)?.sourceName ?? unitCode(byId.get(id));

  return (
    <div className={styles.scroller} role="group" aria-label="Connection diagram" tabIndex={0}>
      <div className={styles.canvas} style={{ width: graph.width, height: graph.height }}>
        <svg className={styles.lines} width={graph.width} height={graph.height} aria-hidden="true">
          {graph.links.map((link) => {
            const [fromX, fromY] = link.path.split(' ').slice(1, 3).map(Number);
            const [toX, toY] = link.path.split(' ').slice(-2).map(Number);
            const recorded = recordedOf(link);
            return (
              <g key={link.key} className={cn(styles[toneOf(recorded)], isActive(link) ? styles.active : selection !== null && styles.faded)}>
                <path className={styles.halo} d={link.path} />
                <path className={styles.line} d={link.path} />
                {recorded.length > 0 && link.arrowAtFrom !== link.arrowAtTo && (
                  <path className={cn(styles.flow, link.arrowAtFrom && styles.flowBack)} d={link.path} />
                )}
                {link.arrowAtTo
                  ? <path className={styles.arrow} d={`M ${toX} ${toY} l ${-ARROW} ${-ARROW / 2} v ${ARROW} z`} />
                  : <circle className={styles.port} cx={toX} cy={toY} r={4} />}
                {link.arrowAtFrom
                  ? <path className={styles.arrow} d={`M ${fromX} ${fromY} l ${ARROW} ${-ARROW / 2} v ${ARROW} z`} />
                  : <circle className={styles.port} cx={fromX} cy={fromY} r={4} />}
              </g>
            );
          })}
        </svg>
        {graph.links.map((link) => {
          const recorded = recordedOf(link);
          const types = typesOf(recorded);
          const active = isActive(link);
          return (
            <div
              key={link.key}
              className={cn(styles.lineLabels, selection !== null && !active && styles.faded)}
              style={{ left: link.label.x, top: link.label.y }}
            >
              {recorded.length > 0 && (
                <button
                  type="button"
                  className={cn(styles.lineLabel, styles[toneOf(recorded)])}
                  aria-label={`${types}: ${nameOf(recorded[0].source.id)} to ${nameOf(recorded[0].target.id)}`}
                  aria-pressed={selection !== null && 'between' in selection && active}
                  title={types}
                  onClick={() => onSelect(selection !== null && 'between' in selection && active ? null : { between: [link.from, link.to] })}
                >
                  <ConnectionTypeIcon type={recorded[0].connection_type.value} />
                  <span>{types}</span>
                </button>
              )}
              {missingOf(link).map((row) => (
                <button
                  key={row.key}
                  type="button"
                  className={cn(styles.lineLabel, styles.missing)}
                  aria-label={`Add missing connection ${shortTypeLabel(row.type.label)}: ${row.sourceName} to ${nameOf(row.targetId)}`}
                  title={`${row.type.label} is missing. Add it.`}
                  onClick={() => onConnect(row)}
                >
                  <PlusOutlined aria-hidden="true" />
                  <span>{shortTypeLabel(row.type.label)}</span>
                </button>
              ))}
            </div>
          );
        })}
        {graph.nodes.map(({ id, x, y }) => {
          const place = { left: x, top: y, width: NODE_WIDTH, height: NODE_HEIGHT };
          const faded = near !== null && !near.has(id) && styles.faded;
          const placeholder = placeholders.get(id);
          if (placeholder) {
            const hint = placeholder.hasCandidates ? 'Choose a unit' : 'Missing';
            return (
              <button
                key={id}
                type="button"
                className={cn(styles.node, styles.nodeMissing, faded)}
                style={place}
                title={`${placeholder.sourceName}: needed by the setup`}
                onClick={() => onConnect(placeholder)}
              >
                <span className={styles.tile} aria-hidden="true"><PlusOutlined aria-hidden="true" /></span>
                <span className={styles.nodeText}>
                  <span className={styles.nodeCode}>{placeholder.sourceName}</span>
                  <span className={styles.nodeKind}>{hint}</span>
                </span>
              </button>
            );
          }
          const unit = byId.get(id);
          const badge = unit && benchBadge(unit, benchId);
          const selected = selection !== null && 'unitId' in selection && selection.unitId === id;
          return (
            <button
              key={id}
              type="button"
              className={cn(styles.node, faded)}
              style={place}
              aria-pressed={selected}
              title={[unit?.name, badge].filter(Boolean).join(' · ')}
              onClick={() => onSelect(selected ? null : { unitId: id })}
            >
              <UnitTile category={unit?.category} />
              <span className={styles.nodeText}>
                <span className={styles.nodeCode}>{unitCode(unit)}</span>
                <span className={styles.nodeKind}>{unit?.kind.name}</span>
              </span>
              {badge && <span className={styles.nodeBadge}><EnvironmentOutlined aria-hidden="true" /><span>{badge}</span></span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
