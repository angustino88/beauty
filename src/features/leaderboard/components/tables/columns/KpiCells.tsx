import { Avatar } from 'antd';
import { getAvatarUrl } from '@/shared/utils/avatar';
import styles from './KpiCells.module.css';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * A figure with an inline data bar under it, so magnitudes compare down the column at a glance.
 * `bar` is the fill 0–1 (a rate, or a value against the column maximum); omit it for no bar.
 */
export function Metric({ value, bar }: { value: string; bar?: number | null }) {
  return (
    <span className={styles.metric}>
      <span className={styles.metricValue}>{value}</span>
      {bar !== undefined && (
        <span className={styles.track} aria-hidden>
          {bar != null && <span className={styles.fill} style={{ width: `${clamp01(bar) * 100}%` }} />}
        </span>
      )}
    </span>
  );
}

/** The 0–100 score with a ring that fills to the score. */
export function ScoreValue({ score }: { score: number | null }) {
  if (score == null) {
    return <span className={styles.scoreNone} title="Not enough activity in the period for a score">—</span>;
  }
  const r = 17;
  const c = 2 * Math.PI * r;
  return (
    <span className={styles.score} title={`Score ${score} of 100`}>
      <svg width="42" height="42" viewBox="0 0 42 42" aria-hidden>
        <circle cx="21" cy="21" r={r} className={styles.ringTrack} />
        <circle
          cx="21" cy="21" r={r}
          className={styles.ringFill}
          strokeDasharray={`${(clamp01(score / 100) * c).toFixed(2)} ${c.toFixed(2)}`}
          transform="rotate(-90 21 21)"
        />
      </svg>
      <span className={styles.scoreValue}>{score}</span>
    </span>
  );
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
