import { useCallback, useRef, type ReactNode } from 'react';
import { ConfigProvider } from '@/components/ui/controls';
import { LoaderCircle } from 'lucide-react';
import { Button } from './button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './dialog';

interface FormDialogProps {
  open: boolean;
  title: ReactNode;
  description: ReactNode;
  children: ReactNode;
  onCancel: () => void;
  onSubmit: () => void;
  submitLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  submitDisabled?: boolean;
  wide?: boolean;
  /** 520px: a short form or a confirmation. */
  narrow?: boolean;
  className?: string;
  destructive?: boolean;
}

/** The dialog shell leaves validation to the embedded form.
 * Mount popups on an in-dialog host (outside overflow:hidden labels and the scroll body, but inside Radix's focus scope). */
export function FormDialog({ open, title, description, children, onCancel, onSubmit, submitLabel, cancelLabel = 'Cancel', busy = false, submitDisabled, wide, narrow, className, destructive }: FormDialogProps) {
  const overlayHost = useRef<HTMLDivElement>(null);
  const getPopupContainer = useCallback(
    (trigger?: HTMLElement) =>
      overlayHost.current ??
      trigger?.closest<HTMLElement>('[data-slot="dialog-content"]') ??
      document.body,
    [],
  );

  return <Dialog open={open} onOpenChange={(next) => { if (!next && !busy) onCancel(); }}>
    <DialogContent size={wide ? 'lg' : narrow ? 'sm' : 'default'} className={className} closeDisabled={busy} onPointerDownOutside={(event) => event.preventDefault()} onEscapeKeyDown={(event) => {
      // Radix captures Escape before the popup handlers. Let an open
      // select/date picker consume it without discarding the enclosing form.
      const target = event.target as HTMLElement;
      const content = target.closest('[data-slot="dialog-content"]');
      const popupOpen = Array.from(content?.querySelectorAll('.lm-ui-select-dropdown, .rc-picker-dropdown') ?? [])
        .some((popup) => popup.getClientRects().length > 0 && getComputedStyle(popup).visibility !== 'hidden');
      if (busy || popupOpen) event.preventDefault();
    }}>
      <DialogHeader>
        <DialogTitle variant="form">{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <ConfigProvider getPopupContainer={getPopupContainer}>
        <div className="tw:min-h-0 tw:overflow-y-auto tw:px-4 tw:py-4 tw:sm:px-6 tw:sm:py-5" aria-busy={busy}>{children}</div>
      </ConfigProvider>
      <DialogFooter>
        <Button variant="outline" disabled={busy} onClick={onCancel}>{cancelLabel}</Button>
        <Button disabled={busy || submitDisabled} onClick={onSubmit} variant={destructive ? 'destructive' : 'default'}>
          {busy && <LoaderCircle className="tw:animate-spin tw:motion-reduce:animate-none" />}{submitLabel}
        </Button>
      </DialogFooter>
      <div ref={overlayHost} />
    </DialogContent>
  </Dialog>;
}