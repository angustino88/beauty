/**
 * Pure protocol helpers for multi-tab SharedWorker WebSocket multiplexing.
 * Strips ephemeral auth query params (`token`) so multiple tabs subscribed to the same
 * endpoint share one upstream WebSocket connection even across access-token rotations.
 */

export type TabToWorkerMessage =
  | { type: 'subscribe'; channelKey: string; url: string; subscriberId: string }
  | { type: 'unsubscribe'; channelKey: string; subscriberId: string }
  | { type: 'refresh-token'; channelKey: string; url: string };

export type WorkerToTabMessage =
  | { type: 'open'; channelKey: string }
  | { type: 'message'; channelKey: string; data: unknown }
  | { type: 'close'; channelKey: string; code: number; reason: string }
  | { type: 'error'; channelKey: string };

/**
 * Computes a stable logical channel key for a WebSocket URL by stripping auth tokens.
 * Example: `wss://host/ws/monitoring/dashboard/?token=abc` -> `wss://host/ws/monitoring/dashboard/`
 */
export function extractWsChannelKey(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    parsed.searchParams.delete('token');
    parsed.searchParams.sort();
    return parsed.toString();
  } catch {
    return rawUrl.replace(/([?&])token=[^&]*/gi, '').replace(/[?&]$/, '');
  }
}

export function isUnauthorizedWsClose(code: number, reason: string): boolean {
  return code === 4001 || code === 4401 || /auth|token|unauthorized/i.test(reason);
}

/**
 * Pure reference-counted channel membership state machine used by the SharedWorker hub
 * and directly unit-tested under Node.
 */
export class ChannelSubscriptionRegistry<T> {
  private channels = new Map<string, Map<string, T>>();

  add(channelKey: string, subscriberId: string, handle: T): { isFirstSubscriber: boolean; count: number } {
    let subscribers = this.channels.get(channelKey);
    const isFirstSubscriber = !subscribers || subscribers.size === 0;
    if (!subscribers) {
      subscribers = new Map<string, T>();
      this.channels.set(channelKey, subscribers);
    }
    subscribers.set(subscriberId, handle);
    return { isFirstSubscriber, count: subscribers.size };
  }

  remove(channelKey: string, subscriberId: string): { isEmpty: boolean; count: number } {
    const subscribers = this.channels.get(channelKey);
    if (!subscribers) return { isEmpty: true, count: 0 };
    subscribers.delete(subscriberId);
    if (subscribers.size === 0) {
      this.channels.delete(channelKey);
      return { isEmpty: true, count: 0 };
    }
    return { isEmpty: false, count: subscribers.size };
  }

  removeAllForHandle(handle: T): string[] {
    const emptied: string[] = [];
    for (const [channelKey, subscribers] of this.channels.entries()) {
      for (const [subId, entry] of subscribers.entries()) {
        if (entry === handle) {
          subscribers.delete(subId);
        }
      }
      if (subscribers.size === 0) {
        this.channels.delete(channelKey);
        emptied.push(channelKey);
      }
    }
    return emptied;
  }

  getHandles(channelKey: string): T[] {
    const subscribers = this.channels.get(channelKey);
    return subscribers ? Array.from(new Set(subscribers.values())) : [];
  }

  channelCount(): number {
    return this.channels.size;
  }
}
