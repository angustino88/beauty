import {
  useServiceDeskTicketsWatchersCreateByKeyMutation,
  type TicketDetailRead,
} from '@/shared/api/generated/api';
import { notify } from '@/shared/notifications';
import { useRemoveServiceDeskWatcherMutation } from '../api';
import { apiErrorMessage } from '../attachments';

/** Who follows a ticket, and adding or removing them. */
export function useTicketWatchers(
  key: string,
  ticket: TicketDetailRead | undefined,
  currentUserId: number | null,
  refresh: () => PromiseLike<unknown>,
) {
  const [addWatcher, { isLoading: addingWatcher }] =
    useServiceDeskTicketsWatchersCreateByKeyMutation();
  const [removeWatcher, { isLoading: removingWatcher }] =
    useRemoveServiceDeskWatcherMutation();

  const handleToggleWatch = async () => {
    if (!key || !ticket) return;
    try {
      if (ticket.is_watching) {
        if (!currentUserId) throw new Error('Sign in again to stop watching this ticket.');
        await removeWatcher({ key, userId: currentUserId }).unwrap();
        notify.success('Stopped watching ticket');
      } else {
        await addWatcher({ key, watcherRequest: {} }).unwrap();
        notify.success('Watching ticket for updates');
      }
      await refresh();
    } catch (error) {
      notify.error('Unable to update watcher preference', {
        description: apiErrorMessage(error),
      });
    }
  };

  const handleAddWatcher = async (userId: number) => {
    if (!key || !ticket) return;
    try {
      await addWatcher({ key, watcherRequest: { user_id: userId } }).unwrap();
      await refresh();
      notify.success('Watcher added');
    } catch (error) {
      notify.error('Unable to add watcher', {
        description: apiErrorMessage(error),
      });
    }
  };

  const handleRemoveWatcher = async (userId: number, displayName?: string) => {
    if (!key || !ticket) return;
    try {
      await removeWatcher({ key, userId }).unwrap();
      await refresh();
      notify.success(
        displayName ? `Removed ${displayName} from watchers` : 'Watcher removed',
      );
    } catch (error) {
      notify.error('Unable to remove watcher', {
        description: apiErrorMessage(error),
      });
    }
  };

  return {
    watcherIds: (ticket?.watchers ?? []).map((watcher) => watcher.user.id),
    addingWatcher,
    removingWatcher,
    handleToggleWatch,
    handleAddWatcher,
    handleRemoveWatcher,
  };
}

export type TicketWatchers = ReturnType<typeof useTicketWatchers>;
