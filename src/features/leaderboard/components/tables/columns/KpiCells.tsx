import { Tooltip } from 'antd';
import { toPercent } from '../../../formatters';
import { scoreTone, type KpiTone } from '../../../scorecard';
import type { AccessLocation } from '../../../types';
import styles from './KpiCells.module.css';

const TONE_CLASS: Record<KpiTone, string> = {
  met: styles.met,
  near: styles.near,
  below: styles.below,
  none: styles.none,
};

const TONE_LABEL: Record<KpiTone, string> = {
  met: 'On target',
  near: 'Near target',
  below: 'Below target',
  none: 'Not applicable',
};

/** A KPI figure coloured by its status against the target; the status is also in the tooltip. */
export function KpiValue({ text, tone, hint }: { text: string; tone: KpiTone; hint?: string }) {
  const title = tone === 'none' ? (hint ?? TONE_LABEL.none) : hint ? `${TONE_LABEL[tone]} · ${hint}` : TONE_LABEL[tone];
  return (
    <Tooltip title={title}>
      <span className={`${styles.value} ${TONE_CLASS[tone]}`}>
        {tone !== 'none' && <span className={styles.dot} aria-hidden />}
        {text}
      </span>
    </Tooltip>
  );
}

export function ScoreValue({ score }: { score: number | null }) {
  const tone = scoreTone(score);
  if (score == null) {
    return (
      <Tooltip title="Insufficient data in the period for a score">
        <span className={`${styles.score} ${styles.none}`}>—</span>
      </Tooltip>
    );
  }
  return <span className={`${styles.score} ${TONE_CLASS[tone]}`}>{score}</span>;
}

const LOCATION_LABEL: Record<AccessLocation, string> = { office: 'Office', home: 'Home', unknown: 'Unknown' };

interface AccessMixProps {
  main: AccessLocation;
  office: number | null;
  home: number | null;
  unknown: number | null;
}

/** Main origin of the member's sessions, with the office / home / unknown split as a bar. */
export function AccessMix({ main, office, home, unknown }: AccessMixProps) {
  if (office == null && home == null && unknown == null) return <span className={styles.none}>—</span>;
  const parts = [
    { key: 'office', value: office ?? 0, className: styles.office },
    { key: 'home', value: home ?? 0, className: styles.home },
    { key: 'unknown', value: unknown ?? 0, className: styles.unknown },
  ];
  const share = main === 'office' ? office : main === 'home' ? home : unknown;
  return (
    <Tooltip
      title={`Office ${toPercent(office, 0)} · Home ${toPercent(home, 0)} · Unknown ${toPercent(unknown, 0)} of sessions`}
    >
      <span className={styles.access}>
        <span className={styles.accessLabel}>
          {LOCATION_LABEL[main]} <span className={styles.accessShare}>{toPercent(share, 0)}</span>
        </span>
        <span className={styles.accessBar} aria-hidden>
          {parts.map((p) => p.value > 0 && (
            <span key={p.key} className={p.className} style={{ width: `${p.value * 100}%` }} />
          ))}
        </span>
      </span>
    </Tooltip>
  );
}
