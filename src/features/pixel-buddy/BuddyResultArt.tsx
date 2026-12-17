import { PixelScene } from './PixelScene';
import type { SceneName } from './mangoTypes';
import styles from './BuddyResultArt.module.css';

interface BuddyResultArtProps {
  scene: SceneName;
  /** A short aside under the picture. The page's own title and text still carry the message. */
  caption?: string;
}

/** A pixel scene with the mango in place of the stock illustration on error pages (404, 403, 500). */
export function BuddyResultArt({ scene, caption }: BuddyResultArtProps) {
  return (
    <div className={styles.art}>
      <PixelScene scene={scene} scale={4} />
      {caption ? <span className={styles.caption}>{caption}</span> : null}
    </div>
  );
}
