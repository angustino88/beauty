import { memo, useMemo } from 'react';
import { PixelCanvas, type PixelLayer } from './PixelCanvas';
import { SCENE_HEIGHT, SCENE_WIDTH, type SceneName } from './mangoTypes';
import { usePlayback } from './usePlayback';
import { getBackgroundRuns, getFrameRuns, getOverlayRuns, useMangoData } from './useMangoData';
import { useIsDarkTheme } from './useIsDarkTheme';
import styles from './PixelBuddy.module.css';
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
  onDone?: () => void;
  className?: string;
}

/**
 * A pixel scene with the mango acting it out: the intro plays once, then the loop repeats.
 * With reduced motion it shows the scene's final picture and never animates.
 */
export const PixelScene = memo(function PixelScene({ scene, scale = 2, once = false, onDone, className }: PixelSceneProps) {
  const data = useMangoData();
  const reducedMotion = usePrefersReducedMotion();
  const dark = useIsDarkTheme();
  const definition = data?.scenes[scene];
  const durations = useMemo(() => definition?.steps.map((step) => step[3]) ?? null, [definition]);
  const index = usePlayback({
    key: scene,
    durations,
    loopStart: definition?.loopStart,
    once,
    still: reducedMotion,
    onDone,
  });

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
