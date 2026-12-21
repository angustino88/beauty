import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/utils';

function Input({ className, type, ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'tw:flex tw:h-control-md tw:w-full tw:min-w-0 tw:rounded-md tw:border tw:border-solid tw:border-input tw:bg-card tw:px-3 tw:py-1 tw:font-sans tw:text-md tw:text-foreground tw:shadow-xs tw:outline-none tw:transition-[border-color,box-shadow] tw:duration-(--lm-duration-fast) tw:ease-standard',
        'tw:placeholder:text-text-disabled tw:selection:bg-primary-bg tw:hover:border-primary-border',
        'tw:focus-visible:border-primary tw:focus-visible:shadow-focus',
        'tw:read-only:bg-surface-subtle tw:read-only:text-text-secondary',
        'tw:aria-invalid:border-danger-solid tw:disabled:cursor-not-allowed tw:disabled:bg-muted tw:disabled:text-text-disabled',
        'tw:file:mr-3 tw:file:border-0 tw:file:bg-transparent tw:file:text-sm tw:file:font-medium tw:file:text-foreground',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
