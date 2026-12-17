import { useCallback, useEffect, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { PixelConnectionCard } from '@/features/pixel-buddy';
import { SystemBanner, notify } from '@/shared/notifications';

type ConnectionStatus = 'online' | 'offline' | 'restored';

export function OfflineNotification() {
  const [status, setStatus] = useState<ConnectionStatus>(() => (navigator.onLine ? 'online' : 'offline'));
  const wasOfflineRef = useRef(!navigator.onLine);

  useEffect(() => {
    const goOnline = () => {
      if (!wasOfflineRef.current) return;
      wasOfflineRef.current = false;
      // The mango plugs the cable back in, then the card leaves on its own.
      setStatus('restored');
      notify.success('Connection restored', {
        key: 'network-status',
        description: 'You are back online.',
      });
    };
    const goOffline = () => {
      wasOfflineRef.current = true;
      setStatus('offline');
    };
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const handleRestoredDone = useCallback(() => setStatus('online'), []);

  if (status === 'online') return null;
  if (status === 'restored') {
    return <PixelConnectionCard status="restored" onRestoredDone={handleRestoredDone} />;
  }

  return (
    <>
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 2200,
        }}
      >
        <SystemBanner
          variant="error"
          fullBleed
          icon={<WifiOff style={{ width: 16, height: 16 }} />}
          title="You are offline"
          description="Check your network connection. Changes cannot be saved until connectivity is restored."
        />
      </div>
      <PixelConnectionCard status="offline" />
    </>
  );
}
