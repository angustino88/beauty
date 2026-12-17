import { PixelBuddy } from './PixelBuddy';
import type { BuddyPose } from './sprite';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';
import styles from './BuddyResultArt.module.css';

interface BuddyResultArtProps {
  pose: BuddyPose;
  /** A short aside from Pip under the sprite. The page's own title and text still carry the message. */
  caption?: string;
}

/** Pip in place of the stock illustration on error pages (404, 403, 500). */
export function BuddyResultArt({ pose, caption }: BuddyResultArtProps) {
  const reducedMotion = usePrefersReducedMotion();
  return (
    <div className={styles.art}>
      <PixelBuddy pose={pose} size={112} className={reducedMotion ? undefined : styles.float} />
      <span className={styles.shadow} aria-hidden="true" />
      {caption ? <span className={styles.caption}>{caption}</span> : null}
    </div>
  );
}
