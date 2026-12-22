import { Lightbulb } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

/** A Lab Mango fact next to a check (calibrations, last fixes, last scores). It suggests; the auditor scores. */
export function CheckHint({ hint, hintScore, compact }: { hint?: string | null; hintScore?: number | null; compact?: boolean }) {
  if (!hint) return null;
  return (
    <p className={cn('tw:m-0 tw:mt-1 tw:flex tw:items-start tw:gap-1.5 tw:text-text-secondary', compact ? 'tw:text-xs' : 'tw:text-sm')}>
      <Lightbulb aria-hidden="true" className="tw:mt-0.5 tw:size-3.5 tw:shrink-0 tw:text-warning-fg" />
      <span>
        {hint}
        {hintScore !== null && hintScore !== undefined && <span className="tw:ml-1 tw:font-medium">Suggests {hintScore}.</span>}
      </span>
    </p>
  );
}
