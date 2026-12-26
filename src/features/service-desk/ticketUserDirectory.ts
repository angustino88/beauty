import type { TicketCommentRead, TicketDetailRead } from '@/shared/api/generated/api';

export interface DirectoryUser {
  id?: number;
  username?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
}

/** Everyone named on a ticket, found by username or display name; activity entries only carry a name. */
export function buildUserDirectory(
  users: readonly DirectoryUser[],
  ticket: TicketDetailRead | undefined,
  comments: readonly TicketCommentRead[],
): Map<string, DirectoryUser> {
  const map = new Map<string, DirectoryUser>();
  const register = (entry: DirectoryUser | null | undefined) => {
    if (!entry) return;
    const uname = entry.username?.trim().toLowerCase();
    const dname = entry.display_name?.trim().toLowerCase();
    const existing = uname ? map.get(uname) : undefined;
    const merged = {
      id: entry.id ?? existing?.id,
      username: entry.username ?? existing?.username,
      display_name: entry.display_name || existing?.display_name,
      avatar_url: entry.avatar_url ?? existing?.avatar_url,
    };
    if (uname) map.set(uname, merged);
    if (dname) map.set(dname, merged);
  };

  for (const u of users) register(u);
  if (ticket) {
    register(ticket.requester);
    register(ticket.created_by);
    register(ticket.assignee);
    register(ticket.resolved_by);
    for (const w of ticket.watchers ?? []) register(w.user);
  }
  for (const c of comments) register(c.author);
  return map;
}
