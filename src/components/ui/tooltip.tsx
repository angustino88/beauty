import type { ComponentProps } from 'react';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { cn } from '@/shared/lib/utils';

/* Same delay as the kit’s Tooltip (mouseEnterDelay 0.1s), so old and new pages feel alike. */
function TooltipProvider({ delayDuration = 100, ...props }: ComponentProps<typeof TooltipPrimitive.Provider>) {
  return <TooltipPrimitive.Provider data-slot="tooltip-provider" delayDuration={delayDuration} {...props} />;
}

/** Each Tooltip carries its own provider, as in shadcn/ui, so no app-level wrapper is needed. */
function Tooltip(props: ComponentProps<typeof TooltipPrimitive.Root>) {
  return (
    <TooltipProvider>
      <TooltipPrimitive.Root data-slot="tooltip" {...props} />
    </TooltipProvider>
  );
}

function TooltipTrigger(props: ComponentProps<typeof TooltipPrimitive.Trigger>) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />;
}

function TooltipContent({ className, sideOffset = 6, children, ...props }: ComponentProps<typeof TooltipPrimitive.Content>) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        sideOffset={sideOffset}
        className={cn('tw:z-[1200] tw:max-w-xs tw:rounded-sm tw:bg-surface-inverse tw:px-2 tw:py-1 tw:font-sans tw:text-xs tw:text-text-inverse tw:shadow-md tw:text-balance', className)}
        {...props}
      >
        {children}
        <TooltipPrimitive.Arrow className="tw:fill-surface-inverse" width={10} height={5} />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  );
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
