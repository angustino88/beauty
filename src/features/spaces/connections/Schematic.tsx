import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Button, Tooltip } from '@/components/ui/controls';
import { MinusOutlined, PlusOutlined } from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import { HEADER_HEIGHT, NODE_WIDTH, PIN_HEIGHT, layoutConnections, type PlacedPin } from './connectionGraph';
import { connectionTone, shortTypeLabel } from './connectionText';
import styles from './Connections.module.css';

const ARROW = 8;
const ZOOM_STEP = 0.15;
const ZOOM_MIN = 0.4;
const ZOOM_MAX = 1.6;
/** Smaller than this nobody can read it, so it scrolls instead. */
const FIT_MIN = 0.7;
/** A picture shows the whole at a glance; its text is written elsewhere too. */
const PICTURE_FIT_MIN = 0.5;

export interface SchematicUnit {
  id: number;
  code: string;
  detail?: string;
  tile: ReactNode;
  /** On the edge of the unit, only when there is something to know. */
  badge?: string;
  title?: string;
  /** Needed, but not there. */
  isMissing?: boolean;
}
export interface SchematicWire {
  id: number;
  source: { id: number };
  target: { id: number };
  type: { value: string; label: string };
  sourcePort?: string;
  targetPort?: string;
  /** Dashed: needed but not connected, or not required. */
  look?: 'missing' | 'optional';
}
export type SchematicSelection = { unitId: number } | { wireId: number };

interface SchematicProps {
  label: string;
  units: SchematicUnit[];
  wires: SchematicWire[];
  /** Also draws the units without a connection. */
  includeLoose?: boolean;
  selection?: SchematicSelection | null;
  /** Without these it is a picture. */
  onUnit?: (id: number) => void;
  onWire?: (id: number) => void;
  /** More buttons next to the zoom. */
  tools?: ReactNode;
}

const toneOf = ({ look, type }: SchematicWire) => styles[look === 'missing' ? 'missing' : connectionTone(type.value)];

