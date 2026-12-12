export interface ViewTransitionHost {
  startViewTransition?: (callback: () => void) => unknown;
}

export function shouldUseViewTransition(
  host: ViewTransitionHost | null | undefined,
  prefersReducedMotion: boolean,
): boolean {
  return !prefersReducedMotion && typeof host?.startViewTransition === 'function';
}

/**
 * Runs a DOM state update inside the browser's native View Transitions API when supported
 * and when the user has not enabled reduced motion. Falls back synchronously otherwise.
 */
export function runViewTransition(update: () => void): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    update();
    return;
  }

  const prefersReducedMotion =
    typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const doc = document as Document & ViewTransitionHost;
  if (!shouldUseViewTransition(doc, prefersReducedMotion)) {
    update();
    return;
  }

  try {
    doc.startViewTransition?.(update);
  } catch {
    update();
  }
}
