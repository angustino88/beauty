import { PixelBuddy, type MangoAnim } from '@/features/pixel-buddy';
import { cn } from '@/shared/lib/utils';

/**
 * Lab Mango, the pixel mascot, as the guide's host. Decorative: the card's text says everything, so it is hidden
 * from screen readers. `replayKey` restarts the animation (each tour step acts its moment out once, then holds).
 */
export function GuideMascot({
  anim,
  replayKey,
  size = 64,
  once = true,
  flip = false,
  className,
}: {
  anim: MangoAnim;
  replayKey?: string;
  size?: 48 | 64 | 96;
  once?: boolean;
  /** Faces the other way, so it points at a control on its left. */
  flip?: boolean;
  className?: string;
}) {
  return (
    <span aria-hidden="true" className={cn('tw:inline-flex tw:shrink-0 tw:items-end tw:justify-center', className)} style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <PixelBuddy key={replayKey ?? anim} anim={anim} size={size} once={once} />
    </span>
  );
}
