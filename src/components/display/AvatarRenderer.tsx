import { UserAvatar } from '@/shared/components/UserAvatar';

interface AvatarRendererProps {
  username: string;
  displayname?: string;
  /** Optional avatar path already present in the parent payload (skips extra API lookup). */
  avatarUrl?: string | null;
}

/** Table-cell avatar with the name in a tooltip. */
export function AvatarRenderer({ username, displayname, avatarUrl }: AvatarRendererProps) {
  // An empty value means "not in the payload", so fall back to the shared lookup.
  return <UserAvatar size={32} username={username} displayName={displayname} avatarUrl={avatarUrl || undefined} tooltip />;
}
