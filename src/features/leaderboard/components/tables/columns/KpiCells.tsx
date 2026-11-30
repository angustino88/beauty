import { Avatar } from 'antd';
import { getAvatarUrl } from '@/shared/utils/avatar';
import styles from './KpiCells.module.css';

/** A single right-aligned figure. */
export function Metric({ value }: { value: string }) {
  return <span className={styles.metricValue}>{value}</span>;
}

/** The 0–100 score as a compact pill. */
export function ScoreValue({ score }: { score: number | null }) {
  return score == null
    ? <span className={styles.scoreNone} title="Not enough activity in the period for a score">—</span>
    : <span className={styles.score}>{score}</span>;
}

/** Rank number; the top three get a filled badge. */
export function RankBadge({ rank }: { rank: number }) {
  const top = rank >= 1 && rank <= 3 ? styles[`rank${rank}`] : '';
  return <span className={`${styles.rank} ${top}`}>{rank}</span>;
}

function initials(name: string): string {
  return name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';
}

export function MemberCell({ name, username, avatar }: { name: string; username: string; avatar: string | null }) {
  const src = getAvatarUrl(avatar, username) ?? undefined;
  return (
    <span className={styles.member}>
      <Avatar size={34} src={src} className={styles.memberAvatar}>{initials(name)}</Avatar>
      <span className={styles.memberText}>
        <span className={styles.memberName}>{name}</span>
        {username !== name && <span className={styles.memberSub}>{username}</span>}
      </span>
    </span>
  );
}
