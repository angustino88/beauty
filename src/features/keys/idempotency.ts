/**
 * Idempotency-Key values for key writes. One logical attempt keeps its key across retries of the same body,
 * so a retry after a lost response replays the first result instead of writing twice. `crypto.randomUUID`
 * exists only on HTTPS and localhost; intranet HTTP hosts fall back to `getRandomValues` (available everywhere).
 */
export function newIdempotencyKey(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === "function") return c.randomUUID();
  const bytes = new Uint8Array(16);
  c.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Returns the same key while `signature` repeats; call `settle()` after a success to start a new attempt. */
export function attemptKeys(make: () => string = newIdempotencyKey) {
  let last: { signature: string; key: string } | null = null;
  return {
    keyFor(signature: string): string {
      if (last?.signature !== signature) last = { signature, key: make() };
      return last.key;
    },
    settle() {
      last = null;
    },
  };
}
