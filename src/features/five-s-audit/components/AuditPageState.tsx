import { Link } from 'react-router-dom';
import { Spin } from '@/components/ui/controls';
import { InlineAlert, getApiErrorMessage } from '@/shared/notifications';
import { FIVE_S_HOME } from '../utils/paths';

/** Loading and error states shared by the audit pages. */
export function AuditPageState({ isLoading, error }: { isLoading: boolean; error: unknown }) {
  if (isLoading) {
    return (
      <div className="tw:flex tw:min-h-60 tw:items-center tw:justify-center">
        <Spin />
      </div>
    );
  }
  return (
    <div className="tw:flex tw:flex-col tw:gap-3 tw:p-4">
      <InlineAlert variant="error" title="This audit could not be opened" description={getApiErrorMessage(error, 'It may have been removed, or you may not have access.')} />
      <Link to={FIVE_S_HOME}>Back to 5S audit</Link>
    </div>
  );
}
