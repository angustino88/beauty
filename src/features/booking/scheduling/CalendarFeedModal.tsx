import { useState } from 'react';
import { CalendarDays, Check, Copy, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { InlineAlert, getApiErrorMessage, notify } from '@/shared/notifications';
import {
  useDisableCalendarFeedMutation,
  useGetCalendarFeedQuery,
  useResetCalendarFeedMutation,
} from './schedulingApi';
import { formatDate } from '@/shared/utils/formatDate';

interface CalendarFeedModalProps {
  open: boolean;
  onClose: () => void;
}

type PendingConfirm = 'reset' | 'turn-off' | null;

/**
 * The caller's private calendar link (P2.2). The server shows the secret URL only once, right after it is
 * created or reset, so it is kept in component state and gone when the dialog closes.
 *
 * First screen built on the Tailwind kit (src/components/ui) instead of shared.
 */
export function CalendarFeedModal({ open, onClose }: CalendarFeedModalProps) {
  const { data: feed, isFetching, isError, refetch } = useGetCalendarFeedQuery(undefined, { skip: !open });
  const [resetFeed, { isLoading: isResetting }] = useResetCalendarFeedMutation();
  const [disableFeed, { isLoading: isDisabling }] = useDisableCalendarFeedMutation();
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);

  const close = () => {
    setUrl(null);
    setCopied(false);
    onClose();
  };

  const copy = async (value: string) => {
    if (!navigator.clipboard?.writeText) return false;
    const ok = await navigator.clipboard.writeText(value).then(() => true, () => false);
    setCopied(ok);
    return ok;
  };

  const issue = async () => {
    try {
      const state = await resetFeed().unwrap();
      setUrl(state.url);
      setCopied(false);
      if (state.url) await copy(state.url);
    } catch (error) {
      notify.error('Unable to create the calendar link', { description: getApiErrorMessage(error, 'Please try again.') });
    }
  };

  const turnOff = async () => {
    try {
      await disableFeed().unwrap();
      setUrl(null);
    } catch (error) {
      notify.error('Unable to turn off the link', { description: getApiErrorMessage(error, 'Please try again.') });
    }
  };

  const isOn = Boolean(feed?.isEnabled || url);

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => { if (!next && !isResetting) close(); }}>
        <DialogContent size="sm" closeDisabled={isResetting}>
          <DialogHeader>
            <div className="tw:flex tw:items-center tw:gap-2 tw:text-xs tw:font-strong tw:uppercase tw:tracking-widest tw:text-primary-fg">
              <CalendarDays aria-hidden="true" className="tw:size-icon-md" /> My bookings
            </div>
            <DialogTitle>Calendar subscription</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <DialogDescription className="tw:text-md tw:text-text-secondary">
              Add your private link to Outlook or another calendar app. It shows bench names and booking times
              from the past 30 days through the next six months. Booking codes stay private.
            </DialogDescription>
            {isError && <InlineAlert variant="warning" title="The calendar settings could not be loaded" onRetry={() => void refetch()} />}
            {url ? (
              <>
                <InlineAlert
                  variant="success"
                  compact
                  title={copied ? 'Link copied' : 'Link created'}
                  description="Save it now: for your safety it is shown only once. Anyone with the link can see your bookings."
                />
                <div className="tw:flex tw:items-center tw:gap-2">
                  <Input value={url} readOnly aria-label="Calendar link" className="tw:font-mono tw:text-sm" onFocus={(event) => event.target.select()} />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="outline" size="icon" aria-label={copied ? 'Link copied' : 'Copy link'} onClick={() => void copy(url)}>
                        {copied ? <Check className="tw:text-success-fg" /> : <Copy />}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{copied ? 'Copied' : 'Copy link'}</TooltipContent>
                  </Tooltip>
                </div>
                <p className="tw:m-0 tw:text-sm tw:text-muted-foreground">
                  In Outlook: Add calendar → Subscribe from web, then paste the link. Updates can take a few hours to appear.
                </p>
              </>
            ) : (
              feed?.isEnabled && (
                <p className="tw:m-0 tw:text-sm tw:text-muted-foreground">
                  Your calendar link is on
                  {feed.createdAt ? ` (created ${formatDate(feed.createdAt)})` : ''}. If you lost it,
                  create a new one.
                </p>
              )
            )}
          </DialogBody>
          <DialogFooter>
            {isOn ? (
              <>
                <Button variant="outline" className="tw:text-danger-fg tw:hover:border-danger-border tw:hover:text-danger-fg" disabled={isDisabling} onClick={() => setPendingConfirm('turn-off')}>
                  {isDisabling && <LoaderCircle className="tw:animate-spin tw:motion-reduce:animate-none" />}
                  Turn off
                </Button>
                <Button disabled={isResetting} onClick={() => setPendingConfirm('reset')}>
                  {isResetting && <LoaderCircle className="tw:animate-spin tw:motion-reduce:animate-none" />}
                  Create new link
                </Button>
              </>
            ) : (
              <Button disabled={isResetting || isFetching} onClick={() => void issue()}>
                {(isResetting || isFetching) && <LoaderCircle className="tw:animate-spin tw:motion-reduce:animate-none" />}
                Create my calendar link
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pendingConfirm === 'reset'}
        onOpenChange={(next) => { if (!next) setPendingConfirm(null); }}
        variant="warning"
        title="Create a new link?"
        description="The current link stops working. Calendars subscribed to it stop updating until you add the new one."
        confirmText="Create new link"
        cancelText="Keep"
        onConfirm={issue}
      />
      <ConfirmDialog
        open={pendingConfirm === 'turn-off'}
        onOpenChange={(next) => { if (!next) setPendingConfirm(null); }}
        variant="danger"
        title="Turn off the calendar link?"
        description="Calendars subscribed to it stop updating. You can create a new link at any time."
        confirmText="Turn off"
        cancelText="Keep"
        onConfirm={turnOff}
      />
    </>
  );
}

export default CalendarFeedModal;
