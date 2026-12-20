import { Avatar, Skeleton } from '@/components/ui/controls';
import { DesktopOutlined } from '@/shared/icons';
import { UserAvatar } from '@/shared/components/UserAvatar';
import type { RankedPersonaItem, RankedLabItem } from '../../types';
import styles from './LeaderboardPodium.module.css';

type PodiumItem = RankedPersonaItem | RankedLabItem;

interface LeaderboardPodiumProps {
  items: PodiumItem[];
  type: 'persona' | 'lab';
  loading: boolean;
}

const AVATAR_SIZES: Record<number, number> = { 1: 96, 2: 72, 3: 72 };
const PEDESTAL_HEIGHTS: Record<number, number> = { 1: 132, 2: 108, 3: 92 };

function PodiumSlot({ item, type }: { item: PodiumItem; type: 'persona' | 'lab' }) {
  const rank = item.rank;
  const isFirst = rank === 1;
  const name = type === 'persona'
    ? (item as RankedPersonaItem).display_name || (item as RankedPersonaItem).username
    : (item as RankedLabItem).lab_name;
  const subtitle = type === 'lab' ? (item as RankedLabItem).computer_name : (item as RankedPersonaItem).username;

  const labImage = type === 'lab' ? (item as RankedLabItem).image : null;
  const labSrc = typeof labImage === 'string' && labImage.trim() ? labImage : undefined;
  const hasScore = item.score !== null && item.score !== undefined;

  return (
    <div data-rank={rank} className={[styles.slot, isFirst ? styles.slotFirst : styles.slotRunnerUp].join(' ')}>
      {type === 'persona' ? (
        <UserAvatar
          shape="square"
          size={AVATAR_SIZES[rank] ?? 72}
          username={(item as RankedPersonaItem).username}
          displayName={name}
          avatarUrl={(item as RankedPersonaItem).avatar}
          className={styles.avatar}
        />
      ) : (
        <Avatar
          shape="square"
          size={AVATAR_SIZES[rank] ?? 72}
          src={labSrc}
          icon={!labSrc ? <DesktopOutlined /> : undefined}
          className={`${styles.avatar} ${styles.labAvatar}`}
        />
      )}
      <div className={styles.name} title={name ?? undefined}>{name}</div>
      {subtitle && subtitle !== name && <div className={styles.sub} title={subtitle ?? undefined}>{subtitle}</div>}
      <div className={styles.pedestal} style={{ minHeight: PEDESTAL_HEIGHTS[rank] ?? 92 }}>
        <span className={styles.place} aria-label={`Rank ${rank}`}>{rank}</span>
        <span className={styles.score}>{hasScore ? item.score : '—'}</span>
        <span className={styles.scoreLabel}>{hasScore ? 'Score' : 'No score yet'}</span>
      </div>
    </div>
  );
}

export function LeaderboardPodium({ items, type, loading }: LeaderboardPodiumProps) {
  if (loading) {
    return (
      <div className={styles.loading}>
        <Skeleton.Button active style={{ width: 120, height: 108, borderRadius: '14px 14px 0 0' }} />
        <Skeleton.Button active style={{ width: 140, height: 132, borderRadius: '14px 14px 0 0' }} />
        <Skeleton.Button active style={{ width: 120, height: 92, borderRadius: '14px 14px 0 0' }} />
      </div>
    );
  }

  const top3 = items.slice(0, 3);
  // Podium order: 2nd place left, 1st place center, 3rd place right.
  const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean);
  if (podiumOrder.length === 0) return null;

  return (
    <div className={styles.stage} aria-label="Top ranked">
      {podiumOrder.map((item) => (
        <PodiumSlot key={`${item.id}-${item.rank}`} item={item} type={type} />
      ))}
    </div>
  );
}
