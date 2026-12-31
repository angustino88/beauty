import { confirmAction, notify } from '@/shared/notifications';
import { agentApi, agentErrorMessage, useCancelAgentCommandMutation, useGetAgentCommandsQuery } from './agentApi';
import { openCommand, restartErrorText, type AgentCommand } from './commandModel';

/** Commands have no WebSocket event yet, so the lists poll while one is running. */
export const COMMAND_POLL_MS = 3000;
/** Nothing on the page changes within seconds, for example while every computer is offline or in use. */
export const IDLE_POLL_MS = 30_000;

/**
 * The commands of one active agent. Reads the cached list first (no subscription) to decide whether
 * the subscription polls, so polling stops on its own once the last command finishes.
 */
export function useAgentCommands(agentId: number) {
  const args = { agentId };
  const cached = agentApi.endpoints.getAgentCommands.useQueryState(args);
  const running = openCommand(cached.data?.data ?? []);
  const query = useGetAgentCommandsQuery(args, { pollingInterval: running ? COMMAND_POLL_MS : 0 });
  return { commands: query.data?.data ?? [], running: openCommand(query.data?.data ?? []), refetch: query.refetch };
}

/** Asks, then cancels a command the agent has not accepted yet. `onFailed` reloads the list: it was out of date. */
export function useCancelCommand(onFailed: () => void) {
  const [cancelCommand, state] = useCancelAgentCommandMutation();
  const cancel = (agentId: number, command: Pick<AgentCommand, 'id' | 'action'>) => {
    confirmAction({
      title: `Cancel this ${command.action.label.toLowerCase()}?`,
      description: 'The agent has not accepted it yet, so nothing happens on the computer.',
      confirmText: 'Cancel command',
      cancelText: 'Keep it',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await cancelCommand({ agentId, commandId: command.id }).unwrap();
          notify.success('Command cancelled');
        } catch (error) {
          notify.error('Unable to cancel the command', {
            description: restartErrorText(error) ?? agentErrorMessage(error, 'Please try again.'),
          });
          onFailed();
        }
      },
    });
  };
  return { cancel, isCancelling: state.isLoading };
}
