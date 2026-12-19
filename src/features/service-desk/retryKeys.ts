import { createIdempotencyKey } from './feedbackContext.ts';

/**
 * One `Idempotency-Key` per request content. Sending the same content again (a retry after a lost
 * response) reuses the key, so the server replays the first result instead of creating a duplicate.
 * Other content gets a new key, because the server refuses a key reused for a different request.
 */
export function createRetryKey() {
  let last: { signature: string; key: string } | undefined;
  return {
    keyFor(signature: string): string {
      if (last?.signature !== signature) last = { signature, key: createIdempotencyKey() };
      return last.key;
    },
    /** Forget the key once the request has succeeded. */
    clear() {
      last = undefined;
    },
  };
}

const uploadKeys = new WeakMap<File, Map<string, string>>();

/** The retry key for uploading this file to this place; the same file and place keep the same key. */
export function uploadRetryKey(file: File, place: string): string {
  let byPlace = uploadKeys.get(file);
  if (!byPlace) {
    byPlace = new Map();
    uploadKeys.set(file, byPlace);
  }
  let key = byPlace.get(place);
  if (!key) {
    key = createIdempotencyKey();
    byPlace.set(place, key);
  }
  return key;
}
