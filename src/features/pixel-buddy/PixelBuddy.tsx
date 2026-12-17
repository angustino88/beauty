import { memo, useMemo } from 'react';
import { POSES, SPRITE_SIZE, toRuns, type BuddyPose } from './sprite';
import styles from './PixelBuddy.module.css';

export interface PixelBuddyProps {
  pose?: BuddyPose;
  /** Rendered width and height in CSS pixels. Multiples of 32 keep every pixel the same size. */
  size?: number;
  className?: string;
}

/** Pip, drawn as crisp SVG pixels. Always decorative: callers label the control around it. */
export const PixelBuddy = memo(function PixelBuddy({ pose = 'idle', size = 48, className }: PixelBuddyProps) {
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
      <BuddyPixels pose={pose} />
    </svg>
  );
});

/** Pip's pixels as SVG rects, for use inside another SVG (the scenes place Pip this way). */
export const BuddyPixels = memo(function BuddyPixels({ pose }: { pose: BuddyPose }) {
  const runs = useMemo(() => toRuns(POSES[pose]), [pose]);
  return (
    <>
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
    </>
  );
});
