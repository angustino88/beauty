/** What a key press does in a running tour. Shortcuts with a modifier belong to the browser (Alt+← is Back). */
export type TourKeyAction = 'close' | 'next' | 'back' | 'trap' | null;

export interface TourKey {
  key: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  repeat?: boolean;
}

export function tourKeyAction(event: TourKey, typing: boolean): TourKeyAction {
  if (event.altKey || event.ctrlKey || event.metaKey) return null;
  if (event.key === 'Tab') return 'trap';
  if (event.key === 'Escape') return 'close';
  if (typing || event.repeat || event.shiftKey) return null;
  if (event.key === 'ArrowRight') return 'next';
  if (event.key === 'ArrowLeft') return 'back';
  return null;
}

/** The index Tab moves to among `count` controls of a dialog, wrapping at both ends. `current` is -1 outside them. */
export function wrapFocusIndex(current: number, count: number, backwards: boolean): number {
  if (current === -1) return backwards ? count - 1 : 0;
  return (current + (backwards ? -1 : 1) + count) % count;
}
