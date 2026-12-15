/** Initials and colour for a user avatar, shared by every avatar in the app. */

export const AVATAR_TONES = ['primary', 'info', 'success', 'warning', 'reserved', 'danger', 'neutral'] as const;
export type AvatarTone = (typeof AVATAR_TONES)[number];

/**
 * Two-letter initials from a display name, else the username.
 * Ignores bracketed suffixes such as "(MS/EEC32-XC)" and non-letter characters,
 * and uses the first and last word: "Huynh Thai An (MS/EEC32-XC)" gives "HA".
 */
export function avatarInitials(displayName?: string | null, username?: string | null): string {
  const pick = (value?: string | null) => {
    const cleaned = (value ?? '').replace(/\([^)]*\)|\[[^\]]*\]/g, ' ');
    return cleaned.split(/[^\p{L}\p{N}]+/u).filter((word) => /\p{L}/u.test(word));
  };
  let words = pick(displayName);
  if (words.length === 0) words = pick((username ?? '').split('@')[0]);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/** Stable colour for a user, so the same person gets the same initials colour everywhere. */
export function avatarTone(seed: string): AvatarTone {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}
