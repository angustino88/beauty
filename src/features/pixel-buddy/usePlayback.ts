import { useEffect, useRef, useState } from 'react';
import { advance, type PlaybackPosition } from './mangoTypes';

interface PlaybackOptions {
  /** Changing the key starts again from the first step. */
  key: string;
  /** How long each step shows, in ms. Null while the art is loading. */
  durations: readonly number[] | null;
  /** Where playback continues after the last step. */
  loopStart?: number;
  /**
   * How many times the loop part plays before the picture settles on its last step. Endless
   * motion pulls the eye away from the page, so scenes act out the moment and then hold still.
   * Infinity loops for good; 0 plays once (and then calls onDone).
   */
  maxLoops?: number;
  /** Hold the current step without timers (background tab, reduced motion). */
  paused?: boolean;
  onDone?: () => void;
}

/** Steps through timed frames with one timer at a time. Returns the step to show. */
export function usePlayback({ key, durations, loopStart = 0, maxLoops = Infinity, paused = false, onDone }: PlaybackOptions): PlaybackPosition {
  const [state, setState] = useState<{ key: string; position: PlaybackPosition }>({
    key,
    position: { index: 0, loops: 0, done: false },
  });
  const position = state.key === key ? state.position : { index: 0, loops: 0, done: false };
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  });

  const length = durations?.length ?? 0;
  const { index, loops, done } = position;

  useEffect(() => {
    if (!durations || !length || paused || done) return;
    const handle = window.setTimeout(() => {
      const next = advance({ index, loops, done }, length, Math.min(loopStart, length - 1), maxLoops);
      setState({ key, position: next });
      if (next.done) onDoneRef.current?.();
    }, durations[index] ?? 200);
    return () => window.clearTimeout(handle);
  }, [durations, length, paused, done, index, loops, key, loopStart, maxLoops]);

  return position;
}
