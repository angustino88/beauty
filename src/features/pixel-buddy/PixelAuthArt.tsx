import { PixelScene } from './PixelScene';
import type { SceneName } from './mangoTypes';
import styles from './PixelAuthArt.module.css';

/** The mango's scene for the sign-in card (walks to the door), or the locked door when sign-in fails. */
export function PixelAuthArt({ scene = 'signIn' }: { scene?: SceneName }) {
  return <PixelScene scene={scene} scale={3} className={styles.art} />;
}
