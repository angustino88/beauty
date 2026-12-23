import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { clampView, fitPoints, zoomAt, type MapView, type Size } from './mapView';
import type { Point } from './projection';

/**
 * Pan and zoom of the site map. Until someone moves it, the view follows the sites, so a late answer from the server or
 * a resized window still shows them all.
 */
export function useMapView(points: Point[]) {
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [moved, setMoved] = useState<MapView | null>(null);
  /** The last move was a jump (button or list), so it is animated; a drag must follow the finger. */
  const [isJump, setIsJump] = useState(false);

  const view = moved ? clampView(moved, size) : fitPoints(points, size);
  const latest = useRef({ view, size });
  useLayoutEffect(() => {
    latest.current = { view, size };
  });

  const jumpTo = useCallback((next: MapView | null) => {
    setIsJump(true);
    setMoved(next);
  }, []);

  const zoom = useCallback((factor: number, anchor?: Point) => {
    const { view: from, size: area } = latest.current;
    setIsJump(!anchor);
    setMoved(zoomAt(from, factor, anchor ?? { x: area.width / 2, y: area.height / 2 }, area));
  }, []);

  useLayoutEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setSize({ width: element.clientWidth, height: element.clientHeight }));
    observer.observe(element);

    const at = (event: MouseEvent): Point => {
      const box = element.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    const pointers = new Map<number, Point>();
    const middle = () => {
      const all = [...pointers.values()];
      return { x: all.reduce((sum, p) => sum + p.x, 0) / all.length, y: all.reduce((sum, p) => sum + p.y, 0) / all.length };
    };
    const spread = () => {
      const [a, b] = [...pointers.values()];
      return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    const down = (event: PointerEvent) => {
      if (event.button !== 0 || (event.target as Element).closest('button, a')) return;
      element.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, at(event));
    };
    const move = (event: PointerEvent) => {
      if (!pointers.has(event.pointerId)) return;
      const [from, fromSpread] = [middle(), spread()];
      pointers.set(event.pointerId, at(event));
      const [to, toSpread] = [middle(), spread()];
      const { view: current, size: area } = latest.current;
      const panned = clampView({ ...current, x: current.x + to.x - from.x, y: current.y + to.y - from.y }, area);
      const next = fromSpread && toSpread ? zoomAt(panned, toSpread / fromSpread, to, area) : panned;
      latest.current.view = next; // several moves can arrive before React draws the first one
      setIsJump(false);
      setMoved(next);
    };
    const up = (event: PointerEvent) => pointers.delete(event.pointerId);
    const wheel = (event: WheelEvent) => {
      event.preventDefault(); // or the browser would zoom or scroll the page
      zoom(Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.05 : 0.0015)), at(event));
    };
    element.addEventListener('pointerdown', down);
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerup', up);
    element.addEventListener('pointercancel', up);
    element.addEventListener('wheel', wheel, { passive: false });
    return () => {
      observer.disconnect();
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', up);
      element.removeEventListener('wheel', wheel);
    };
  }, [zoom]);

  return { frame, size, view, isMoved: moved !== null, isJump, jumpTo, zoom };
}
