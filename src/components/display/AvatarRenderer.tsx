import { UserAvatar } from '@/shared/components/UserAvatar';

interface AvatarRendererProps {
  username: string;
  displayname?: string;
}

/** Table-cell avatar with the name in a tooltip. */
export function AvatarRenderer({ username, displayname }: AvatarRendererProps) {
  return <UserAvatar size={32} username={username} displayName={displayname} tooltip />;
}
