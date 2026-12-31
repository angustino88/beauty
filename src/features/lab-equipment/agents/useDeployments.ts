import dayjs from 'dayjs';
import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { newIdempotencyKey } from '@/features/keys/idempotency';
import { confirmAction, notify } from '@/shared/notifications';
import { agentErrorMessage, useCancelSoftwareBatchMutation, useCreateSoftwareBatchMutation, useRetrySoftwareBatchMutation } from './agentApi';
import { isRefused, replayKey } from './commandModel';
import { softwareErrorText, type SoftwareChoice, batchRequest } from './softwareModel';

/** "15:00" today, "31 Dec, 15:00" on another day. */
export function shortTime(value: string): string {
  const time = dayjs(value);
  return time.isSame(dayjs(), 'day') ? time.format('HH:mm') : time.format('DD MMM, HH:mm');
}

/** What can be done with a deployment that runs or has run. A retry is a new deployment, and opens. */
export function useDeploymentActions() {
  const navigate = useNavigate();
  const [cancelBatch, cancelState] = useCancelSoftwareBatchMutation();
  const [retryBatch, retryState] = useRetrySoftwareBatchMutation();
  const [createBatch, createState] = useCreateSoftwareBatchMutation();
  const replay = useRef<{ body: string; key: string } | null>(null);

  /** Runs a write whose key is kept until the server has answered, so a lost answer cannot start it twice. */
  const start = async (body: unknown, write: (idempotencyKey: string) => Promise<{ data: { id: string } }>) => {
    replay.current = replayKey(replay.current, body, newIdempotencyKey);
    try {
      const { data } = await write(replay.current.key);
      replay.current = null;
      notify.success('Trying again', { description: 'This is a new deployment with only what failed.' });
      navigate(`/software/deployments/${data.id}`);
    } catch (error) {
      if (isRefused(error)) replay.current = null;
      notify.error('Unable to try again', { description: softwareErrorText(error) ?? agentErrorMessage(error, 'Please try again.') });
    }
  };

  return {
    isBusy: cancelState.isLoading || retryState.isLoading || createState.isLoading,
    /** Everything that failed in it, on the computers where it failed. */
    retry: (batchId: string) => start({ retry: batchId }, (idempotencyKey) => retryBatch({ batchId, idempotencyKey }).unwrap()),
    /** One package on one computer. */
    retryJob: (agentId: number, choice: SoftwareChoice) => {
      const body = batchRequest({ agentIds: [agentId], choices: [choice], override: false, reason: '' });
      return start(body, (idempotencyKey) => createBatch({ body, idempotencyKey }).unwrap());
    },
    cancel: (batchId: string) => confirmAction({
      title: 'Cancel what has not started?',
      description: 'Computers that are installing now finish their current package.',
      confirmText: 'Cancel the rest',
      cancelText: 'Keep going',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await cancelBatch({ batchId }).unwrap();
          notify.success('The rest is cancelled');
        } catch (error) {
          notify.error('Unable to cancel', { description: agentErrorMessage(error, 'Please try again.') });
        }
      },
    }),
  };
}
