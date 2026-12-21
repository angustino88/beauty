import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import type { ConfirmDialogOptions } from './types';

/** Mounts one kit ConfirmDialog for confirmAction and removes it once it closes. Loaded on first use. */
export function openConfirm({ title, description, confirmText = 'Confirm', cancelText = 'Cancel', variant = 'default', onConfirm, onCancel }: ConfirmDialogOptions) {
  const node = document.createElement('div');
  document.body.appendChild(node);
  const root = createRoot(node);
  let confirmed = false;

  function Host() {
    const [open, setOpen] = useState(true);
    return (
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (next) return;
          setOpen(false);
          if (!confirmed) onCancel?.();
          // Let Radix hand focus back to the opener before the root goes.
          queueMicrotask(() => {
            root.unmount();
            node.remove();
          });
        }}
        title={title}
        description={description}
        confirmText={confirmText}
        cancelText={cancelText}
        variant={variant}
        onConfirm={async () => {
          await onConfirm();
          confirmed = true;
        }}
      />
    );
  }

  root.render(<Host />);
}
