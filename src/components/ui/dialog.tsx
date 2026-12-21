import { useRef, type ComponentProps } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

/* Layout: DialogHeader (title + description), DialogBody (scrolls), DialogFooter
   (buttons, primary last). Widths: sm 520 for a short form or confirmation,
   default 640, lg 820, xl 1080. Sits above the kit’s layers (z 1000/1001). */
const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogClose = DialogPrimitive.Close;

const dialogWidths = {
  sm: 'tw:max-w-[520px]',
  default: 'tw:max-w-[640px]',
  lg: 'tw:max-w-[820px]',
  xl: 'tw:max-w-[1080px]',
} as const;

function DialogOverlay({ className, ...props }: ComponentProps<typeof DialogPrimitive.Overlay>) {
  return <DialogPrimitive.Overlay data-slot="dialog-overlay" className={cn('tw:fixed tw:inset-0 tw:z-[1000] tw:bg-overlay tw:backdrop-blur-[2px]', className)} {...props} />;
}

type DialogContentProps = ComponentProps<typeof DialogPrimitive.Content> & {
  /** Disables the close button, e.g. while a request runs. */
  closeDisabled?: boolean;
  /** Hide the corner close button when the footer already has a way out. */
  showCloseButton?: boolean;
  size?: keyof typeof dialogWidths;
};

function DialogContent({ className, children, closeDisabled = false, showCloseButton = true, onOpenAutoFocus, onCloseAutoFocus, size = 'default', ...props }: DialogContentProps) {
  // Controlled dialogs may have no Radix Trigger. Remember each layer's opener.
  const opener = useRef<HTMLElement | null>(null);
  return (
    <DialogPrimitive.Portal>
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        onOpenAutoFocus={(event) => {
          const active = document.activeElement;
          opener.current = active instanceof HTMLElement && active !== document.body ? active : null;
          onOpenAutoFocus?.(event);
          if (event.defaultPrevented) return;
          // Radix focuses the first button by default, which paints a focus ring on, say, Close
          // as soon as a mouse user opens the dialog. Focus the dialog itself instead (screen
          // readers announce its title, Tab moves into it), unless a field asks for focus.
          const content = event.currentTarget as HTMLElement | null;
          if (!content) return;
          const field = content.querySelector<HTMLElement>(':is([autofocus], [data-autofocus]):enabled');
          event.preventDefault();
          (field ?? content).focus({ preventScroll: true });
        }}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event);
          if (event.defaultPrevented || !opener.current?.isConnected) return;
          opener.current.focus({ preventScroll: true });
          if (document.activeElement === opener.current) event.preventDefault();
        }}
        className={cn(
          'tw:fixed tw:left-1/2 tw:top-1/2 tw:z-[1001] tw:flex tw:max-h-[90dvh] tw:w-[calc(100%-2rem)] tw:-translate-x-1/2 tw:-translate-y-1/2 tw:flex-col tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-card tw:font-sans tw:text-md tw:text-foreground tw:shadow-lg tw:outline-none',
          dialogWidths[size],
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            disabled={closeDisabled}
            aria-label="Close dialog"
            className="tw:absolute tw:right-4 tw:top-4 tw:flex tw:size-control-md tw:items-center tw:justify-center tw:rounded-md tw:border-0 tw:bg-transparent tw:text-muted-foreground tw:cursor-pointer tw:outline-none tw:transition-colors tw:hover:bg-muted tw:hover:text-foreground tw:focus-visible:shadow-focus tw:disabled:opacity-50"
          >
            <X className="tw:size-icon-md" />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

function DialogHeader({ className, ...props }: ComponentProps<'header'>) {
  return <header data-slot="dialog-header" className={cn('tw:flex tw:shrink-0 tw:flex-col tw:gap-1 tw:border-0 tw:border-b tw:border-solid tw:border-border tw:px-4 tw:py-4 tw:pr-14 tw:sm:pl-6 tw:sm:py-5', className)} {...props} />;
}

function DialogBody({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="dialog-body" className={cn('tw:flex tw:min-h-0 tw:flex-col tw:gap-3 tw:overflow-y-auto tw:px-4 tw:py-4 tw:sm:px-6 tw:sm:py-5', className)} {...props} />;
}

function DialogFooter({ className, ...props }: ComponentProps<'footer'>) {
  return <footer data-slot="dialog-footer" className={cn('tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:justify-end tw:gap-2 tw:border-0 tw:border-t tw:border-solid tw:border-border tw:bg-surface-subtle tw:px-4 tw:py-4 tw:sm:px-6 tw:rounded-b-lg', className)} {...props} />;
}

function DialogTitle({ className, variant, ...props }: ComponentProps<typeof DialogPrimitive.Title> & { variant?: 'form' }) {
  return <DialogPrimitive.Title data-slot="dialog-title" className={cn(
    variant === 'form' ? 'tw:m-0 tw:font-sans tw:text-xl tw:font-strong tw:text-foreground' : 'tw:heading',
    className,
  )} {...props} />;
}

function DialogDescription({ className, ...props }: ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description data-slot="dialog-description" className={cn('tw:m-0 tw:text-sm tw:text-muted-foreground', className)} {...props} />;
}

export { Dialog, DialogTrigger, DialogClose, DialogContent, DialogHeader, DialogBody, DialogFooter, DialogTitle, DialogDescription };
