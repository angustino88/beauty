import { memo, useEffect, useMemo } from 'react';
import type { SeasonId } from '@/shared/season';
import { PixelCanvas } from './PixelCanvas';
import { SPRITE_SIZE, type MangoAnim } from './mangoTypes';
import { usePlayback } from './usePlayback';
import { getFrameRuns, useMangoData } from './useMangoData';
import { usePageVisible } from './usePageVisible';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

/** Room above the sprite for hops and the leaf, so a jump is never cut off. */
const HEADROOM = 3;

export interface PixelBuddyProps {
  anim?: MangoAnim;
  /** Width in CSS pixels; rounded to a multiple of 32 so every art pixel is the same size. */
  size?: number;
  /** Play once and stop on the last frame, then call onDone. Loops otherwise. */
  once?: boolean;
  onDone?: () => void;
  /** Holds the first frame. Reduced motion always holds it. */
  still?: boolean;
  /** Dresses Mango for a season. */
  outfit?: SeasonId | null;
  className?: string;
}

/** Lab Mango, the pixel mascot, playing one animation. Decorative: label the control around it. */
export const PixelBuddy = memo(function PixelBuddy({
  anim = 'idle',
  size = 64,
  once = false,
  onDone,
  still = false,
  outfit = null,
  className,
}: PixelBuddyProps) {
  const data = useMangoData();
  const reducedMotion = usePrefersReducedMotion();
  const visible = usePageVisible();
  const frames = data?.anims[anim]?.frames;
  const durations = useMemo(() => frames?.map((frame) => frame[1]) ?? null, [frames]);
  const holding = still || reducedMotion;
  const { index } = usePlayback({
    key: anim,
    durations,
    maxLoops: once ? 0 : Infinity,
    paused: holding || !visible,
    onDone,
  });

  // A one-shot shown as a still picture still has to end, so the caller can move on.
  useEffect(() => {
    if (!holding || !once || !onDone) return;
    const handle = window.setTimeout(onDone, 1500);
    return () => window.clearTimeout(handle);
  }, [holding, once, onDone]);

  const layers = useMemo(() => {
    const frame = frames?.[index];
    if (!data || !frame) return [];
    return [{ runs: getFrameRuns(data, frame[0], outfit), dy: HEADROOM + frame[2] }];
  }, [data, frames, index, outfit]);

  const scale = Math.max(1, Math.round(size / SPRITE_SIZE));
  return (
    <PixelCanvas
      width={SPRITE_SIZE}
      height={SPRITE_SIZE + HEADROOM}
      scale={scale}
      layers={layers}
      className={className}
    />
  );
});
