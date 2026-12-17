import { PixelLoader } from '@/features/pixel-buddy';

export function FullscreenLoading() {
  return (
    <PixelLoader
      label="Loading..."
      quip="Pip is switching on the lab lights."
      fullscreen
    />
  );
}
