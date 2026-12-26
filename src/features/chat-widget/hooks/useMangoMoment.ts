import { useEffect, useState } from 'react';
import type { ChatMessageUI, ConnectionStatus } from '../types/chat';
import {
  NAP_AFTER_MS, mangoMoment, nextLink, restAfterActivity, type LinkState, type MangoMoment, type RestState,
} from '../mangoMoment';

interface Options {
  status: ConnectionStatus;
  isThinking: boolean;
  messages: readonly ChatMessageUI[];
  /** The text in the input; a change counts as activity. */
  draft: string;
}

/** Mango's current moment, with a nap once the chat has been quiet for a while. */
export function useMangoMoment({ status, isThinking, messages, draft }: Options): MangoMoment {
  const [rest, setRest] = useState<RestState>('awake');
  const [link, setLink] = useState<LinkState>(() => nextLink('steady', { status, asking: false }));
  const [seen, setSeen] = useState({ status, isThinking, messages, draft });

  const chatMoved = seen.status !== status || seen.isThinking !== isThinking || seen.messages !== messages;
  if (chatMoved || seen.draft !== draft) {
    const asked = seen.messages !== messages && messages[messages.length - 1]?.sender === 'user';
    setSeen({ status, isThinking, messages, draft });
    setRest(restAfterActivity(rest, !chatMoved));
    setLink(nextLink(link, { status, asking: isThinking || asked }));
  }

  const canNap = status === 'connected' && !isThinking;
  useEffect(() => {
    if (!canNap) return;
    const handle = window.setTimeout(() => setRest('asleep'), NAP_AFTER_MS);
    return () => window.clearTimeout(handle);
  }, [canNap, messages, draft]);

  return mangoMoment({ status, isThinking, messages, rest, link });
}
