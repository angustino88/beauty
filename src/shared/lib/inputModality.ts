/**
 * Marks <html data-input="pointer|keyboard"> with how the person last
 * interacted, so a focus ring that a dialog sets by script on open (shared
 * focuses the close button) shows only for people using the keyboard.
 */
export type InputModality = 'pointer' | 'keyboard';

/** Keys that move focus or act on the focused control. */
const NAVIGATION_KEYS = new Set(['Tab', 'Enter', ' ', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);

export function modalityForKey(key: string, withModifier: boolean): InputModality | null {
  if (withModifier) return null;
  return NAVIGATION_KEYS.has(key) ? 'keyboard' : null;
}

export function installInputModality(root: HTMLElement = document.documentElement): () => void {
  const set = (value: InputModality) => {
    if (root.dataset.input !== value) root.dataset.input = value;
  };
  const onPointer = () => set('pointer');
  const onKey = (event: KeyboardEvent) => {
    const next = modalityForKey(event.key, event.metaKey || event.ctrlKey || event.altKey);
    if (next) set(next);
  };
  set('pointer');
  window.addEventListener('pointerdown', onPointer, true);
  window.addEventListener('keydown', onKey, true);
  return () => {
    window.removeEventListener('pointerdown', onPointer, true);
    window.removeEventListener('keydown', onKey, true);
  };
}
