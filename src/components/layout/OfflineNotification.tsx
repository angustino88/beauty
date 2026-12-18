import { useCallback, useEffect, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { OFFLINE_CARD_DELAY_MS, PixelConnectionCard, preloadMangoData } from '@/features/pixel-buddy';
import { SystemBanner, notify } from '@/shared/notifications';

type ConnectionStatus = 'online' | 'offline' | 'restored';

export function OfflineNotification() {
  const [status, setStatus] = useState<ConnectionStatus>(() => (navigator.onLine ? 'online' : 'offline'));
  const wasOfflineRef = useRef(!navigator.onLine);
  // Starting offline counts as a long outage (0 is long ago).
  const offlineSinceRef = useRef(0);

  // The offline card's art loads on demand, which is impossible once the network is down: fetch
  // it (about 19 KB) shortly after start-up, while the app is still online.
  useEffect(() => {
    const handle = window.setTimeout(preloadMangoData, 5000);
    return () => window.clearTimeout(handle);
  }, []);

  useEffect(() => {
    const goOnline = () => {
      if (!wasOfflineRef.current) return;
      wasOfflineRef.current = false;
      // After a real outage the mango plugs the cable back in, then the card leaves on its own.
      // A blip too short to have shown the offline card ends quietly.
      const longOutage = Date.now() - offlineSinceRef.current >= OFFLINE_CARD_DELAY_MS;
      setStatus(longOutage ? 'restored' : 'online');
      notify.success('Connection restored', {
        key: 'network-status',
        description: 'You are back online.',
      });
    };
    const goOffline = () => {
      wasOfflineRef.current = true;
      offlineSinceRef.current = Date.now();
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
