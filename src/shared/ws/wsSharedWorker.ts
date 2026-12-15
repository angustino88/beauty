/// <reference lib="webworker" />
import {
  ChannelSubscriptionRegistry,
  isUnauthorizedWsClose,
  type TabToWorkerMessage,
  type WorkerToTabMessage,
} from './wsHubProtocol';

interface UpstreamChannel {
  ws: WebSocket | null;
  url: string;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  reconnectAttempt: number;
  awaitingAuth: boolean;
}

const BASE_DELAY_MS = 1000;
const MAX_DELAY_MS = 15000;

const registry = new ChannelSubscriptionRegistry<MessagePort>();
const channels = new Map<string, UpstreamChannel>();

function postToChannel(channelKey: string, payload: WorkerToTabMessage): void {
  const deadPorts: MessagePort[] = [];
  for (const port of registry.getHandles(channelKey)) {
    try {
      port.postMessage(payload);
    } catch {
      deadPorts.push(port);
    }
  }
  for (const dead of deadPorts) {
    cleanupPort(dead);
  }
}

function clearTimer(channel: UpstreamChannel): void {
  if (channel.reconnectTimer) {
    clearTimeout(channel.reconnectTimer);
    channel.reconnectTimer = null;
  }
}

function closeUpstream(channelKey: string): void {
  const channel = channels.get(channelKey);
  if (!channel) return;
  clearTimer(channel);
  if (channel.ws) {
    channel.ws.onopen = null;
    channel.ws.onmessage = null;
    channel.ws.onerror = null;
    channel.ws.onclose = null;
    try {
      channel.ws.close();
    } catch {
      // Ignore already-closed sockets.
    }
    channel.ws = null;
  }
  channels.delete(channelKey);
}

function connectChannel(channelKey: string): void {
  const channel = channels.get(channelKey);
  if (!channel || registry.getHandles(channelKey).length === 0) return;

  clearTimer(channel);
  channel.awaitingAuth = false;

  if (channel.ws) {
    channel.ws.onopen = null;
    channel.ws.onmessage = null;
    channel.ws.onerror = null;
    channel.ws.onclose = null;
    try {
      channel.ws.close();
    } catch {
      // Ignore close error.
    }
    channel.ws = null;
  }

  let ws: WebSocket;
  try {
    ws = new WebSocket(channel.url);
  } catch {
    scheduleReconnect(channelKey);
    return;
  }
  channel.ws = ws;

  ws.onopen = () => {
    channel.reconnectAttempt = 0;
    postToChannel(channelKey, { type: 'open', channelKey });
  };

  ws.onmessage = (event: MessageEvent) => {
    try {
      const data: unknown = JSON.parse(String(event.data));
      postToChannel(channelKey, { type: 'message', channelKey, data });
    } catch {
      // Ignore malformed JSON frames.
    }
  };

  ws.onerror = () => {
    postToChannel(channelKey, { type: 'error', channelKey });
  };

  ws.onclose = (event: CloseEvent) => {
    channel.ws = null;
    postToChannel(channelKey, {
      type: 'close',
      channelKey,
      code: event.code,
      reason: event.reason,
    });

    if (registry.getHandles(channelKey).length === 0) {
      channels.delete(channelKey);
      return;
    }

    if (isUnauthorizedWsClose(event.code, event.reason)) {
      // Pause until one of the connected tabs supplies a refreshed access token URL.
      channel.awaitingAuth = true;
      return;
    }

    scheduleReconnect(channelKey);
  };
}

function scheduleReconnect(channelKey: string): void {
  const channel = channels.get(channelKey);
  if (!channel || registry.getHandles(channelKey).length === 0) return;
  clearTimer(channel);
  const exp = Math.min(BASE_DELAY_MS * (2 ** channel.reconnectAttempt), MAX_DELAY_MS);
  const jitter = Math.round(exp * (0.75 + Math.random() * 0.5));
  channel.reconnectAttempt += 1;
  channel.reconnectTimer = setTimeout(() => {
    connectChannel(channelKey);
  }, jitter);
}

function cleanupPort(port: MessagePort): void {
  const emptied = registry.removeAllForHandle(port);
  for (const channelKey of emptied) {
    closeUpstream(channelKey);
  }
}

const workerScope = self as unknown as SharedWorkerGlobalScope;

workerScope.onconnect = (connectEvent: MessageEvent) => {
  const port = connectEvent.ports[0];
  if (!port) return;

  port.onmessage = (event: MessageEvent<TabToWorkerMessage>) => {
    const msg = event.data;
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'subscribe') {
      const { isFirstSubscriber } = registry.add(msg.channelKey, msg.subscriberId, port);
      const existing = channels.get(msg.channelKey);
      if (isFirstSubscriber || !existing) {
        channels.set(msg.channelKey, {
          ws: null,
          url: msg.url,
          reconnectTimer: null,
          reconnectAttempt: 0,
          awaitingAuth: false,
        });
        connectChannel(msg.channelKey);
      } else {
        // Keep the latest valid token URL; reconnect if the channel was paused awaiting auth.
        const urlChanged = existing.url !== msg.url;
        existing.url = msg.url;
        if (existing.ws?.readyState === WebSocket.OPEN) {
          port.postMessage({ type: 'open', channelKey: msg.channelKey } satisfies WorkerToTabMessage);
        } else if (existing.awaitingAuth && urlChanged) {
          connectChannel(msg.channelKey);
        }
      }
      return;
    }

    if (msg.type === 'refresh-token') {
      const existing = channels.get(msg.channelKey);
      if (existing && existing.url !== msg.url) {
        existing.url = msg.url;
        existing.reconnectAttempt = 0;
        connectChannel(msg.channelKey);
      }
      return;
    }

    if (msg.type === 'unsubscribe') {
      const { isEmpty } = registry.remove(msg.channelKey, msg.subscriberId);
      if (isEmpty) {
        closeUpstream(msg.channelKey);
      }
    }
  };

  port.onmessageerror = () => {
    cleanupPort(port);
  };

  port.start();
};
