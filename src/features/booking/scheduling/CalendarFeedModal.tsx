import { Button, Input, Modal, Space, Typography } from 'antd';
import { useState } from 'react';
import { InlineAlert, confirmAction, getApiErrorMessage, notify } from '@/shared/notifications';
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

/**
 * The caller's private calendar link (P2.2). The server shows the secret URL only once, right after it is
 * created or reset, so it is kept in component state and gone when the dialog closes.
 */
export function CalendarFeedModal({ open, onClose }: CalendarFeedModalProps) {
  const { data: feed, isFetching, isError, refetch } = useGetCalendarFeedQuery(undefined, { skip: !open });
  const [resetFeed, { isLoading: isResetting }] = useResetCalendarFeedMutation();
  const [disableFeed, { isLoading: isDisabling }] = useDisableCalendarFeedMutation();
  const [url, setUrl] = useState<string | null>(null);

  const close = () => {
    setUrl(null);
    onClose();
  };

  const issue = async () => {
    try {
      const state = await resetFeed().unwrap();
      setUrl(state.url);
      if (state.url && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(state.url).catch(() => undefined);
      }
    } catch (error) {
      notify.error('Unable to create the calendar link', { description: getApiErrorMessage(error, 'Please try again.') });
    }
  };

  const reset = () =>
    confirmAction({
      title: 'Create a new link?',
      description: 'The current link stops working. Calendars subscribed to it stop updating until you add the new one.',
      confirmText: 'Create new link',
      cancelText: 'Keep',
      variant: 'warning',
      onConfirm: issue,
    });

  const turnOff = () =>
    confirmAction({
      title: 'Turn off the calendar link?',
      description: 'Calendars subscribed to it stop updating. You can create a new link at any time.',
      confirmText: 'Turn off',
      cancelText: 'Keep',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await disableFeed().unwrap();
          setUrl(null);
        } catch (error) {
          notify.error('Unable to turn off the link', { description: getApiErrorMessage(error, 'Please try again.') });
        }
      },
    });

  return (
    <Modal open={open} onCancel={close} footer={null} title="Add my bookings to a calendar" width={560} destroyOnHidden>
      <Space direction="vertical" size={12} style={{ display: 'flex' }}>
        <Typography.Paragraph style={{ marginBottom: 0 }}>
          Subscribe to this private link in Outlook or another calendar app to see your lab bookings next to your
          meetings. It shows the bench and time of each booking from the last 30 days to six months ahead, never your
          booking codes. Booking e-mails also carry an invite you can add with one click.
        </Typography.Paragraph>
        {isError && <InlineAlert variant="warning" title="The calendar settings could not be loaded" onRetry={() => void refetch()} />}
        {url ? (
          <>
            <InlineAlert
              variant="success"
              compact
              title="Link copied"
              description="Save it now: for your safety it is shown only once. Anyone with the link can see your bookings."
            />
            <Input.TextArea value={url} readOnly autoSize aria-label="Calendar link" onFocus={(e) => e.target.select()} />
            <Typography.Text type="secondary">
              In Outlook: Add calendar → Subscribe from web, then paste the link. Updates can take a few hours to appear.
            </Typography.Text>
          </>
        ) : (
          feed?.isEnabled && (
            <Typography.Text type="secondary">
              Your calendar link is on
              {feed.createdAt ? ` (created ${formatDate(feed.createdAt)})` : ''}. If you lost it,
              create a new one.
            </Typography.Text>
          )
        )}
        <Space wrap>
          {feed?.isEnabled || url ? (
            <>
              <Button onClick={reset} loading={isResetting}>
                Create new link
              </Button>
              <Button danger onClick={turnOff} loading={isDisabling}>
                Turn off
              </Button>
            </>
          ) : (
            <Button type="primary" onClick={() => void issue()} loading={isResetting || isFetching}>
              Create my calendar link
            </Button>
          )}
        </Space>
      </Space>
    </Modal>
  );
}

export default CalendarFeedModal;
