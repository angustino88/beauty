import { Tooltip } from '@/components/ui/controls';
import { UserAvatar } from './UserAvatar';

export interface UserChipProps {
  username?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  /** Text in the chip; defaults to the display name, else the username. */
  label?: string | null;
  /** Hover text; defaults to the display name when the chip shows something else. */
  tooltip?: string | null;
}

/** A person in a table cell: their avatar and name in a soft pill. */
export function UserChip({ username, displayName, avatarUrl, label, tooltip }: UserChipProps) {
  const name = (displayName ?? '').trim();
  const user = (username ?? '').trim();
  const text = (label ?? '').trim() || name || user;
  if (!text) return null;
  const hover = tooltip ?? (name && name !== text ? name : null);

  return (
    <Tooltip placement="right" title={hover || null}>
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          maxWidth: '100%',
          padding: '2px 10px 2px 3px',
          color: 'var(--lm-text-secondary)',
          fontSize: 'var(--lm-text-xs)',
          fontWeight: 500,
          lineHeight: '20px',
          background: 'var(--lm-surface-muted)',
          borderRadius: 999,
        }}
      >
        <UserAvatar size={20} username={user || undefined} displayName={name || text} avatarUrl={user ? avatarUrl : null} />
        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{text}</span>
      </span>
    </Tooltip>
  );
}

export default UserChip;
