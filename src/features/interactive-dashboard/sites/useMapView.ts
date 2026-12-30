import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { clampView, fitPoints, viewBetween, zoomAt, type MapView, type Size } from './mapView';
import type { Point } from './projection';

const JUMP_MS = 650;
/** A click moves less than this between press and release; anything more drags the map. */
const CLICK_SLACK = 5;

/**
 * Pan and zoom of the site map. Until someone moves it, the view follows the sites, so a late answer from the server or
 * a resized window still shows them all. `onClick` gets the screen point of a click or tap on the map itself.
 */
export function useMapView(points: Point[], onClick?: (point: Point, view: MapView) => void) {
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [moved, setMoved] = useState<MapView | null>(null);
  /** The jump under way: where it ends, and its next frame. */
  const jump = useRef<{ target: MapView; request: number } | null>(null);

  const view = useMemo(() => (moved ? clampView(moved, size) : fitPoints(points, size)), [moved, points, size]);
  const latest = useRef({ view, size, onClick });
  useLayoutEffect(() => {
    latest.current = { view, size, onClick };
  });

  const stopJump = useCallback(() => {
    if (jump.current) cancelAnimationFrame(jump.current.request);
    jump.current = null;
  }, []);
  useEffect(() => stopJump, [stopJump]);

  /** Moves there in view of the reader; null goes back to showing every site. */
  const jumpTo = useCallback((next: MapView | null) => {
    stopJump();
    const { view: from, size: area } = latest.current;
    const target = next ?? fitPoints(points, area);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setMoved(next);
      return;
    }
    const start = performance.now();
    const step = (time: number) => {
      const t = Math.min(1, Math.max(0, (time - start) / JUMP_MS));
      if (t === 1) {
        jump.current = null;
        setMoved(next);
        return;
      }
      setMoved(viewBetween(from, target, t * t * (3 - 2 * t), area));
      jump.current = { target, request: requestAnimationFrame(step) };
    };
    jump.current = { target, request: requestAnimationFrame(step) };
  }, [points, stopJump]);

  const zoom = useCallback((factor: number, anchor?: Point) => {
    const { view: current, size: area } = latest.current;
    if (anchor) {
      stopJump();
      const next = zoomAt(current, factor, anchor, area);
      latest.current.view = next; // several wheel steps can arrive before React draws the first one
      setMoved(next);
    } else {
      // A second click during the jump zooms on from where the first one will end.
      jumpTo(zoomAt(jump.current?.target ?? current, factor, { x: area.width / 2, y: area.height / 2 }, area));
    }
  }, [jumpTo, stopJump]);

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
    /** Where the press began, until it turns out to be a drag or a pinch. */
    let click: Point | null = null;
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
      stopJump();
      element.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, at(event));
      click = pointers.size === 1 ? at(event) : null;
    };
    const move = (event: PointerEvent) => {
      if (!pointers.has(event.pointerId)) return;
      const now = at(event);
      if (click && Math.hypot(now.x - click.x, now.y - click.y) >= CLICK_SLACK) click = null;
      const [from, fromSpread] = [middle(), spread()];
      pointers.set(event.pointerId, at(event));
      const [to, toSpread] = [middle(), spread()];
      const { view: current, size: area } = latest.current;
      const panned = clampView({ ...current, x: current.x + to.x - from.x, y: current.y + to.y - from.y }, area);
      const next = fromSpread && toSpread ? zoomAt(panned, toSpread / fromSpread, to, area) : panned;
      latest.current.view = next; // several moves can arrive before React draws the first one
      setMoved(next);
    };
    const up = (event: PointerEvent) => {
      if (pointers.delete(event.pointerId) && click && event.type === 'pointerup') {
        latest.current.onClick?.(click, latest.current.view);
      }
      click = null;
    };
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
  }, [stopJump, zoom]);

  return { frame, size, view, isMoved: moved !== null, jumpTo, zoom };
}
