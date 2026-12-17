import { useEffect, useRef, useState } from 'react';
import { nextStep } from './mangoTypes';

interface PlaybackOptions {
  /** Changing the key starts again from the first step. */
  key: string;
  /** How long each step shows, in ms. Null while the art is loading. */
  durations: readonly number[] | null;
  /** Where playback continues after the last step. */
  loopStart?: number;
  /** Stop on the last step instead of looping, then call onDone. */
  once?: boolean;
  /** Hold one step and never schedule a timer (reduced motion). */
  still?: boolean;
  onDone?: () => void;
}

/** Steps through timed frames with one timer at a time. Returns the index to show. */
export function usePlayback({ key, durations, loopStart = 0, once = false, still = false, onDone }: PlaybackOptions): number {
  const [state, setState] = useState({ key, index: 0 });
  const index = state.key === key ? state.index : 0;
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  });

  const length = durations?.length ?? 0;
  const atEnd = once && index >= length - 1;

  useEffect(() => {
    if (!durations || !length) return;
    if (still) {
      // A held picture still ends a one-shot, a moment later, so callers can move on.
      if (!once) return;
      const handle = window.setTimeout(() => onDoneRef.current?.(), 2500);
      return () => window.clearTimeout(handle);
    }
    if (atEnd) {
      const handle = window.setTimeout(() => onDoneRef.current?.(), durations[index] ?? 0);
      return () => window.clearTimeout(handle);
    }
    const handle = window.setTimeout(() => {
      setState({ key, index: nextStep(index, length, Math.min(loopStart, length - 1), once) });
    }, durations[index] ?? 200);
    return () => window.clearTimeout(handle);
  }, [durations, length, still, atEnd, index, key, loopStart, once]);

  return index;
}
