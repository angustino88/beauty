import { useMemo, useState, type ReactNode } from 'react';
import { Avatar, Tooltip } from 'antd';
import {
  Building2,
  Cpu,
  KeyRound,
  Layers,
  LayoutGrid,
  Package,
} from 'lucide-react';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { getAvatarUrl } from '@/shared/utils/avatar';
import { userLabel } from '@/shared/utils/userRef';
import { useGetAuditUserAvatarQuery } from '../api';
import type { AuditResult, AuditableResourceType } from '../types';
import {
  auditResultTone,
  formatAuditResultLabel,
  normalizeAuditResourceType,
} from '../utils/auditPresentation';
import styles from '../pages/ResourceAuditPage.module.css';

const RESOURCE_LABEL: Record<AuditableResourceType | 'unknown', string> = {
  equipment: 'Equipment',
  bench: 'Bench',
  station: 'Station',
  room: 'Room',
  license: 'License',
  unknown: 'Resource',
};

const RESOURCE_TONE_CLASS: Record<AuditableResourceType | 'unknown', string> = {
  equipment: styles.resTypeEquipment,
  bench: styles.resTypeBench,
  station: styles.resTypeStation,
  room: styles.resTypeRoom,
  license: styles.resTypeLicense,
  unknown: styles.resTypeUnknown,
};

const AVATAR_TONES = ['primary', 'info', 'success', 'warning', 'reserved', 'danger', 'neutral'] as const;

function getInitials(displayName?: string | null, username?: string | null): string {
  const name = (displayName || username || '').trim();
  if (!name) return '?';
  const parts = name.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  if (parts.length === 1 && parts[0].length >= 2) return parts[0].slice(0, 2).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function toneForSeed(seed: string): (typeof AVATAR_TONES)[number] {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

function renderTypeIcon(type: AuditableResourceType | 'unknown', size: number): ReactNode {
  switch (type) {
    case 'equipment':
      return <Cpu size={size} aria-hidden="true" />;
    case 'bench':
      return <Layers size={size} aria-hidden="true" />;
    case 'station':
      return <LayoutGrid size={size} aria-hidden="true" />;
    case 'room':
      return <Building2 size={size} aria-hidden="true" />;
    case 'license':
      return <KeyRound size={size} aria-hidden="true" />;
    default:
      return <Package size={size} aria-hidden="true" />;
  }
}

export function AuditResourceIconTile({
  type,
  size = 18,
}: {
  type?: string | null;
  size?: number;
}) {
  const normalized = normalizeAuditResourceType(type);
  return (
    <span className={`${styles.targetIconTile} ${RESOURCE_TONE_CLASS[normalized]}`}>
      {renderTypeIcon(normalized, size)}
    </span>
  );
}

export function AuditResourceBadge({
  type,
  compact = false,
  fixedWidth = false,
}: {
  type?: string | null;
  compact?: boolean;
  /** Fixed width aligns adjacent resource names cleanly across table rows. */
  fixedWidth?: boolean;
}) {
  const normalized = normalizeAuditResourceType(type);
  return (
    <span
      className={[
        styles.resourceTypeBadge,
        RESOURCE_TONE_CLASS[normalized],
        compact ? styles.resourceTypeBadgeCompact : '',
        fixedWidth ? styles.resourceTypeBadgeFixed : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {renderTypeIcon(normalized, compact ? 11 : 12)}
      <span>{RESOURCE_LABEL[normalized]}</span>
    </span>
  );
}

export function AuditResultBadge({
  result,
  label,
  compact = false,
}: {
  result?: AuditResult | string | null;
  label?: string | null;
  compact?: boolean;
}) {
  const text = formatAuditResultLabel(result, label);
  return (
    <StatusBadge
      fit
      tone={auditResultTone(result)}
      label={text}
      className={compact ? styles.compactStatusBadge : undefined}
    />
  );
}

export interface AuditUserLike {
  id?: number;
  username?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
}

/**
 * Renders a user's avatar + display name for the Auditor column, Owner field, and Prior Audits.
 * Fetches the user's avatar via /api/users?username=..., falls back to Lab Mango's Bottts avatar,
 * and falls back cleanly to theme-token initials when offline or image loading fails.
 */
export function AuditUserCell({
  user,
  size = 24,
  emptyLabel = '—',
  showName = true,
}: {
  user?: AuditUserLike | null;
  size?: number;
  emptyLabel?: string;
  showName?: boolean;
}) {
  const username = (user?.username ?? '').trim();
  const displayName = userLabel(user) || username;
  const directAvatar = user?.avatar_url ?? null;

  const { data: fetchedAvatar } = useGetAuditUserAvatarQuery(username, {
    skip: !username || Boolean(directAvatar),
  });

  const resolvedSrc = useMemo(
    () => getAvatarUrl(directAvatar ?? fetchedAvatar ?? null, username || displayName),
    [directAvatar, displayName, fetchedAvatar, username],
  );
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const activeSrc = resolvedSrc && failedSrc !== resolvedSrc ? resolvedSrc : undefined;

  const initials = useMemo(
    () => getInitials(user?.display_name, user?.username),
    [user?.display_name, user?.username],
  );
  const tone = useMemo(
    () => toneForSeed(username || displayName || 'user'),
    [displayName, username],
  );

  if (!displayName) {
    return <span style={{ color: 'var(--lm-text-tertiary)' }}>{emptyLabel}</span>;
  }

  const avatar = (
    <Avatar
      size={size}
      src={activeSrc}
      onError={() => {
        if (resolvedSrc) setFailedSrc(resolvedSrc);
        return false;
      }}
      style={{
        flexShrink: 0,
        backgroundColor: activeSrc ? 'var(--lm-surface-muted)' : `var(--lm-${tone}-bg)`,
        color: `var(--lm-${tone}-fg)`,
        border: `1px solid var(--lm-${tone}-border)`,
        fontSize: Math.max(10, Math.round(size * 0.44)),
        fontWeight: 600,
        lineHeight: 1,
      }}
    >
      {initials}
    </Avatar>
  );

  if (!showName) {
    return <Tooltip title={displayName}>{avatar}</Tooltip>;
  }

  return (
    <span className={styles.userCell} title={username && username !== displayName ? `${displayName} (${username})` : displayName}>
      {avatar}
      <span className={styles.userCellName}>{displayName}</span>
    </span>
  );
}
