/** Keyboard scoring on the paper entry table: 0-5 sets the score, N marks N/A, Enter moves on. */

export type EntryKeyAction =
  | { kind: 'score'; score: number }
  | { kind: 'not_applicable' }
  | { kind: 'clear' }
  | { kind: 'next' }
  | { kind: 'previous' }
  | { kind: 'none' };

export function entryKeyAction(key: string, shiftKey = false): EntryKeyAction {
  if (/^[0-5]$/.test(key)) return { kind: 'score', score: Number(key) };
  if (key === 'n' || key === 'N') return { kind: 'not_applicable' };
  if (key === 'Backspace' || key === 'Delete') return { kind: 'clear' };
  if (key === 'Enter' || key === 'ArrowDown') return shiftKey ? { kind: 'previous' } : { kind: 'next' };
  if (key === 'ArrowUp') return { kind: 'previous' };
  return { kind: 'none' };
}
