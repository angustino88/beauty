import { Avatar } from 'antd';
import { getAvatarUrl } from '@/shared/utils/avatar';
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
