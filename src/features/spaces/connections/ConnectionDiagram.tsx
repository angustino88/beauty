import { useMemo } from 'react';
import type { BenchConnectionRead, BenchConnectionUnitRead } from '@/shared/api/generated/api';
import { cn } from '@/shared/lib/utils';
import { NODE_HEIGHT, NODE_WIDTH, layoutConnections, type Link } from './connectionGraph';
import { connectionTone, placeLabel, unitCode } from './connectionText';
import styles from './Connections.module.css';

const ARROW = 8;

/** Lines between two units share one colour when they are of one family. */
const toneOf = ({ connections }: Link<BenchConnectionRead>) => {
  const tones = new Set(connections.map((connection) => connectionTone(connection.connection_type.value)));
  return tones.size === 1 ? [...tones][0] : 'other';
};
const typesOf = ({ connections }: Link<BenchConnectionRead>) =>
  [...new Set(connections.map((connection) => connection.connection_type.label.replace(/ \(.*\)$/, '')))].join(', ');

interface ConnectionDiagramProps {
  units: BenchConnectionUnitRead[];
  connections: BenchConnectionRead[];
  benchId: number;
  selectedId: number | null;
  onSelect: (unitId: number | null) => void;
}

/** What feeds or drives what, from left to right. The list beside it holds the same facts as text. */
export function ConnectionDiagram({ units, connections, benchId, selectedId, onSelect }: ConnectionDiagramProps) {
  const graph = useMemo(() => layoutConnections(units.map(({ id }) => id), connections), [units, connections]);
  const byId = useMemo(() => new Map(units.map((unit) => [unit.id, unit])), [units]);
  const near = useMemo(() => {
    if (selectedId === null) return null;
    return new Set([selectedId, ...graph.links.flatMap(({ from, to }) => (from === selectedId ? [to] : to === selectedId ? [from] : []))]);
  }, [graph, selectedId]);
  const isFaded = (link: Link<BenchConnectionRead>) => selectedId !== null && link.from !== selectedId && link.to !== selectedId;

  return (
    <div className={styles.scroller} role="group" aria-label="Connection diagram" tabIndex={0}>
      <div className={styles.canvas} style={{ width: graph.width, height: graph.height }}>
        <svg className={styles.lines} width={graph.width} height={graph.height} aria-hidden="true">
          {graph.links.map((link) => {
            const from = link.path.split(' ').slice(1, 3).map(Number);
            const to = link.path.split(' ').slice(-2).map(Number);
            return (
              <g key={link.key} className={cn(styles[toneOf(link)], isFaded(link) && styles.faded)}>
                <path className={styles.line} d={link.path} />
                {link.arrowAtTo && <path className={styles.arrow} d={`M ${to[0]} ${to[1]} l ${-ARROW} ${-ARROW / 2} v ${ARROW} z`} />}
                {link.arrowAtFrom && <path className={styles.arrow} d={`M ${from[0]} ${from[1]} l ${ARROW} ${-ARROW / 2} v ${ARROW} z`} />}
              </g>
            );
          })}
        </svg>
        {graph.links.map((link) => (
          <span
            key={link.key}
            aria-hidden="true"
            className={cn(styles.lineLabel, styles[toneOf(link)], isFaded(link) && styles.faded)}
            style={{ left: link.label.x, top: link.label.y }}
            title={typesOf(link)}
          >
            {typesOf(link)}
          </span>
        ))}
        {graph.nodes.map(({ id, x, y }) => {
          const unit = byId.get(id);
          const isAway = unit?.placement?.bench?.id !== benchId;
          const code = unitCode(unit);
          return (
            <button
              key={id}
              type="button"
              className={cn(styles.node, isAway && styles.nodeAway, near !== null && !near.has(id) && styles.faded)}
              style={{ left: x, top: y, width: NODE_WIDTH, height: NODE_HEIGHT }}
              aria-pressed={selectedId === id}
              title={[unit?.name, isAway ? placeLabel(unit?.placement) : null].filter(Boolean).join(' · ')}
              onClick={() => onSelect(selectedId === id ? null : id)}
            >
              <span className={styles.nodeKind}>{unit?.kind.name}</span>
              <span className={styles.nodeCode}>{code}</span>
              <span className={styles.nodeName}>{isAway ? `At ${placeLabel(unit?.placement)}` : unit?.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
