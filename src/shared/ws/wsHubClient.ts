import type { WsMessage } from './types';
import {
  extractWsChannelKey,
  type TabToWorkerMessage,
  type WorkerToTabMessage,
} from './wsHubProtocol';

export interface WsHubHandlers {
  onOpen?: () => void;
  onMessage: (message: WsMessage) => void;
  onClose?: (code: number, reason: string) => void;
  onError?: () => void;
}

interface HubSubscription {
  channelKey: string;
  subscriberId: string;
  handlers: WsHubHandlers;
}

let sharedWorkerInstance: SharedWorker | null = null;
let sharedWorkerUnavailable = false;
let nextSubSeq = 1;
const TAB_INSTANCE_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const subscriptions = new Map<string, HubSubscription>();

function ensureWorker(): SharedWorker | null {
  if (sharedWorkerUnavailable) return null;
  if (typeof window === 'undefined' || typeof SharedWorker === 'undefined') {
    sharedWorkerUnavailable = true;
    return null;
  }
  if (sharedWorkerInstance) return sharedWorkerInstance;

  try {
    const worker = new SharedWorker(new URL('./wsSharedWorker.ts', import.meta.url), {
      type: 'module',
      name: 'labmango-ws-hub-v1',
    });

    worker.port.onmessage = (event: MessageEvent<WorkerToTabMessage>) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      for (const sub of subscriptions.values()) {
        if (sub.channelKey !== msg.channelKey) continue;
        if (msg.type === 'open') {
          sub.handlers.onOpen?.();
        } else if (msg.type === 'message') {
          sub.handlers.onMessage(msg.data as WsMessage);
        } else if (msg.type === 'close') {
          sub.handlers.onClose?.(msg.code, msg.reason);
        } else if (msg.type === 'error') {
          sub.handlers.onError?.();
        }
      }
    };

    worker.onerror = () => {
      sharedWorkerUnavailable = true;
      sharedWorkerInstance = null;
    };

    worker.port.start();

    window.addEventListener('pagehide', () => {
      for (const sub of subscriptions.values()) {
        try {
          worker.port.postMessage({
            type: 'unsubscribe',
            channelKey: sub.channelKey,
            subscriberId: sub.subscriberId,
          } satisfies TabToWorkerMessage);
        } catch {
          // Ignore unload postMessage failures.
        }
      }
    });

    sharedWorkerInstance = worker;
    return worker;
  } catch {
    sharedWorkerUnavailable = true;
    return null;
  }
}

/**
 * Subscribes a React hook to a shared multi-tab WebSocket channel via SharedWorker.
 * Returns an unsubscribe handle, or `null` if SharedWorker is unavailable (caller falls back to direct WebSocket).
 */
export function subscribeViaSharedWsHub(
  url: string,
  handlers: WsHubHandlers,
): { updateTokenUrl: (nextUrl: string) => void; unsubscribe: () => void } | null {
  const worker = ensureWorker();
  if (!worker) return null;

  const channelKey = extractWsChannelKey(url);
  const subscriberId = `${TAB_INSTANCE_ID}-${nextSubSeq++}`;
  subscriptions.set(subscriberId, { channelKey, subscriberId, handlers });

  worker.port.postMessage({
    type: 'subscribe',
    channelKey,
    url,
    subscriberId,
  } satisfies TabToWorkerMessage);

  return {
    updateTokenUrl: (nextUrl: string) => {
      worker.port.postMessage({
        type: 'refresh-token',
        channelKey,
        url: nextUrl,
      } satisfies TabToWorkerMessage);
    },
    unsubscribe: () => {
      subscriptions.delete(subscriberId);
      try {
        worker.port.postMessage({
          type: 'unsubscribe',
          channelKey,
          subscriberId,
        } satisfies TabToWorkerMessage);
      } catch {
        // Worker already terminated.
      }
    },
  };
}
