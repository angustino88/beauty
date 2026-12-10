import { Spin } from 'antd';

export function FullscreenLoading() {
  return (
    <Spin
      size="large"
      description="Loading..."
      fullscreen
    />
  );
}
