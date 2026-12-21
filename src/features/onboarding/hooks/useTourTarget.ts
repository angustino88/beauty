import { useEffect, useState } from 'react';
import { isOnScreen, type Box } from '../placement';

const WAIT_MS = 5000;

export type TargetState = { status: 'waiting' } | { status: 'found'; box: Box } | { status: 'missing' };

/** The element's box; a `display: contents` wrapper has none, so it measures its children together. */
function measure(element: Element): Box | null {
  const own = element.getBoundingClientRect();
  if (own.width > 0 && own.height > 0) return { top: own.top, left: own.left, width: own.width, height: own.height };
  const boxes = Array.from(element.children)
    .map((child) => child.getBoundingClientRect())
    .filter((rect) => rect.width > 0 && rect.height > 0);
  if (boxes.length === 0) return null;
  const top = Math.min(...boxes.map((rect) => rect.top));
  const left = Math.min(...boxes.map((rect) => rect.left));
  const bottom = Math.max(...boxes.map((rect) => rect.bottom));
  const right = Math.max(...boxes.map((rect) => rect.right));
  return { top, left, width: right - left, height: bottom - top };
}

const viewport = () => ({ width: window.innerWidth, height: window.innerHeight });

function findTarget(name: string): Element | null {
  return document.querySelector(`[data-tour="${CSS.escape(name)}"]`);
}

/**
 * Waits for `[data-tour="<target>"]` to render and show on screen (lazy pages and their data arrive after the route
 * changes), scrolls it into view, then follows it as the page scrolls or resizes. After a few seconds without it, or
 * with no target at all, the step shows as a centred card instead.
 */
export function useTourTarget(target: string | undefined, ready: boolean, stepKey: string): TargetState {
  const [state, setState] = useState<{ key: string; value: TargetState }>({ key: '', value: { status: 'waiting' } });

  useEffect(() => {
    if (!ready) return undefined;
    if (!target) {
      const frame = requestAnimationFrame(() => setState({ key: stepKey, value: { status: 'missing' } }));
      return () => cancelAnimationFrame(frame);
    }

    let element: Element | null = null;
    let frame = 0;
    let scrolled = false;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const update = () => {
      frame = 0;
      const box = element?.isConnected ? measure(element) : null;
      if (!box) return;
      if (!scrolled) {
        scrolled = true;
        const fits = box.top >= 0 && box.top + box.height <= window.innerHeight;
        if (!fits) {
          element?.scrollIntoView({ block: box.height > window.innerHeight ? 'start' : 'center', behavior: reducedMotion ? 'auto' : 'smooth' });
        }
      }
      if (isOnScreen(box, viewport())) setState({ key: stepKey, value: { status: 'found', box } });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    const tryFind = () => {
      const found = findTarget(target);
      if (!found || !measure(found)) return false;
      element = found;
      schedule();
      return true;
    };

    const observer = new MutationObserver(() => {
      if (!element || !element.isConnected) tryFind();
      else schedule();
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });
    const timeout = window.setTimeout(() => {
      if (!element || !isOnScreen(measure(element), viewport())) setState({ key: stepKey, value: { status: 'missing' } });
    }, WAIT_MS);
    tryFind();

    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    return () => {
      observer.disconnect();
      window.clearTimeout(timeout);
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
    };
  }, [target, ready, stepKey]);

  return state.key === stepKey ? state.value : { status: 'waiting' };
}
