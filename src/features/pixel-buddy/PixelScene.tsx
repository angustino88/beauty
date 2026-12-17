import { memo, useMemo } from 'react';
import { BuddyPixels } from './PixelBuddy';
import { SCENES, SCENE_HEIGHT, SCENE_PALETTE, SCENE_WIDTH, type SceneName } from './scenes';
import { toRuns, type BuddyPose } from './sprite';
import buddyStyles from './PixelBuddy.module.css';
import styles from './PixelScene.module.css';

export interface PixelSceneProps {
  scene: SceneName;
  /** Size of one art pixel in CSS pixels. The scene is 80 × 44 art pixels. */
  scale?: number;
  /** Overrides the pose the scene gives Pip. */
  pose?: BuddyPose;
  className?: string;
}

/** A small pixel-art illustration (lab bench, server rack, locked door, empty box) with Pip in it. */
export const PixelScene = memo(function PixelScene({ scene, scale = 2, pose, className }: PixelSceneProps) {
  const definition = SCENES[scene];
  const runs = useMemo(() => toRuns(definition.rows, SCENE_PALETTE), [definition]);
  return (
    <svg
      className={[styles.scene, buddyStyles.palette, className].filter(Boolean).join(' ')}
      width={SCENE_WIDTH * scale}
      height={SCENE_HEIGHT * scale}
      viewBox={`0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      data-scene={scene}
    >
      {runs.map((run) => (
        <rect
          key={`${run.x}-${run.y}`}
          x={run.x}
          y={run.y}
          width={run.width}
          height={1}
          style={{ fill: `var(--ps-${run.color})` }}
        />
      ))}
      <g transform={`translate(${definition.pip.x} ${definition.pip.y})`}>
        <BuddyPixels pose={pose ?? definition.pip.pose} />
      </g>
    </svg>
  );
});
