import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useAppSelector } from '@/app/store';
import { useAuthState } from '@/features/auth/hooks/useAuthState';
import { useCan } from '@/features/auth/hooks/useCan';
import { useGetOnboardingQuery, useUpdateOnboardingTrackMutation } from '../api';
import { localProgressSnapshot, subscribeLocalProgress, writeLocalProgress } from '../localProgress';
import {
  EMPTY_PROGRESS,
  isTrackDone,
  progressFromServer,
  trackKeyFromServer,
  type TrackAction,
  type TrackProgress,
} from '../progress';
import { findTrack, tracksFor, type GuideTrack, type TrackKey } from '../tracks';

export interface OnboardingProgress {
  /** Tracks the person's permissions open, in guide order. */
  tracks: GuideTrack[];
  progressOf: (key: TrackKey) => TrackProgress;
  /** The account is new: the welcome opens on its own. False while loading or in browser-only mode. */
  isNewUser: boolean;
  isLoading: boolean;
  /** The server could not give the saved progress, so it is unknown (not "not started"). */
  loadFailed: boolean;
  retry: () => void;
  /** `server` once the backend endpoint answers; `browser` while it does not exist yet. */
  source: 'server' | 'browser';
  /** Record one finished module, and finish the track when that was the last thing left. */
  recordModule: (key: TrackKey, moduleId: string) => Promise<void>;
  act: (key: TrackKey, action: TrackAction) => Promise<void>;
}

const statusOf = (error: unknown) =>
  typeof error === 'object' && error !== null && 'status' in error ? (error as { status: unknown }).status : null;

export function useOnboardingProgress(): OnboardingProgress {
  const can = useCan();
  const { isLoggedIn } = useAuthState();
  const userId = useAppSelector((state) => state.me.id);
  const query = useGetOnboardingQuery(undefined, { skip: !isLoggedIn });
  const [update] = useUpdateOnboardingTrackMutation();
  const local = useSyncExternalStore(subscribeLocalProgress, () => localProgressSnapshot(userId));

  const missingEndpoint = query.isError && (statusOf(query.error) === 404 || statusOf(query.error) === 405);
  const source = missingEndpoint ? 'browser' : 'server';
  const tracks = useMemo(() => tracksFor(can), [can]);

  const serverProgress = useMemo(() => {
    const byKey: Partial<Record<TrackKey, TrackProgress>> = {};
    for (const track of query.data?.tracks ?? []) {
      const key = trackKeyFromServer(track);
      if (key) byKey[key] = progressFromServer(track);
    }
    return byKey;
  }, [query.data]);

  const progressOf = useCallback(
    (key: TrackKey) => (source === 'browser' ? local[key] : serverProgress[key]) ?? EMPTY_PROGRESS,
    [source, local, serverProgress],
  );

  const send = useCallback(
    async (key: TrackKey, action: TrackAction) => {
      if (source === 'browser') {
        writeLocalProgress(userId, key, action);
        return;
      }
      await update({ trackKey: key, action }).unwrap();
    },
    [source, update, userId],
  );

  const act = useCallback(
    async (key: TrackKey, action: TrackAction) => {
      const before = progressOf(key);
      await send(key, action);
      // The rules check can be the last thing left: finish the track then, as a finished module does.
      const track = findTrack(key);
      if (action.type === 'acknowledge-rules' && track && before.status !== 'completed') {
        if (isTrackDone(track, { ...before, rulesAcknowledgedAt: before.rulesAcknowledgedAt ?? 'now' })) {
          await send(key, { type: 'complete' });
        }
      }
    },
    [progressOf, send],
  );

  const recordModule = useCallback(
    async (key: TrackKey, moduleId: string) => {
      const track = findTrack(key);
      const before = progressOf(key);
      if (!track || before.completedSteps.includes(moduleId)) return;
      await send(key, { type: 'complete-step', stepKey: moduleId });
      const after = { ...before, completedSteps: [...before.completedSteps, moduleId] };
      if (isTrackDone(track, after)) await send(key, { type: 'complete' });
    },
    [send, progressOf],
  );

  return {
    tracks,
    progressOf,
    isNewUser: source === 'server' && Boolean(query.data?.is_new_user),
    isLoading: query.isLoading,
    loadFailed: source === 'server' && query.isError && !query.data,
    retry: query.refetch,
    source,
    recordModule,
    act,
  };
}
