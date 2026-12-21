import { useState } from 'react';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { Button, Tooltip } from '@/components/ui/controls';
import { confirmAction, notify } from '@/shared/notifications';
import { ReloadOutlined } from '@/shared/icons';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { userLabel } from '@/shared/utils/userRef';
import { agentApi, agentErrorMessage, useCancelAgentCommandMutation, useGetAgentCommandsQuery } from './agentApi';
import { commandStatus, formatDelay, isCancellable, openCommand, restartErrorText, type AgentCommand } from './commandModel';
import { RestartAgentDialog } from './RestartAgentDialog';
import styles from './ComputingAgent.module.css';

dayjs.extend(relativeTime);

/** Commands have no WebSocket event yet, so the list polls while one is running. */
const COMMAND_POLL_MS = 3000;

/**
 * The commands of one active agent. Reads the cached list first (no subscription) to decide whether
 * the subscription polls, so polling stops on its own once the last command finishes.
 */
function useAgentCommands(agentId: number) {
  const args = { agentId };
  const cached = agentApi.endpoints.getAgentCommands.useQueryState(args);
  const running = openCommand(cached.data?.data ?? []);
  const query = useGetAgentCommandsQuery(args, { pollingInterval: running ? COMMAND_POLL_MS : 0 });
  return { commands: query.data?.data ?? [], running, refetch: query.refetch };
}

const Ago = ({ value }: { value: string }) => (
  <Tooltip title={dayjs(value).format('DD MMM YYYY, HH:mm')}><span>{dayjs(value).fromNow()}</span></Tooltip>
);

/** "Restart" in the agent dialog footer, with its dialog. Disabled while a command is still running. */
export function RestartAgentButton({ agentId, computerLabel }: { agentId: number; computerLabel: string }) {
  const { running } = useAgentCommands(agentId);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tooltip title={running ? 'A restart is still running.' : 'Restart the computer through its agent (Windows).'}>
        <Button icon={<ReloadOutlined />} disabled={Boolean(running)} onClick={() => setOpen(true)}>Restart</Button>
      </Tooltip>
      <RestartAgentDialog agentId={agentId} computerLabel={computerLabel} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** Recent restarts of the agent, newest first, with Cancel while the agent has not accepted one. */
export function AgentRestarts({ agentId }: { agentId: number }) {
  const { commands, refetch } = useAgentCommands(agentId);
  const [cancelCommand] = useCancelAgentCommandMutation();

  const cancel = (command: AgentCommand) => {
    confirmAction({
      title: 'Cancel this restart?',
      description: 'The agent has not accepted it yet, so the computer will not restart.',
      confirmText: 'Cancel restart',
      cancelText: 'Keep it',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await cancelCommand({ agentId, commandId: command.id }).unwrap();
          notify.success('Restart cancelled');
        } catch (error) {
          notify.error('Unable to cancel the restart', {
            description: restartErrorText(error) ?? agentErrorMessage(error, 'Please try again.'),
          });
          refetch();
        }
      },
    });
  };

  if (commands.length === 0) return null;
  return (
    <section aria-label="Restarts">
      <h4 className={styles.sectionTitle}>Restarts</h4>
      <ul className={styles.activity}>
        {commands.slice(0, 5).map((command) => {
          const shown = commandStatus(command);
          const by = userLabel(command.created_by);
          const cancelledBy = userLabel(command.cancelled_by);
          const delay = formatDelay(command.params.delay_seconds);
          return (
            <li key={command.id}>
              <StatusBadge tone={shown.tone} label={shown.label} title={shown.hint || shown.label} fit className={styles.commandBadge} />
              <span className={styles.activityText}>
                Restart
                {delay && <span className={styles.activityMeta}> · {delay} warning</span>}
                {by && <span className={styles.activityMeta}> · by {by}</span>}
                {cancelledBy && <span className={styles.activityMeta}> · cancelled by {cancelledBy}</span>}
                {command.is_booking_override && (
                  <Tooltip title={command.reason}><span className={styles.activityMeta}> · during a booking</span></Tooltip>
                )}
                {command.result_detail && <span className={styles.activityMeta}> · {command.result_detail}</span>}
              </span>
              {isCancellable(command) && (
                <Button type="link" size="small" danger className={styles.inlineAction} onClick={() => cancel(command)}>Cancel</Button>
              )}
              <span className={styles.activityTime}><Ago value={command.completed_at ?? command.created_at} /></span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
