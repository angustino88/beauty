import type { MangoAnim } from '@/features/pixel-buddy';
import type { ChatMessageUI, ConnectionStatus } from './types/chat';

/** The chat has to be quiet this long before Mango dozes off. */
export const NAP_AFTER_MS = 120_000;

/** Awake as usual, asleep after a quiet spell, or just woken by typing. */
export type RestState = 'awake' | 'asleep' | 'woken';

/** How long Mango stands still between two breaths while nothing happens. */
export const BREATH_REST_MS = 3_000;

/** Whether the chat was lost while it was open, and is `back` until the person asks something. */
export type LinkState = 'steady' | 'lost' | 'back';

export interface MangoMoment {
  /** A new key plays the moment from the start; the same key leaves it alone. */
  key: string;
  /** Animations played one after another. */
  acts: readonly MangoAnim[];
  /** After the last act: start over while a wait lasts, stand and breathe, or hold the last picture. */
  then: 'repeat' | 'breathe' | 'hold';
}

/** What to show at a step of a moment. `rest` is a still pose, for BREATH_REST_MS. */
export interface MangoStep {
  anim: MangoAnim;
  rest?: true;
}

const times = (count: number, anim: MangoAnim): MangoAnim[] => Array<MangoAnim>(count).fill(anim);

// About 4 seconds of each. Foot tapping comes last, so only a slow reply gets to it.
const THINKING = [...times(4, 'working'), ...times(2, 'search'), ...times(3, 'tapFoot')];
// The plug goes back in, then two small hops.
const PLUG_BACK_IN: MangoAnim[] = ['pushIn', 'standHappy', 'hop', 'standHappy', 'hop', 'standHappy', 'standHappy'];

/** Steps count up from 0 for as long as the moment lasts. */
export function mangoStep({ acts, then }: MangoMoment, step: number): MangoStep {
  if (step < acts.length) return { anim: acts[step] };
  if (then === 'repeat') return { anim: acts[step % acts.length] };
  if (then === 'hold') return { anim: acts[acts.length - 1] };
  return (step - acts.length) % 2 === 0 ? { anim: 'idle', rest: true } : { anim: 'idle' };
}

export function nextLink(link: LinkState, { status, asking }: { status: ConnectionStatus; asking: boolean }): LinkState {
  if (status === 'error' || status === 'disconnected') return 'lost';
  if (status === 'connecting') return link === 'lost' ? 'lost' : 'steady';
  if (link === 'lost') return 'back';
  return asking ? 'steady' : link;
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
  link,
}: {
  status: ConnectionStatus;
  isThinking: boolean;
  messages: readonly ChatMessageUI[];
  rest: RestState;
  link: LinkState;
}): MangoMoment {
  if (status === 'connecting') {
    return link === 'lost'
      ? { key: 'reconnecting', acts: ['plugLook'], then: 'repeat' }
      : { key: 'connecting', acts: ['knock'], then: 'repeat' };
  }
  // A failed socket reports an error and then closes: one moment, so Mango does not start over.
  if (status !== 'connected') return { key: 'unplugged', acts: ['plug'], then: 'hold' };
  if (isThinking) return { key: 'thinking', acts: THINKING, then: 'repeat' };
  if (rest === 'asleep') return { key: 'asleep', acts: ['sleep'], then: 'hold' };
  if (rest === 'woken') return { key: 'woken', acts: ['wake'], then: 'breathe' };
  if (link === 'back') return { key: 'back', acts: PLUG_BACK_IN, then: 'breathe' };

  const last = messages[messages.length - 1];
  if (last?.sender === 'bot' && last.isComplete) return { key: `resolved-${last.id}`, acts: ['cheer'], then: 'breathe' };
  if (!messages.some((message) => message.sender === 'user')) return { key: 'hello', acts: ['wave'], then: 'breathe' };
  return { key: `listening-${last.id}`, acts: ['idle'], then: 'breathe' };
}
