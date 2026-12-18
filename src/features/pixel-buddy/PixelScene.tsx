import { memo, useEffect, useMemo } from 'react';
import { PixelCanvas, type PixelLayer } from './PixelCanvas';
import { SCENE_HEIGHT, SCENE_WIDTH, type SceneName } from './mangoTypes';
import { usePlayback } from './usePlayback';
import { getBackgroundRuns, getFrameRuns, getOverlayRuns, useMangoData } from './useMangoData';
import { useIsDarkTheme } from './useIsDarkTheme';
import styles from './PixelBuddy.module.css';
import { usePageVisible } from './usePageVisible';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

/** The floor and glass follow the dark theme; everything else keeps its colour. */
const DARK_SCENE: Readonly<Record<string, string>> = {
  '#ebe7f4': '#2b2d3a',
  '#d6cfe9': '#363847',
  '#f8efd2': '#4a4436',
  '#eeeaf9': '#d9d3ee',
};

export interface PixelSceneProps {
  scene: SceneName;
  /** CSS pixels per art pixel. The scene is 80 × 44 art pixels. */
  scale?: number;
  /** Play the script once and hold the last step, then call onDone. */
  once?: boolean;
  /** How many times the loop part repeats before the scene settles on its last step. */
  maxLoops?: number;
  /**
   * Keep looping for as long as the scene is shown. Only for a state that lasts and is already
   * moving on screen, such as an import with its progress bar; everything else settles.
   */
  repeat?: boolean;
  onDone?: () => void;
  className?: string;
}

/**
 * A pixel scene with the mango acting it out: the intro plays once, the loop repeats a couple of
 * times, then the picture settles and holds still. It pauses in a background tab, and with
 * reduced motion it shows the final picture and never animates.
 */
export const PixelScene = memo(function PixelScene({ scene, scale = 2, once = false, maxLoops = 2, repeat = false, onDone, className }: PixelSceneProps) {
  const data = useMangoData();
  const reducedMotion = usePrefersReducedMotion();
  const dark = useIsDarkTheme();
  const definition = data?.scenes[scene];
  const durations = useMemo(() => definition?.steps.map((step) => step[3]) ?? null, [definition]);
  const visible = usePageVisible();
  const { index } = usePlayback({
    key: scene,
    durations,
    loopStart: definition?.loopStart,
    // A scene without its own intro loops the whole script, entrance included; replaying the
    // walk-in looks odd, so those play once and hold.
    maxLoops: once ? 0 : repeat ? Infinity : !definition?.loopStart ? 0 : maxLoops,
    paused: reducedMotion || !visible,
    onDone,
  });

  // With reduced motion a one-shot shows its last picture, then ends a moment later.
  useEffect(() => {
    if (!reducedMotion || !once || !onDone) return;
    const handle = window.setTimeout(onDone, 2500);
    return () => window.clearTimeout(handle);
  }, [reducedMotion, once, onDone]);

  const layers = useMemo((): PixelLayer[] => {
    if (!data || !definition) return [];
    const step = reducedMotion ? definition.steps[definition.steps.length - 1] : definition.steps[index];
    if (!step) return [];
    const [frame, x, y, , back, front] = step;
    const recolor = dark ? DARK_SCENE : undefined;
    return [
      { runs: getBackgroundRuns(data, definition.bg), recolor },
      { runs: getOverlayRuns(data, back), recolor },
      { runs: getFrameRuns(data, frame), dx: x, dy: y },
      { runs: getOverlayRuns(data, front), recolor },
    ];
  }, [data, definition, index, reducedMotion, dark]);

  return (
    <PixelCanvas
      width={SCENE_WIDTH}
      height={SCENE_HEIGHT}
      scale={scale}
      layers={layers}
      className={[styles.scene, className].filter(Boolean).join(' ')}
    />
  );
});
