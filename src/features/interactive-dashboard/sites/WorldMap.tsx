import { useMemo, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { Building2, MapPin, Maximize, Minus, Plus } from 'lucide-react';
import { MapCanvas } from './MapCanvas';
import { LEVEL_WORDS, countLabel } from './siteFormat';
import { MAX_SCALE, clusterSites, minScale, scaleBar, toCoordinates, toScreen, type MapView, type SitePin, type Size } from './mapView';
import { project, type Coordinates, type Point } from './projection';
import type { Site, SiteLevel } from './types';

/** Grows with the racks behind the pin, but slowly: 4 racks and 400 must both fit on the map. */
const pinSize = (racks: number) => Math.min(44, 20 + Math.round(5 * Math.log2(1 + racks / 2)));
const NARROW = 600;
const LEGEND: SiteLevel[] = ['ok', 'warning', 'critical', 'unknown'];

const NUDGE: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** The position being chosen. Dragged, or moved with the arrow keys: 1 pixel, with Shift 10. */
function DraftPin({ at, frame, onMove }: { at: Point; frame: RefObject<HTMLDivElement | null>; onMove: (point: Point) => void }) {
  const drag = (event: PointerEvent<HTMLButtonElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId) || !frame.current) return;
    const box = frame.current.getBoundingClientRect();
    onMove({ x: event.clientX - box.left, y: event.clientY - box.top });
  };
  const nudge = (event: KeyboardEvent) => {
    const step = NUDGE[event.key];
    if (!step) return;
    event.preventDefault();
    const length = event.shiftKey ? 10 : 1;
    onMove({ x: at.x + step[0] * length, y: at.y + step[1] * length });
  };
  return (
    <button
      type="button" className="site-draft" aria-label="Chosen position. Drag it, or use the arrow keys."
      style={{ transform: `translate(${at.x}px, ${at.y}px)` }}
      onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
      onPointerMove={drag}
      onKeyDown={nudge}
    >
      <MapPin size={36} aria-hidden="true" />
    </button>
  );
}

interface WorldMapProps {
  frame: RefObject<HTMLDivElement | null>;
  size: Size;
  view: MapView;
  isMoved: boolean;
  sites: Site[];
  points: Point[];
  selectedIds: ReadonlySet<number>;
  onPin: (pin: SitePin) => void;
  onZoom: (factor: number) => void;
  onReset: () => void;
  /** Set while a building is added or edited: the position chosen so far. The pins then let clicks through to the map. */
  draft?: { coordinates: Coordinates | null; onChange: (coordinates: Coordinates) => void } | null;
}

export function WorldMap({ frame, size, view, isMoved, sites, points, selectedIds, onPin, onZoom, onReset, draft }: WorldMapProps) {
  const pins = useMemo(
    () => (size.width ? clusterSites(sites, view.scale) : []).map((pin) => ({ ...pin, ...toScreen(view, pin.point), diameter: pinSize(pin.rackCount) })),
    [sites, size.width, view],
  );
  const covered = useMemo(
    () => [
      { left: 0, right: 60, top: size.height - 134, bottom: size.height }, // the buttons
      size.width > NARROW // the key; a narrow map has room for the scale only
        ? { left: size.width - 286, right: size.width, top: size.height - 104, bottom: size.height }
        : { left: size.width - 146, right: size.width, top: size.height - 48, bottom: size.height },
      ...pins.flatMap(({ x, y, diameter, label }) => {
        const [radius, half] = [diameter / 2 + 4, Math.min(130, label.length * 3.4 + 8)];
        return [
          { left: x - radius, right: x + radius, top: y - radius, bottom: y + radius },
          { left: x - half, right: x + half, top: y + radius - 1, bottom: y + radius + 22 },
        ];
      }),
    ],
    [pins, size],
  );
  const bar = scaleBar(view, size);
  return (
    <div ref={frame} className="site-map" data-placing={!!draft} role="group" aria-label="World map of buildings">
      <MapCanvas view={view} size={size} points={points} pins={covered} />

      {pins.map(({ x, y, diameter, ...pin }) => {
        const isGroup = pin.sites.length > 1;
        const isInFrame = x >= 0 && y >= 0 && x <= size.width && y <= size.height;
        return (
          <button
            key={pin.key}
            type="button"
            className="site-pin"
            disabled={!!draft}
            data-level={pin.level}
            data-group={isGroup}
            // The panel lists every building; Tab must not stop on pins nobody can see.
            tabIndex={isInFrame ? 0 : -1}
            aria-pressed={pin.sites.some((site) => selectedIds.has(site.id))}
            aria-label={`${pin.label}, ${pin.sites[0].level.label.toLowerCase()}, ${countLabel(pin.rackCount, 'rack')}`}
            style={{ width: diameter, height: diameter, margin: -diameter / 2, transform: `translate(${x}px, ${y}px)` }}
            onClick={() => onPin(pin)}
          >
            <span className="site-pin-dot">{isGroup ? pin.sites.length : <Building2 size={Math.round(diameter * 0.45)} aria-hidden="true" />}</span>
            <span className="site-pin-label">{pin.label}</span>
          </button>
        );
      })}

      {draft && (
        <>
          <p className="site-map-hint" role="status">
            {!draft.coordinates ? 'Click the map where the building stands'
              : view.scale < MAX_SCALE / 2 ? 'Drag the pin to move it. Zoom in to place it more exactly.'
                : 'Drag the pin to move it'}
          </p>
          {draft.coordinates && (
            <DraftPin
              at={toScreen(view, project(draft.coordinates))} frame={frame}
              onMove={(point) => draft.onChange(toCoordinates(view, point))}
            />
          )}
        </>
      )}

      <div className="site-map-controls">
        <button type="button" aria-label="Zoom in" title="Zoom in" disabled={view.scale >= MAX_SCALE} onClick={() => onZoom(2)}>
          <Plus size={16} aria-hidden="true" />
        </button>
        <button
          type="button" aria-label="Zoom out" title="Zoom out"
          disabled={view.scale <= minScale(size) * 1.001} onClick={() => onZoom(1 / 2)}
        >
          <Minus size={16} aria-hidden="true" />
        </button>
        <button type="button" aria-label="Show all buildings" title="Show all buildings" disabled={!isMoved} onClick={onReset}>
          <Maximize size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="site-map-key">
        {size.width > NARROW && (
          <ul aria-label="Pin colours">
            {LEGEND.map((level) => <li key={level} className="site-level" data-level={level}>{LEVEL_WORDS[level]}</li>)}
          </ul>
        )}
        <div className="site-map-scale" style={{ width: bar.width }}>{bar.label}</div>
        {size.width > NARROW && <small>Map data: Natural Earth</small>}
      </div>
    </div>
  );
}
