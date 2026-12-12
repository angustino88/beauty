export type CrossTabEvent =
  | { type: 'theme'; theme: 'light' | 'dark' }
  | { type: 'logout' };

export interface CrossTabEnvelope {
  senderId: string;
  event: CrossTabEvent;
}

const CHANNEL_NAME = 'labmango:tab-sync:v1';

const TAB_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `tab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

let sharedChannel: BroadcastChannel | null = null;

/** Pure filter helper: validates incoming BroadcastChannel messages and ignores self-echoes. */
export function parseIncomingCrossTabEnvelope(
  raw: unknown,
  currentTabId: string,
): CrossTabEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const envelope = raw as Partial<CrossTabEnvelope>;
  if (typeof envelope.senderId !== 'string' || envelope.senderId === currentTabId) {
    return null;
  }
  const event = envelope.event;
  if (!event || typeof event !== 'object') return null;
  if (event.type === 'logout') return { type: 'logout' };
  if (event.type === 'theme' && (event.theme === 'light' || event.theme === 'dark')) {
    return { type: 'theme', theme: event.theme };
  }
  return null;
}

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!sharedChannel) {
    try {
      sharedChannel = new BroadcastChannel(CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return sharedChannel;
}

/** Broadcasts theme or auth logout events instantaneously to every other open Lab Mango tab. */
export function publishCrossTabEvent(event: CrossTabEvent): void {
  const channel = getChannel();
  if (!channel) return;
  try {
    channel.postMessage({ senderId: TAB_ID, event } satisfies CrossTabEnvelope);
  } catch {
    // Cross-tab sync is progressive enhancement; never disrupt primary flows.
  }
}

/** Subscribes to cross-tab events emitted by sibling Lab Mango tabs. */
export function subscribeCrossTabEvents(
  listener: (event: CrossTabEvent) => void,
): () => void {
  const channel = getChannel();
  if (!channel) return () => undefined;

  const handleMessage = (msgEvent: MessageEvent) => {
    const parsed = parseIncomingCrossTabEnvelope(msgEvent.data, TAB_ID);
    if (parsed) {
      listener(parsed);
    }
  };

  channel.addEventListener('message', handleMessage);
  return () => {
    channel.removeEventListener('message', handleMessage);
  };
}
