import { Spin } from '@/components/ui/controls';

export function FullscreenLoading() {
  return (
    <Spin
      size="large"
      description="Loading..."
      fullscreen
    />
  );
}
