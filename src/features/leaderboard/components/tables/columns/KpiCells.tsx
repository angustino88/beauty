import { UserAvatar } from '@/shared/components/UserAvatar';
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

export function MemberCell({ name, username, avatar }: { name: string; username: string; avatar: string | null }) {
  return (
    <span className={styles.member}>
      <UserAvatar size={34} username={username} displayName={name} avatarUrl={avatar} className={styles.memberAvatar} />
      <span className={styles.memberText}>
        <span className={styles.memberName}>{name}</span>
        {username !== name && <span className={styles.memberSub}>{username}</span>}
      </span>
    </span>
  );
}
