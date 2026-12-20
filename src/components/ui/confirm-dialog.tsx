import { useState, type ReactNode } from 'react';
import { AlertCircle, AlertTriangle, HelpCircle, LoaderCircle } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Button } from './button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from './dialog';

type ConfirmVariant = 'default' | 'warning' | 'danger';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description: ReactNode;
  /** An action verb: "Delete", "Turn off", "Create new link". */
  confirmText: string;
  cancelText?: string;
  variant?: ConfirmVariant;
  /** May return a promise: the dialog stays open and busy until it settles. */
  onConfirm: () => void | Promise<void>;
}

const icons = {
  default: { Icon: HelpCircle, tone: 'tw:text-info-fg' },
  warning: { Icon: AlertTriangle, tone: 'tw:text-warning-fg' },
  danger: { Icon: AlertCircle, tone: 'tw:text-danger-fg' },
} as const;

/**
 * Kit replacement for confirmAction (shared Modal.confirm). Works on top of another
 * kit Dialog, where a shared modal would sit outside Radix's focus trap.
 */
export function ConfirmDialog({ open, onOpenChange, title, description, confirmText, cancelText = 'Cancel', variant = 'default', onConfirm }: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  const { Icon, tone } = icons[variant];

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch {
      // The caller reports the failure (usually a toast); keep the dialog open to retry or cancel.
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next); }}>
      <DialogContent role="alertdialog" size="sm" showCloseButton={false} onPointerDownOutside={(event) => event.preventDefault()}>
        <div className="tw:flex tw:gap-3 tw:px-6 tw:pt-6 tw:pb-5">
          <Icon aria-hidden="true" className={cn('tw:mt-0.5 tw:size-icon-lg tw:shrink-0', tone)} />
          <div className="tw:flex tw:flex-col tw:gap-1.5">
            <DialogTitle className="tw:text-lg">{title}</DialogTitle>
            <DialogDescription className="tw:text-md tw:text-text-secondary">{description}</DialogDescription>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>{cancelText}</Button>
          <Button variant={variant === 'danger' ? 'destructive' : 'default'} disabled={busy} onClick={() => void confirm()}>
            {busy && <LoaderCircle className="tw:animate-spin tw:motion-reduce:animate-none" />}
            {confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
