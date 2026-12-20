import { Spin } from '@/components/ui/controls/elements';

export function FullscreenLoading() {
  return (
    <Spin
      size="large"
      description="Loading..."
      fullscreen
    />
  );
}
