import { Switch } from 'antd';
import { PixelBuddy } from './PixelBuddy';
import { setPixelBuddyEnabled } from './buddyPrefs';
import { usePixelBuddyEnabled } from './usePixelBuddyEnabled';
import styles from './PixelBuddySetting.module.css';

/** On/off row for the mango, shown in the Header theme panel next to the animation switch. */
export function PixelBuddySetting() {
  const enabled = usePixelBuddyEnabled();
  return (
    <div className={styles.row}>
      <PixelBuddy anim={enabled ? 'idle' : 'sleep'} size={32} still />
      <div className={styles.label}>
        <span className={styles.title}>Pixel buddy</span>
        <span className={styles.hint}>
          {enabled ? 'Shows the mango in the corner, empty lists and error pages' : 'The mango is hidden'}
        </span>
      </div>
      <Switch
        size="small"
        checked={enabled}
        aria-label="Show the Lab Mango pixel buddy"
        onChange={(checked) => setPixelBuddyEnabled(checked)}
      />
    </div>
  );
}
