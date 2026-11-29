import { Avatar } from 'antd';
import { getAvatarUrl } from '@/shared/utils/avatar';
import { toPercent } from '../../../formatters';
import type { AccessLocation } from '../../../types';
import styles from './KpiCells.module.css';

/** A figure with an optional muted second line (the count or target behind it). */
export function Metric({ value, sub }: { value: string; sub?: string }) {
  return (
    <span className={styles.metric}>
      <span className={styles.metricValue}>{value}</span>
      {sub && <span className={styles.metricSub}>{sub}</span>}
    </span>
  );
}

export function ScoreValue({ score }: { score: number | null }) {
  return score == null
    ? <span className={styles.scoreNone} title="Not enough activity in the period for a score">—</span>
    : <span className={styles.score}>{score}</span>;
}

function initials(name: string): string {
  return name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';
}

export function MemberCell({ name, username, avatar }: { name: string; username: string; avatar: string | null }) {
  const src = getAvatarUrl(avatar, username) ?? undefined;
  return (
    <span className={styles.member}>
      <Avatar size={32} src={src} className={styles.memberAvatar}>{initials(name)}</Avatar>
      <span className={styles.memberText}>
        <span className={styles.memberName}>{name}</span>
        {username !== name && <span className={styles.metricSub}>{username}</span>}
      </span>
    </span>
  );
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
  if (office == null && home == null && unknown == null) return <span className={styles.scoreNone}>—</span>;
  const parts = [
    { key: 'office', label: 'Office', value: office ?? 0, className: styles.office },
    { key: 'home', label: 'Home', value: home ?? 0, className: styles.home },
    { key: 'unknown', label: 'Unknown', value: unknown ?? 0, className: styles.unknown },
  ];
  const share = main === 'office' ? office : main === 'home' ? home : unknown;
  return (
    <span
      className={styles.access}
      title={parts.map((p) => `${p.label} ${toPercent(p.value, 0)}`).join(' · ')}
    >
      <span className={styles.accessLabel}>
        <span className={`${styles.swatch} ${styles[main]}`} aria-hidden />
        {LOCATION_LABEL[main]} <span className={styles.metricSub}>{toPercent(share, 0)}</span>
      </span>
      <span className={styles.accessBar} aria-hidden>
        {parts.map((p) => p.value > 0 && (
          <span key={p.key} className={p.className} style={{ width: `${p.value * 100}%` }} />
        ))}
      </span>
    </span>
  );
}