/** A wiring diagram: device blocks, a named pin per connection and lines between the pins. */
export function Schematic({ label, units, wires, includeLoose = false, selection = null, onUnit, onWire, tools }: SchematicProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  const [zoom, setZoom] = useState<number | null>(null);
  const graph = useMemo(() => layoutConnections(units.map(({ id }) => id), wires, includeLoose), [units, wires, includeLoose]);
  const byId = useMemo(() => new Map(units.map((unit) => [unit.id, unit])), [units]);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return undefined;
    const measure = () => setRoom(element.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const fit = room > 0 ? Math.max(onUnit ? FIT_MIN : PICTURE_FIT_MIN, Math.min(1, room / graph.width)) : 1;
  const scale = zoom ?? fit;
  const zoomBy = (step: number) => setZoom(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, scale + step)));

  const isActive = (wire: SchematicWire) => selection !== null && ('wireId' in selection
    ? wire.id === selection.wireId
    : wire.source.id === selection.unitId || wire.target.id === selection.unitId);
  const near = selection === null ? null : new Set([
    ...('unitId' in selection ? [selection.unitId] : []),
    ...wires.filter(isActive).flatMap(({ source, target }) => [source.id, target.id]),
  ]);
  const codeOf = (id: number) => byId.get(id)?.code ?? '';

  const pin = ({ connection: wire, side, isSource }: PlacedPin<SchematicWire>) => {
    const type = shortTypeLabel(wire.type.label);
    const port = isSource ? wire.sourcePort : wire.targetPort;
    const [own, other] = isSource ? [wire.source.id, wire.target.id] : [wire.target.id, wire.source.id];
    const name = wire.look === 'missing'
      ? `Add missing connection ${type}: ${codeOf(wire.source.id)} to ${codeOf(wire.target.id)}`
      : `${type}: ${codeOf(own)} ${isSource ? 'to' : 'from'} ${codeOf(other)}`;
    const props = {
      className: cn(styles.pin, side === 'right' && styles.pinRight, toneOf(wire), selection !== null && !isActive(wire) && styles.faded),
      title: [wire.type.label, port].filter(Boolean).join(' · '),
      children: <><span className={styles.pinType}>{type}</span>{port && <span className={styles.pinPort}>{port}</span>}</>,
    };
    return onWire
      ? <button key={wire.id} type="button" {...props} aria-label={isSource || wire.look !== 'missing' ? name : `${name}, at ${codeOf(own)}`} aria-pressed={wire.look === 'missing' ? undefined : selection !== null && 'wireId' in selection && isActive(wire)} onClick={() => onWire(wire.id)} />
      : <span key={wire.id} {...props} />;
  };

  const picture = (
    <div className={styles.sheet} style={{ width: graph.width * scale, height: graph.height * scale }}>
      <div className={styles.canvas} style={{ width: graph.width, height: graph.height, transform: `scale(${scale})` }}>
        <svg className={styles.lines} width={graph.width} height={graph.height} aria-hidden="true">
          {graph.wires.map(({ connection: wire, path, start, end, direction }) => (
            <g
              key={wire.id}
              className={cn(toneOf(wire), wire.look && styles.dashed, onWire && styles.clickable, isActive(wire) ? styles.active : selection !== null && styles.faded)}
              onClick={onWire && (() => onWire(wire.id))}
            >
              <path className={styles.halo} d={path} />
              <path className={styles.line} d={path} />
              {!wire.look && <path className={styles.flow} d={path} />}
              <circle className={styles.port} cx={start.x} cy={start.y} r={3.5} />
              <path className={styles.arrow} d={`M ${end.x} ${end.y} l ${-ARROW * direction} ${-ARROW / 2} v ${ARROW} z`} />
            </g>
          ))}
        </svg>
        {graph.nodes.map(({ id, x, y, height, pins }) => {
          const unit = byId.get(id);
          if (!unit) return null;
          const isSelected = selection !== null && 'unitId' in selection && selection.unitId === id;
          const head = {
            className: styles.nodeHead,
            style: { height: HEADER_HEIGHT } as CSSProperties,
            title: unit.title,
            children: (
              <>
                {unit.tile}
                <span className={styles.nodeText}>
                  <span className={styles.nodeCode}>{unit.code}</span>
                  {unit.detail && <span className={styles.nodeKind}>{unit.detail}</span>}
                </span>
              </>
            ),
          };
          return (
            <div
              key={id}
              className={cn(styles.node, unit.isMissing && styles.nodeMissing, isSelected && styles.nodeSelected, near !== null && !near.has(id) && styles.faded)}
              style={{ left: x, top: y, width: NODE_WIDTH, height }}
            >
              {onUnit
                ? <button type="button" {...head} aria-pressed={unit.isMissing ? undefined : isSelected} onClick={() => onUnit(id)} />
                : <div {...head} />}
              {pins.length > 0 && <span className={styles.nodeRule} style={{ top: HEADER_HEIGHT - 1 }} />}
              {[...new Set(pins.map(({ y }) => y))].map((y) => (
                <div key={y} className={styles.pinRow} style={{ top: y - PIN_HEIGHT / 2, height: PIN_HEIGHT }}>{pins.filter((item) => item.y === y).map(pin)}</div>
              ))}
              {unit.badge && <span className={styles.nodeBadge}>{unit.badge}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );

  if (!onUnit) {
    const said = wires.map((wire) => `${codeOf(wire.source.id)} to ${codeOf(wire.target.id)} (${shortTypeLabel(wire.type.label)})`).join(', ');
    return (
      <div className={styles.scroller} ref={scroller}>
        <div role="img" aria-label={`${label}: ${said || units.map(({ code }) => code).join(', ')}`}>{picture}</div>
      </div>
    );
  }
  return (
    <div className={styles.frame}>
      <div className={styles.scroller} ref={scroller} role="group" aria-label={label} tabIndex={0}>{picture}</div>
      <div className={styles.tools} role="group" aria-label="Zoom">
        <Tooltip title="Zoom out"><Button size="small" type="text" icon={<MinusOutlined />} aria-label="Zoom out" disabled={scale <= ZOOM_MIN} onClick={() => zoomBy(-ZOOM_STEP)} /></Tooltip>
        <Tooltip title="Fit to width"><Button size="small" type="text" aria-label="Fit to width" onClick={() => setZoom(null)}>{Math.round(scale * 100)}%</Button></Tooltip>
        <Tooltip title="Zoom in"><Button size="small" type="text" icon={<PlusOutlined />} aria-label="Zoom in" disabled={scale >= ZOOM_MAX} onClick={() => zoomBy(ZOOM_STEP)} /></Tooltip>
        {tools}
      </div>
    </div>
  );
}
