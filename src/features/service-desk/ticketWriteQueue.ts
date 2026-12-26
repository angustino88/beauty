import type { PatchedTicketUpdateRequest, TicketDetailRead } from '../../shared/api/generated/api.ts';

export type TicketWrite = (current: TicketDetailRead, version: number) => Promise<TicketDetailRead>;
export type RunTicketWrite = (field: string, write: TicketWrite) => Promise<void>;

/** Saves one field of the ticket and says so; resolves to false when it could not be saved. */
export type TicketFieldPatch = (
  field: string,
  patch: Omit<PatchedTicketUpdateRequest, 'version'>,
  successMessage: string | ((before: TicketDetailRead, after: TicketDetailRead) => string),
) => Promise<boolean>;

export class SkippedTicketWrite extends Error {
  constructor() {
    super('A previous change failed. Try this change again.');
  }
}

/**
 * The ticket changed since it was read (409 `version_conflict`). Other 409s, such as a transition the
 * current status no longer allows (`invalid_state_transition`), are not version conflicts.
 */
export function isTicketVersionConflict(error: unknown) {
  if (typeof error !== 'object' || error === null || !('status' in error) || error.status !== 409) return false;
  const code = (error as { data?: { error?: { code?: unknown } } }).data?.error?.code;
  return code === undefined || code === 'version_conflict';
}

/** Serialize writes from a single ticket view using the preceding response's version. */
export function createTicketWriteQueue<T extends { version?: number }>() {
  let tail: Promise<T> | undefined;
  let saved: T | undefined;

  return (snapshot: T, write: (current: T, version: number) => Promise<T>): Promise<T> => {
    const initial = saved && (saved.version ?? -1) > (snapshot.version ?? -1) ? saved : snapshot;
    const previous = tail
      ? tail.catch(() => { throw new SkippedTicketWrite(); })
      : Promise.resolve(initial);

    const pending = previous.then(async (current) => {
      if (current.version === undefined) throw new Error('Refresh the ticket before saving.');
      saved = await write(current, current.version);
      return saved;
    });
    tail = pending;

    const release = () => {
      if (tail === pending) tail = undefined;
    };
    void pending.then(release, release);
    return pending;
  };
}
