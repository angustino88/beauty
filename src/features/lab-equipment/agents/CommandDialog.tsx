import { useRef, useState } from 'react';
import dayjs from 'dayjs';
import { Checkbox, Form, Input, Modal, Select } from '@/components/ui/controls';
import { InlineAlert, notify } from '@/shared/notifications';
import { agentErrorMessage, useQueueAgentCommandMutation } from './agentApi';
import {
  DELAY_OPTIONS,
  LINE_OPTIONS,
  RESTART_LIMITS,
  TTL_OPTIONS,
  actionInfo,
  bookingConflict,
  commandRequest,
  replayKey,
  restartErrorText,
  type BookingConflict,
  type CommandAction,
} from './commandModel';
import styles from './ComputingAgent.module.css';

interface CommandValues {
  delaySeconds: number;
  ttlSeconds: number;
  lines: number;
  notifyMessage?: string;
  override?: boolean;
  reason?: string;
}

const LEAD: Record<CommandAction, string> = {
  restart: 'The signed-in user sees a Windows warning, then the computer restarts. Unsaved work on it is lost.',
  shutdown: 'The signed-in user sees a Windows warning, then the computer powers off. Nobody can turn it back on remotely: someone has to press the power button.',
  logoff: 'The signed-in user sees a warning, then is signed out. Unsaved work in their programs is lost.',
  lock: 'The screen locks at once. Programs keep running; the user signs in again to continue.',
  restart_agent: 'Only the LabMango agent service restarts. The person at the computer is not affected.',
  collect_logs: 'The agent sends the last lines of its own log. Secrets are already removed from it.',
  list_processes: 'The agent sends its running processes: name, user, CPU and memory. Command lines are not sent.',
};

const OK_TEXT: Record<CommandAction, string> = {
  restart: 'Restart',
  shutdown: 'Shut down',
  logoff: 'Log off',
  lock: 'Lock',
  restart_agent: 'Restart agent',
  collect_logs: 'Get log',
  list_processes: 'List processes',
};

/**
 * Queues one typed action. User-facing actions are refused by the server while a booking is in progress;
 * the refusal names the booking and lets the operator go ahead with a reason (design note D5). Shutdown
 * always needs a reason (D12). The agent runs only built-in code; nothing typed here is executed.
 */
export function CommandDialog({ agentId, computerLabel, action, onClose }: {
  agentId: number;
  computerLabel: string;
  action: CommandAction | null;
  onClose: () => void;
}) {
  const [form] = Form.useForm<CommandValues>();
  const [queueCommand, queueState] = useQueueAgentCommandMutation();
  const [booking, setBooking] = useState<BookingConflict | null>(null);
  const [problem, setProblem] = useState('');
  const replay = useRef<{ body: string; key: string } | null>(null);
  const override = Form.useWatch('override', form);
  const info = action ? actionInfo(action) : undefined;
  const destructive = Boolean(info?.affectsUser) || action === 'restart_agent';

  const close = () => {
    setBooking(null);
    setProblem('');
    replay.current = null;
    form.resetFields();
    onClose();
  };

  const submit = async () => {
    if (!action) return;
    let values: CommandValues;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const body = commandRequest({ action, ...values });
    replay.current = replayKey(replay.current, body, () => crypto.randomUUID());
    setProblem('');
    try {
      await queueCommand({ agentId, body, idempotencyKey: replay.current.key }).unwrap();
      notify.success(`${info?.label ?? 'Command'} queued`, {
        description: info?.returnsResult
          ? `The result appears under Commands once ${computerLabel} has sent it.`
          : `${computerLabel} carries it out after the agent picks it up.`,
      });
      close();
    } catch (error) {
      const conflict = bookingConflict(error);
      if (conflict) {
        setBooking(conflict);
        return;
      }
      setProblem(restartErrorText(error) ?? agentErrorMessage(error, 'Unable to queue the command. Please try again.'));
    }
  };

  const okText = action ? (override ? `${OK_TEXT[action]} anyway` : OK_TEXT[action]) : 'OK';
  return (
    <Modal
      open={Boolean(action)}
      title={info ? `${info.label}: ${computerLabel}` : ''}
      okText={okText}
      okButtonProps={{ danger: destructive, disabled: Boolean(booking) && !override }}
      onOk={() => void submit()}
      confirmLoading={queueState.isLoading}
      onCancel={close}
      destroyOnHidden
    >
      {action && info && (
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            delaySeconds: RESTART_LIMITS.defaultDelay,
            ttlSeconds: RESTART_LIMITS.defaultTtl,
            lines: RESTART_LIMITS.defaultLines,
            override: false,
          }}
        >
          <p className={styles.restartLead}>{LEAD[action]}</p>
          {info.warns && (
            <>
              <Form.Item name="delaySeconds" label="Warning before it happens">
                <Select options={DELAY_OPTIONS} />
              </Form.Item>
              <Form.Item name="notifyMessage" label="Message to the user" extra="Optional. Shown in the warning.">
                <Input.TextArea rows={2} maxLength={RESTART_LIMITS.notifyMessage} showCount placeholder="Please save your work." />
              </Form.Item>
            </>
          )}
          {action === 'collect_logs' && (
            <Form.Item name="lines" label="How much of the log">
              <Select options={LINE_OPTIONS} />
            </Form.Item>
          )}
          {info.reasonRequired && (
            <Form.Item
              name="reason"
              label="Reason"
              extra="Kept with the command."
              rules={[{ required: true, whitespace: true, message: 'Say why the computer has to be shut down.' }]}
            >
              <Input.TextArea rows={2} maxLength={RESTART_LIMITS.reason} placeholder="Lab closes for the holidays." />
            </Form.Item>
          )}
          <Form.Item
            name="ttlSeconds"
            label="Give up after"
            extra="If the agent has not picked it up by then, it never runs."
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
                <Checkbox>{`${OK_TEXT[action]} anyway`}</Checkbox>
              </Form.Item>
              {override && !info.reasonRequired && (
                <Form.Item
                  name="reason"
                  label="Reason"
                  rules={[{ required: true, whitespace: true, message: 'Say why this cannot wait.' }]}
                >
                  <Input.TextArea rows={2} maxLength={RESTART_LIMITS.reason} placeholder="The computer is frozen and the user asked for it." />
                </Form.Item>
              )}
            </>
          )}
          {problem && <InlineAlert variant="error" title={problem} />}
        </Form>
      )}
    </Modal>
  );
}

export default CommandDialog;
