import { useMemo, useState, type ReactNode } from 'react';
import { Avatar, Tooltip } from 'antd';
import { baseApi } from '@/shared/lib/api';
import type { UsersRetrieveApiResponse } from '@/shared/api/generated/api';
import { getAvatarUrl } from '@/shared/utils/avatar';
import { avatarInitials, avatarTone } from '@/shared/utils/avatarIdentity';

/** Looks a user's photo up by username when the caller does not have it; cached for 5 minutes. */
const userAvatarApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getUserAvatarByUsername: build.query<string | null, string>({
      query: (username) => ({ url: '/api/users', params: { username } }),
      transformResponse: (response: UsersRetrieveApiResponse, _meta, username) => {
        const list = Array.isArray(response?.data) ? response.data : [];
        return list.find((item) => item?.username === username)?.avatar_url ?? null;
      },
      keepUnusedDataFor: 300,
    }),
  }),
  overrideExisting: false,
});

export interface UserAvatarProps {
  username?: string | null;
  displayName?: string | null;
  /** The user's photo when the caller already has it. Leave undefined to look it up by username. */
  avatarUrl?: string | null;
  size?: number;
  shape?: 'circle' | 'square';
  /** Show the name in a tooltip on hover. */
  tooltip?: boolean;
  /** Replaces the picture, e.g. a spinner while a new photo uploads. */
  icon?: ReactNode;
  className?: string;
  alt?: string;
}

/**
 * The one user avatar: the user's photo, else a generated picture seeded by username,
 * else (offline or the image fails) coloured initials. Same person, same look everywhere.
 */
export function UserAvatar({
  username,
  displayName,
  avatarUrl,
  size = 24,
  shape = 'circle',
  tooltip = false,
  icon,
  className,
  alt,
}: UserAvatarProps) {
  const user = (username ?? '').trim();
  const name = (displayName ?? '').trim() || user;
  const { data: lookedUp } = userAvatarApi.useGetUserAvatarByUsernameQuery(user, {
    skip: !user || avatarUrl !== undefined,
  });
  const src = useMemo(
    () => getAvatarUrl(avatarUrl ?? lookedUp ?? null, user || name) ?? undefined,
    [avatarUrl, lookedUp, name, user],
  );
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const activeSrc = src && src !== failedSrc ? src : undefined;
  const tone = avatarTone(user || name || 'user');

  const avatar = (
    <Avatar
      size={size}
      shape={shape}
      src={icon ? undefined : activeSrc}
      icon={icon}
      alt={alt ?? (name ? `${name} avatar` : undefined)}
      className={className}
      onError={() => {
        if (src) setFailedSrc(src);
        return false;
      }}
      style={{
        flexShrink: 0,
        backgroundColor: activeSrc && !icon ? 'var(--lm-surface-muted)' : `var(--lm-${tone}-bg)`,
        color: `var(--lm-${tone}-fg)`,
        border: `1px solid var(--lm-${tone}-border)`,
        fontSize: Math.max(10, Math.round(size * 0.4)),
        fontWeight: 600,
      }}
    >
      {avatarInitials(displayName, username)}
    </Avatar>
  );

  return tooltip && name ? <Tooltip title={name}>{avatar}</Tooltip> : avatar;
}

export default UserAvatar;
