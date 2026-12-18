import { Switch } from 'antd';
import { PixelBuddy } from './PixelBuddy';
import { setCornerBuddyEnabled, setPixelBuddyEnabled } from './buddyPrefs';
import { useCornerBuddyEnabled, usePixelBuddyEnabled } from './usePixelBuddyEnabled';
import styles from './PixelBuddySetting.module.css';

/** The mascot switches, shown in the Header theme panel next to the animation switch. */
export function PixelBuddySetting() {
  const enabled = usePixelBuddyEnabled();
  const corner = useCornerBuddyEnabled();
  return (
    <>
      <div className={styles.row}>
        <PixelBuddy anim={enabled ? 'idle' : 'sleep'} size={32} still />
        <div className={styles.label}>
          <span className={styles.title}>Pixel mascot</span>
          <span className={styles.hint}>
            {enabled ? 'Lab Mango on error pages, sign-in and when offline' : 'Plain pictures instead of the mango'}
          </span>
        </div>
        <Switch
          size="small"
          checked={enabled}
          aria-label="Show the Lab Mango pixel mascot"
          onChange={(checked) => setPixelBuddyEnabled(checked)}
        />
      </div>
      <div className={styles.row}>
        <span className={styles.spacer} aria-hidden="true" />
        <div className={styles.label}>
          <span className={styles.title}>Corner buddy</span>
          <span className={styles.hint}>Waves when clicked, cheers when something is saved</span>
        </div>
        <Switch
          size="small"
          checked={corner}
          disabled={!enabled}
          aria-label="Show the Lab Mango corner buddy"
          onChange={(checked) => setCornerBuddyEnabled(checked)}
        />
      </div>
    </>
  );
}
