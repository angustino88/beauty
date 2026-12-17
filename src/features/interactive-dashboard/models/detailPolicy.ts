/** Pure rules for close-up model files: when to load them, texture filtering and when to free them. */

/** The camera distance (m) below which a station loads its close-up file, and above which it drops it again. */
export const NEAR_ENTER_M = 3;
export const NEAR_LEAVE_M = 4;

/** Hysteresis, so a camera hovering at the edge does not swap files on every frame. */
export function nextNearState(near: boolean, distance: number) {
  return near ? distance <= NEAR_LEAVE_M : distance <= NEAR_ENTER_M;
}

export const MAX_DETAIL_ANISOTROPY = 8;

export function detailAnisotropy(rendererMax: number) {
  return Math.max(1, Math.min(MAX_DETAIL_ANISOTROPY, rendererMax));
}

// Close-up files in use, by URL. A file nobody shows for a while is dropped from the loader cache and freed,
// so walking past many stations does not keep every close-up file in GPU memory.
const users = new Map<string, number>();
const pendingRelease = new Map<string, ReturnType<typeof setTimeout>>();
export const DETAIL_RELEASE_MS = 30_000;

export function retainDetail(url: string) {
  users.set(url, (users.get(url) ?? 0) + 1);
  const timer = pendingRelease.get(url);
  if (timer !== undefined) {
    clearTimeout(timer);
    pendingRelease.delete(url);
  }
}

export function releaseDetail(url: string, free: () => void, delayMs = DETAIL_RELEASE_MS) {
  const left = (users.get(url) ?? 1) - 1;
  if (left > 0) {
    users.set(url, left);
    return;
  }
  users.delete(url);
  pendingRelease.set(
    url,
    setTimeout(() => {
      pendingRelease.delete(url);
      if (!users.has(url)) free();
    }, delayMs),
  );
}
