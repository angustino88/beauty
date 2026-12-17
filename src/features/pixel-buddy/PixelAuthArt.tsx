import { PixelScene } from './PixelScene';
import type { SceneName } from './scenes';
import { usePixelBuddyEnabled } from './usePixelBuddyEnabled';
import styles from './PixelAuthArt.module.css';

/** Pip's scene for the sign-in card. Renders nothing when the user has switched the pixel buddy off. */
export function PixelAuthArt({ scene = 'signIn' }: { scene?: SceneName }) {
  const showBuddy = usePixelBuddyEnabled();
  if (!showBuddy) return null;
  return <PixelScene scene={scene} scale={3} className={styles.art} />;
}
