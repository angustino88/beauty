import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { countriesAt, drawMap, forgetLabelWidths } from './mapDrawing';
import type { Box } from './mapLabels';
import { visibleTiles } from './mapTiles';
import type { MapView, Size } from './mapView';
import type { Point } from './projection';
import { useMapData } from './useMapData';

/** Drawn beyond each side of the frame, as a share of it, so a drag does not run off the picture. */
const MARGIN = 0.25;
/** The view counts as settled after this long without a move. */
const SETTLE_MS = 90;

interface MapCanvasProps {
  view: MapView;
  size: Size;
  /** Map positions of the sites; their countries are drawn lighter. */
  points: Point[];
  pins: Box[];
}

/**
 * The map under the pins. Decorative for a screen reader: every building is in the panel.
 *
 * Painting a detailed map takes too long for every step of a drag on a computer without a graphics card. While the view
 * moves, the last picture is moved and scaled with it; it is painted anew when the view settles.
 */
export function MapCanvas({ view, size, points, pins }: MapCanvasProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [painted, setPainted] = useState<{ view: MapView; size: Size } | null>(null);
  const [settled, setSettled] = useState({ view, size, pins });
  const [fontsLoaded, setFontsLoaded] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSettled({ view, size, pins }), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [pins, size, view]);

  const area = useMemo(() => {
    const [marginX, marginY] = [Math.round(settled.size.width * MARGIN), Math.round(settled.size.height * MARGIN)];
    return {
      marginX,
      marginY,
      view: { ...settled.view, x: settled.view.x + marginX, y: settled.view.y + marginY },
      size: { width: settled.size.width + 2 * marginX, height: settled.size.height + 2 * marginY },
      frame: { left: marginX, top: marginY, right: marginX + settled.size.width, bottom: marginY + settled.size.height },
      pins: settled.pins.map(({ left, right, top, bottom }) => (
        { left: left + marginX, right: right + marginX, top: top + marginY, bottom: bottom + marginY })),
    };
  }, [settled]);

  const { world, tiles } = useMapData(settled.size.width ? visibleTiles(settled.view, settled.size) : []);
  const siteCountries = useMemo(() => {
    const context = world && document.createElement('canvas').getContext('2d');
    return context ? countriesAt(context, world, points) : new Set<string>();
  }, [points, world]);

  useEffect(() => {
    void document.fonts.ready.then(() => {
      forgetLabelWidths();
      setFontsLoaded(true);
    });
  }, []);

  useLayoutEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context || !world || !settled.size.width) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const [width, height] = [Math.round(area.size.width * ratio), Math.round(area.size.height * ratio)];
    if (element.width !== width || element.height !== height) Object.assign(element, { width, height });
    const { fontFamily } = getComputedStyle(element);
    drawMap(context, { ...area, world, tiles, siteCountries, fontFamily }, ratio);
    setPainted({ view: settled.view, size: settled.size });
  }, [area, fontsLoaded, settled, siteCountries, tiles, world]);

  const stretch = painted ? view.scale / painted.view.scale : 1;
  const style = painted
    ? {
        width: area.size.width,
        height: area.size.height,
        transform:
          `translate(${view.x - (painted.view.x + area.marginX) * stretch}px, ${view.y - (painted.view.y + area.marginY) * stretch}px) scale(${stretch})`,
      }
    : undefined;
  return <canvas ref={canvas} className="site-map-canvas" data-ready={painted !== null} style={style} aria-hidden="true" />;
}
