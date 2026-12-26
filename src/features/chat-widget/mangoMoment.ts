import type { MangoAnim } from '@/features/pixel-buddy';
import type { ChatMessageUI, ConnectionStatus } from './types/chat';

/** The chat has to be quiet this long before Mango dozes off. */
export const NAP_AFTER_MS = 120_000;

/** Awake as usual, asleep after a quiet spell, or just woken by typing. */
export type RestState = 'awake' | 'asleep' | 'woken';

export interface MangoMoment {
  /** A new key plays the moment from the start; the same key leaves it alone. */
  key: string;
  anim: MangoAnim;
  /** Loops while a wait lasts. Everything else plays once and holds still. */
  repeat?: true;
  /** Goes back to the plain standing pose, for animations whose last frame is mid-wink. */
  settles?: true;
}

/** Typing wakes a sleeping Mango; anything else that happens in the chat has a moment of its own. */
export function restAfterActivity(rest: RestState, typingOnly: boolean): RestState {
  return typingOnly && rest !== 'awake' ? 'woken' : 'awake';
}

/**
 * What Mango acts out, read only from what the chat already knows. The assistant does not say when it
 * could not answer, so there is no moment for that.
 */
export function mangoMoment({
  status,
  isThinking,
  messages,
  rest,
}: {
  status: ConnectionStatus;
  isThinking: boolean;
  messages: readonly ChatMessageUI[];
  rest: RestState;
}): MangoMoment {
  if (status === 'connecting') return { key: 'connecting', anim: 'knock', repeat: true };
  // A failed socket reports an error and then closes: one moment, so Mango does not start over.
  if (status !== 'connected') return { key: 'unplugged', anim: 'plug' };
  if (isThinking) return { key: 'thinking', anim: 'working', repeat: true };
  if (rest === 'asleep') return { key: 'asleep', anim: 'sleep' };
  if (rest === 'woken') return { key: 'woken', anim: 'wake' };

  const last = messages[messages.length - 1];
  if (last?.sender === 'bot' && last.isComplete) return { key: `resolved-${last.id}`, anim: 'cheer' };
  if (!messages.some((message) => message.sender === 'user')) return { key: 'hello', anim: 'wave', settles: true };
  return { key: `listening-${last.id}`, anim: 'idle', settles: true };
}
