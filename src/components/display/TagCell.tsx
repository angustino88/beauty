import { UserChip } from '@/shared/components/UserChip';

interface TagCellProps {
  item: object;
  displayKey: string;
  tooltipKey?: string;
}

/** A person (username in `displayKey`, display name in `tooltipKey`) as an avatar chip. */
export function TagCell({ item, displayKey, tooltipKey }: TagCellProps) {
  if (!item) return null;
  const data = item as Record<string, unknown>;
  const username = String(data[displayKey] ?? '').trim();
  if (!username) return null;
  const displayName = tooltipKey ? String(data[tooltipKey] ?? '').trim() : '';

  return <UserChip username={username} displayName={displayName || undefined} label={username} />;
}
