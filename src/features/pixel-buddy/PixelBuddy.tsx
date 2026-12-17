import { memo, useMemo } from 'react';
import { POSES, SPRITE_SIZE, toRuns, type BuddyPose } from './sprite';
import styles from './PixelBuddy.module.css';

export interface PixelBuddyProps {
  pose?: BuddyPose;
  /** Rendered width and height in CSS pixels. Multiples of 16 keep every pixel crisp. */
  size?: number;
  className?: string;
}

/** Pip, drawn as crisp SVG pixels. Always decorative: callers label the control around it. */
export const PixelBuddy = memo(function PixelBuddy({ pose = 'idle', size = 48, className }: PixelBuddyProps) {
  const runs = useMemo(() => toRuns(POSES[pose]), [pose]);
  return (
    <svg
      className={[styles.sprite, className].filter(Boolean).join(' ')}
      width={size}
      height={size}
      viewBox={`0 0 ${SPRITE_SIZE} ${SPRITE_SIZE}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      data-pose={pose}
    >
      {runs.map((run) => (
        <rect
          key={`${run.x}-${run.y}`}
          x={run.x}
          y={run.y}
          width={run.width}
          height={1}
          style={{ fill: `var(--pb-${run.color})` }}
        />
      ))}
    </svg>
  );
});
