import { Switch } from 'antd';
import { PixelBuddy } from './PixelBuddy';
import { setPixelBuddyEnabled } from './buddyPrefs';
import { usePixelBuddyEnabled } from './usePixelBuddyEnabled';
import styles from './PixelBuddySetting.module.css';

/** On/off row for Pip, shown in the Header theme panel next to the animation switch. */
export function PixelBuddySetting() {
  const enabled = usePixelBuddyEnabled();
  return (
    <div className={styles.row}>
      <PixelBuddy pose={enabled ? 'idle' : 'sleep'} size={32} />
      <div className={styles.label}>
        <span className={styles.title}>Pixel buddy</span>
        <span className={styles.hint}>
          {enabled ? 'Pip waves from the corner and cheers your wins' : 'Pip is napping'}
        </span>
      </div>
      <Switch
        size="small"
        checked={enabled}
        aria-label="Show Pip, the pixel buddy"
        onChange={(checked) => setPixelBuddyEnabled(checked)}
      />
    </div>
  );
}
