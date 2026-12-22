import type { MangoAnim } from '@/features/pixel-buddy';

/** What the mascot does on a tour step: waves hello first, points at a control, and looks on beside a plain card. */
export function stepAnim({ isFirst, hasTarget }: { isFirst: boolean; hasTarget: boolean }): MangoAnim {
  if (isFirst) return 'wave';
  return hasTarget ? 'point' : 'idle';
}
