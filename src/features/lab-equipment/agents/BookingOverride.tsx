import { Checkbox, Form, Input } from '@/components/ui/controls';
import { InlineAlert } from '@/shared/notifications';
import { formatDateTime } from '@/shared/utils/formatDate';
import { RESTART_LIMITS, type BookingConflict } from './commandModel';

/**
 * Shown inside a command form once the server refused it because of a booking in progress: names the booking and
 * lets the operator go ahead with a reason (form fields `override` and `reason`).
 */
export function BookingOverride({ booking, okText, askReason, placeholder }: {
  booking: BookingConflict;
  okText: string;
  askReason: boolean;
  placeholder: string;
}) {
  return (
    <>
      <InlineAlert
        variant="warning"
        title="Someone is using this computer"
        description={`Booking ${booking.bookingCode || ''}${booking.holder ? ` by ${booking.holder}` : ''} is in progress${
          booking.endsAt ? ` until ${formatDateTime(booking.endsAt)}` : ''
        }.`}
      />
      <Form.Item name="override" valuePropName="checked" style={{ marginTop: 12 }}>
        <Checkbox>{`${okText} anyway`}</Checkbox>
      </Form.Item>
      {askReason && (
        <Form.Item
          name="reason"
          label="Reason"
          rules={[{ required: true, whitespace: true, message: 'Say why this cannot wait.' }]}
        >
          <Input.TextArea rows={2} maxLength={RESTART_LIMITS.reason} placeholder={placeholder} />
        </Form.Item>
      )}
    </>
  );
}
