import { Monitor, Printer } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import type { FiveSAuditDetailRead, FiveSEntryModeEnum } from '@/shared/api/generated/api';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { formatDate } from '@/shared/utils/formatDate';
import { useBeginFiveSAuditMutation } from '../api';
import { auditPath } from '../utils/paths';

/** A scheduled audit waits for its auditor to start it, entering now on a company device or printing the sheet. */
export function ScheduledAuditStart({ audit }: { audit: FiveSAuditDetailRead }) {
  const navigate = useNavigate();
  const [begin, state] = useBeginFiveSAuditMutation();

  const start = async (entryMode: FiveSEntryModeEnum) => {
    try {
      await begin({ id: audit.id, body: { entry_mode: entryMode } }).unwrap();
      navigate(entryMode === 'paper' ? auditPath(audit.id, 'sheet') : auditPath(audit.id));
    } catch (error) {
      notify.error('The audit was not started', { description: getApiErrorMessage(error, 'Please try again.') });
    }
  };

  return (
    <section className="tw:flex tw:flex-col tw:gap-3 tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-surface-muted tw:p-4">
      <div>
        <h2 className="tw:m-0 tw:text-md tw:font-semibold">This audit is scheduled{audit.due_date ? ` for ${formatDate(audit.due_date)}` : ''}</h2>
        <p className="tw:m-0 tw:mt-1 tw:text-sm tw:text-text-secondary">
          {audit.auditor.display_name || audit.auditor.username} is the auditor. Start it when you walk the place.
        </p>
      </div>
      <div className="tw:flex tw:flex-wrap tw:gap-2">
          <Button disabled={state.isLoading} onClick={() => start('live')}>
            <Monitor />
            Enter now
          </Button>
          <Button variant="outline" disabled={state.isLoading} onClick={() => start('paper')}>
            <Printer />
            Print sheet, enter later
          </Button>
      </div>
    </section>
  );
}
