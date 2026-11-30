import { EnvironmentOutlined } from '@ant-design/icons';
import { toPercent } from '../../formatters';
import styles from './AccessBreakdown.module.css';

interface Props {
  office: number | null;
  home: number | null;
  unknown: number | null;
}

/** Office / home / unknown split of a member's sessions, in the profile's metric-card style. */
export function AccessBreakdown({ office, home, unknown }: Props) {
  const parts = [
    { key: 'office', label: 'Office', value: office ?? 0, className: styles.office },
    { key: 'home', label: 'Home', value: home ?? 0, className: styles.home },
    { key: 'unknown', label: 'Unknown', value: unknown ?? 0, className: styles.unknown },
  ];
  const empty = office == null && home == null && unknown == null;
  return (
    <div className={styles.container}>
      <div className={styles.icon}><EnvironmentOutlined /></div>
      <div className={styles.content}>
        <div className={styles.label}>Access Location</div>
        {empty ? <div className={styles.empty}>—</div> : (
          <>
            <div className={styles.bar} role="img" aria-label={parts.map((p) => `${p.label} ${toPercent(p.value, 0)}`).join(', ')}>
              {parts.map((p) => p.value > 0 && <span key={p.key} className={p.className} style={{ width: `${p.value * 100}%` }} />)}
            </div>
            <div className={styles.legend}>
              {parts.map((p) => (
                <span key={p.key} className={styles.item}>
                  <span className={`${styles.swatch} ${p.className}`} aria-hidden />
                  {p.label} <strong>{toPercent(p.value, 0)}</strong>
                </span>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
