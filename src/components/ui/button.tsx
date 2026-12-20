import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/shared/lib/utils';

/* Heights follow --lm-control-*: sm 24, default 32 (same as the kit’s controls), lg 40.
   One filled primary button per toolbar; the rest are outline, ghost or link. */
const buttonVariants = cva(
  'tw:inline-flex tw:shrink-0 tw:items-center tw:justify-center tw:gap-2 tw:whitespace-nowrap tw:rounded-md tw:border tw:border-solid tw:border-transparent tw:font-sans tw:text-md tw:font-medium tw:cursor-pointer tw:select-none tw:transition-[color,background-color,border-color,box-shadow,scale] tw:duration-(--lm-duration-fast) tw:ease-standard tw:outline-none tw:focus-visible:shadow-focus tw:disabled:pointer-events-none tw:disabled:opacity-50 tw:aria-invalid:border-danger-solid tw:[&_svg]:pointer-events-none tw:[&_svg]:size-icon-md tw:[&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'tw:bg-primary tw:text-primary-foreground tw:shadow-xs tw:hover:bg-primary-hover tw:motion-safe:enabled:active:scale-[0.98]',
        destructive: 'tw:bg-destructive tw:text-destructive-foreground tw:shadow-xs tw:hover:bg-destructive/90',
        outline: 'tw:border-input tw:bg-card tw:text-foreground tw:shadow-xs tw:hover:border-primary-border tw:hover:text-primary-fg',
        secondary: 'tw:bg-secondary tw:text-secondary-foreground tw:hover:bg-secondary/80',
        ghost: 'tw:bg-transparent tw:text-text-secondary tw:hover:bg-muted tw:hover:text-foreground',
        link: 'tw:border-0 tw:bg-transparent tw:text-primary-fg tw:underline-offset-4 tw:hover:underline',
      },
      size: {
        default: 'tw:h-control-md tw:px-4',
        sm: 'tw:h-control-sm tw:gap-1.5 tw:rounded-sm tw:px-2 tw:text-xs tw:[&_svg]:size-icon-sm',
        lg: 'tw:h-control-lg tw:px-6',
        icon: 'tw:size-control-md tw:p-0',
        'icon-sm': 'tw:size-control-sm tw:rounded-sm tw:p-0 tw:[&_svg]:size-icon-sm',
      },
    },
    compoundVariants: [
      { variant: 'link', size: ['default', 'sm', 'lg'], class: 'tw:h-auto tw:px-0' },
    ],
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

type ButtonProps = React.ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean };

function Button({ className, variant, size, asChild = false, type = 'button', ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return <Comp data-slot="button" type={asChild ? undefined : type} className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

// eslint-disable-next-line react-refresh/only-export-components -- shadcn exports the variants for links styled as buttons.
export { Button, buttonVariants, type ButtonProps };
