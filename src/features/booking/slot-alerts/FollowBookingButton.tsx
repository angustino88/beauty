import { BellFilled, BellOutlined } from '@/shared/icons';
import { Button, type ButtonProps, Tooltip } from '@/components/ui/controls';
import { useState } from 'react';
import { useSlotAlert } from './useSlotAlert';
import styles from './SlotAlerts.module.css';

type Props = {
  bookingId: number;
  /** `quiet`: a small text action for compact places such as the calendar's booking popup. */
  variant?: 'button' | 'quiet';
} & Pick<ButtonProps, 'size' | 'type' | 'block'>;

/** One click: get a single alert when this booking ends, finishes early, or is cancelled. */
export function FollowBookingButton({ bookingId, size, type = 'default', block, variant = 'button' }: Props) {
  const quiet = variant === 'quiet';
  const { followBooking, findFollow } = useSlotAlert();
  const [busy, setBusy] = useState(false);

  if (findFollow(bookingId)) {
    return (
      <Tooltip title="You'll be notified when this booking ends. Manage alerts on the Dashboard.">
        {quiet ? (
          <span className={styles.followingQuiet} role="status">
            <BellFilled aria-hidden="true" />
            You'll be notified when it ends
          </span>
        ) : (
          <Button size={size} block={block} icon={<BellFilled />} disabled>
            Following
          </Button>
        )}
      </Tooltip>
    );
  }

  return (
    <Tooltip title="Get one alert when this booking is about to end, finishes early, or is cancelled">
      <Button
        size={quiet ? 'small' : size}
        type={quiet ? 'text' : type}
        block={block}
        className={quiet ? styles.followQuiet : undefined}
        icon={<BellOutlined />}
        loading={busy}
        onClick={async (event) => {
          event.stopPropagation();
          setBusy(true);
          await followBooking(bookingId);
          setBusy(false);
        }}
      >
        {quiet ? 'Notify me when it ends' : 'Notify me when this ends'}
      </Button>
    </Tooltip>
  );
}

export default FollowBookingButton;
