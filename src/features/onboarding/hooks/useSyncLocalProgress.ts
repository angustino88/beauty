import { useEffect, useRef } from 'react';
import { useAppSelector } from '@/app/store';
import { clearLocalProgress, readLocalProgress } from '../localProgress';
import { actionsToSync } from '../progress';
import { useOnboardingProgress } from './useOnboardingProgress';

/**
 * Once the server answers, sends it the progress this browser kept while the endpoint did not exist, then drops the
 * browser copy. A failure keeps the copy for the next page load; every action is safe to send again.
 * Mount it once (the header's guide button does).
 */
export function useSyncLocalProgress(): void {
  const { tracks, progressOf, act, source, isLoading, loadFailed } = useOnboardingProgress();
  const userId = useAppSelector((state) => state.me.id);
  const synced = useRef<number | null>(null);
  const ready = source === 'server' && !isLoading && !loadFailed && userId !== null && tracks.length > 0;

  useEffect(() => {
    if (!ready || synced.current === userId) return;
    const local = readLocalProgress(userId);
    if (Object.keys(local).length === 0) return;
    synced.current = userId;
    const run = async () => {
      for (const track of tracks) {
        const kept = local[track.key];
        if (!kept) continue;
        for (const action of actionsToSync(kept, progressOf(track.key))) await act(track.key, action);
      }
      clearLocalProgress(userId);
    };
    run().catch(() => undefined);
  }, [ready, userId, tracks, progressOf, act]);
}
