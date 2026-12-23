import type { RefObject } from 'react';
import { Maximize, Minus, Plus } from 'lucide-react';
import { countLabel } from './siteFormat';
import { MAX_SCALE, clusterSites, minScale, toScreen, type MapView, type SitePin, type Size } from './mapView';
import { MAP_HEIGHT, MAP_WIDTH, project } from './projection';
import type { Site } from './types';
import { WORLD_LAND_PATH } from './worldLand';

/** Meridians and parallels every 30°, for a sense of place over open sea. */
const GRATICULE = [
  ...Array.from({ length: 11 }, (_, i) => `M${((i + 1) * MAP_WIDTH) / 12},0V${MAP_HEIGHT}`),
  ...[-30, 0, 30, 60].map((latitude) => `M0,${project({ latitude, longitude: 0 }).y}H${MAP_WIDTH}`),
].join('');

/** Grows with the racks behind the pin, but slowly: 4 racks and 400 must both fit on the map. */
const pinSize = (racks: number) => Math.min(44, 20 + Math.round(5 * Math.log2(1 + racks / 2)));

interface WorldMapProps {
  frame: RefObject<HTMLDivElement | null>;
  size: Size;
  view: MapView;
  isMoved: boolean;
  isJump: boolean;
  sites: Site[];
  selectedIds: ReadonlySet<number>;
  onPin: (pin: SitePin) => void;
  onZoom: (factor: number) => void;
  onReset: () => void;
}

export function WorldMap({
  frame, size, view, isMoved, isJump, sites, selectedIds, onPin, onZoom, onReset,
}: WorldMapProps) {
  const pins = size.width ? clusterSites(sites, view.scale) : [];
  return (
    <div ref={frame} className="site-map" data-jump={isJump} role="group" aria-label="World map of buildings">
      <svg className="site-map-land" aria-hidden="true">
        <g style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}>
          <rect className="site-map-sea" width={MAP_WIDTH} height={MAP_HEIGHT} />
          <path className="site-map-graticule" d={GRATICULE} />
          <path className="site-map-coast" d={WORLD_LAND_PATH} transform="scale(0.01)" />
        </g>
      </svg>

      {pins.map((pin) => {
        const { x, y } = toScreen(view, pin.point);
        const isGroup = pin.sites.length > 1;
        const diameter = pinSize(pin.rackCount);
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
            <span className="site-pin-dot">{isGroup && pin.sites.length}</span>
            <span className="site-pin-label">{pin.label}</span>
          </button>
        );
      })}

      <div className="site-map-controls">
        <button type="button" aria-label="Zoom in" title="Zoom in" disabled={view.scale >= MAX_SCALE} onClick={() => onZoom(1.8)}>
          <Plus size={16} aria-hidden="true" />
        </button>
        <button
          type="button" aria-label="Zoom out" title="Zoom out"
          disabled={view.scale <= minScale(size) * 1.001} onClick={() => onZoom(1 / 1.8)}
        >
          <Minus size={16} aria-hidden="true" />
        </button>
        <button type="button" aria-label="Show all buildings" title="Show all buildings" disabled={!isMoved} onClick={onReset}>
          <Maximize size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
