import { useEffect, useEffectEvent, useState } from 'react';
import {
  useServiceDeskTicketsPresenceUpdateByKeyMutation,
  type PresenceViewerRead,
} from '@/shared/api/generated/api';
import { InlineAlert } from '@/shared/notifications';
import { userLabel } from '@/shared/utils/userRef';

/** The API forgets an agent 60 seconds after their last call. */
const REFRESH_MS = 20_000;

/** Tells other agents this ticket is open here, and warns when someone else is on it. */
export function TicketPresence({ ticketKey, isReplying }: { ticketKey: string; isReplying: boolean }) {
  const [viewers, setViewers] = useState<PresenceViewerRead[]>([]);
  const [announce] = useServiceDeskTicketsPresenceUpdateByKeyMutation();

  const refresh = useEffectEvent(async (isCurrent: () => boolean) => {
    if (document.hidden) return;
    try {
      const response = await announce({ key: ticketKey, presenceRequest: { is_replying: isReplying } }).unwrap();
      if (isCurrent()) setViewers(response.data.viewers ?? []);
    } catch {
      // Only a hint for the agent: a failed refresh clears it and never interrupts their work.
      if (isCurrent()) setViewers([]);
    }
  });

  useEffect(() => {
    let current = true;
    const run = () => void refresh(() => current);
    run();
    const timer = window.setInterval(run, REFRESH_MS);
    document.addEventListener('visibilitychange', run);
    return () => {
      current = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
    };
  }, [ticketKey, isReplying]);

  if (!viewers.length) return null;
  const names = (rows: PresenceViewerRead[]) => rows.map(({ user }) => userLabel(user) || user.username).join(', ');
  const replying = viewers.filter((viewer) => viewer.is_replying);
  return (
    <InlineAlert
      variant={replying.length ? 'warning' : 'info'}
      compact
      title={replying.length
        ? `${names(replying)} ${replying.length === 1 ? 'is' : 'are'} writing a reply`
        : `${names(viewers)} ${viewers.length === 1 ? 'is' : 'are'} also viewing this ticket`}
    />
  );
}
