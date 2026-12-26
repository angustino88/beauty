import { AlertCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/controls';
import { getApiErrorMessage, InlineAlert } from '@/shared/notifications';
import { TableEmpty } from './TableEmpty';

interface LoadErrorProps {
  /** What did not load, as it reads after "Unable to load": "the rooms", "your bookings". */
  what: string;
  /** The query's error; its safe message is shown. */
  error?: unknown;
  onRetry: () => void;
  /** Replaces the Try again button when retrying cannot help. */
  action?: ReactNode;
}

/**
 * The body of a table or panel whose data did not load. A failed request is not an empty list: use this before any
 * "No … yet" state, so nobody reads an outage as "nothing here" and creates a duplicate.
 */
export function LoadError({ what, error, onRetry, action }: LoadErrorProps) {
  return (
    <div role="alert">
      <TableEmpty
        image={
          <span aria-hidden="true" className="tw:flex tw:size-10 tw:items-center tw:justify-center tw:rounded-full tw:bg-danger-bg tw:text-danger-fg">
            <AlertCircle className="tw:size-icon-lg" />
          </span>
        }
        title={`Unable to load ${what}`}
        description={getApiErrorMessage(error, 'Check your connection and try again.')}
        action={action ?? <Button onClick={onRetry}>Try again</Button>}
      />
    </div>
  );
}

/** Above rows that are still on screen after a refresh or a filter change failed. */
export function StaleDataAlert({ what, onRetry }: Pick<LoadErrorProps, 'what' | 'onRetry'>) {
  return (
    <InlineAlert
      variant="warning"
      title={`Unable to refresh ${what}`}
      description="Showing the last rows that loaded. They may be out of date or not match your filters."
      onRetry={onRetry}
    />
  );
}
