import { PixelLoader } from '@/features/pixel-buddy';

export function FullscreenLoading() {
  return (
    <PixelLoader
      label="Loading..."
      fullscreen
    />
  );
}
