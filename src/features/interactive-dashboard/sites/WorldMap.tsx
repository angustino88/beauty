import { useMemo, type RefObject } from 'react';
import { Building2, Maximize, Minus, Plus } from 'lucide-react';
import { MapCanvas } from './MapCanvas';
import { LEVEL_WORDS, countLabel } from './siteFormat';
import { MAX_SCALE, clusterSites, minScale, scaleBar, toScreen, type MapView, type SitePin, type Size } from './mapView';
import type { Point } from './projection';
import type { Site, SiteLevel } from './types';

/** Grows with the racks behind the pin, but slowly: 4 racks and 400 must both fit on the map. */
const pinSize = (racks: number) => Math.min(44, 20 + Math.round(5 * Math.log2(1 + racks / 2)));
const NARROW = 600;
const LEGEND: SiteLevel[] = ['ok', 'warning', 'critical', 'unknown'];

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
}

export function WorldMap({ frame, size, view, isMoved, sites, points, selectedIds, onPin, onZoom, onReset }: WorldMapProps) {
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
    <div ref={frame} className="site-map" role="group" aria-label="World map of buildings">
      <MapCanvas view={view} size={size} points={points} pins={covered} />

      {pins.map(({ x, y, diameter, ...pin }) => {
        const isGroup = pin.sites.length > 1;
        const isInFrame = x >= 0 && y >= 0 && x <= size.width && y <= size.height;
        return (
          <button
            key={pin.key}
            type="button"
            className="site-pin"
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
