import { useRef, useState } from 'react';
import dayjs from 'dayjs';
import { Checkbox, Form, Input, Modal, Select } from '@/components/ui/controls';
import { InlineAlert, notify } from '@/shared/notifications';
import { agentErrorMessage, useQueueAgentRestartMutation } from './agentApi';
import {
  DELAY_OPTIONS,
  RESTART_LIMITS,
  TTL_OPTIONS,
  bookingConflict,
  replayKey,
  restartErrorText,
  restartRequest,
  type BookingConflict,
} from './commandModel';
import styles from './ComputingAgent.module.css';

interface RestartValues {
  delaySeconds: number;
  ttlSeconds: number;
  notifyMessage?: string;
  override?: boolean;
  reason?: string;
}

/**
 * Queues a signed restart of one computer. The server refuses while a booking is in progress; the
 * refusal names the booking and lets the operator restart anyway with a reason (design note D5).
 * The agent only shows the Windows warning and restarts; it makes no booking check of its own.
 */
export function RestartAgentDialog({ agentId, computerLabel, open, onClose }: {
  agentId: number;
  computerLabel: string;
  open: boolean;
  onClose: () => void;
}) {
  const [form] = Form.useForm<RestartValues>();
  const [queueRestart, queueState] = useQueueAgentRestartMutation();
  const [booking, setBooking] = useState<BookingConflict | null>(null);
  const [problem, setProblem] = useState('');
  const replay = useRef<{ body: string; key: string } | null>(null);
  const override = Form.useWatch('override', form);

  const close = () => {
    setBooking(null);
    setProblem('');
    replay.current = null;
    form.resetFields();
    onClose();
  };

  const submit = async () => {
    let values: RestartValues;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const body = restartRequest(values);
    replay.current = replayKey(replay.current, body, () => crypto.randomUUID());
    setProblem('');
    try {
      await queueRestart({ agentId, body, idempotencyKey: replay.current.key }).unwrap();
      notify.success('Restart queued', { description: `${computerLabel} restarts after the agent picks it up.` });
      close();
    } catch (error) {
      const conflict = bookingConflict(error);
      if (conflict) {
        setBooking(conflict);
        return;
      }
      setProblem(restartErrorText(error) ?? agentErrorMessage(error, 'Unable to queue the restart. Please try again.'));
    }
  };

  return (
    <Modal
      open={open}
      title={`Restart ${computerLabel}?`}
      okText={override ? 'Restart anyway' : 'Restart'}
      okButtonProps={{ danger: true, disabled: Boolean(booking) && !override }}
      onOk={() => void submit()}
      confirmLoading={queueState.isLoading}
      onCancel={close}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{ delaySeconds: RESTART_LIMITS.defaultDelay, ttlSeconds: RESTART_LIMITS.defaultTtl, override: false }}
      >
        <p className={styles.restartLead}>
          The signed-in user sees a Windows warning, then the computer restarts. Unsaved work on it is lost.
        </p>
        <Form.Item name="delaySeconds" label="Warning before restart">
          <Select options={DELAY_OPTIONS} />
        </Form.Item>
        <Form.Item
          name="notifyMessage"
          label="Message to the user"
          extra="Optional. Shown in the Windows warning."
        >
          <Input.TextArea rows={2} maxLength={RESTART_LIMITS.notifyMessage} showCount placeholder="Please save your work." />
        </Form.Item>
        <Form.Item
          name="ttlSeconds"
          label="Give up after"
          extra="If the agent has not picked the restart up by then, it never runs."
        >
          <Select options={TTL_OPTIONS} />
        </Form.Item>
        {booking && (
          <>
            <InlineAlert
              variant="warning"
              title="Someone is using this computer"
              description={`Booking ${booking.bookingCode || ''}${booking.holder ? ` by ${booking.holder}` : ''} is in progress${
                booking.endsAt ? ` until ${dayjs(booking.endsAt).format('DD MMM YYYY, HH:mm')}` : ''
              }.`}
            />
            <Form.Item name="override" valuePropName="checked" style={{ marginTop: 12 }}>
              <Checkbox>Restart anyway</Checkbox>
            </Form.Item>
            {override && (
              <Form.Item
                name="reason"
                label="Reason"
                rules={[{ required: true, whitespace: true, message: 'Say why the restart cannot wait.' }]}
              >
                <Input.TextArea rows={2} maxLength={RESTART_LIMITS.reason} placeholder="The computer is frozen and the user asked for a restart." />
              </Form.Item>
            )}
          </>
        )}
        {problem && <InlineAlert variant="error" title={problem} />}
      </Form>
    </Modal>
  );
}

export default RestartAgentDialog;
