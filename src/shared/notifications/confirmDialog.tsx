import type { ConfirmDialogOptions } from './types';

/**
 * Opens a standardized confirmation dialog for destructive or consequential actions.
 * Always prefers explicit action verbs (e.g. "Delete", "Revoke", "Discard", "Submit").
 * The dialog code loads on first use, so it stays out of the start-up bundle.
 */
export function confirmAction(options: ConfirmDialogOptions): void {
  void import('./confirmHost').then(({ openConfirm }) => openConfirm(options));
}
