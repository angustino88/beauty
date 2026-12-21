import type { GuideTrack, TrackKey } from './tracks.ts';

/** Progress of one track, as the backend returns it (`GET /api/users/me/onboarding`). */
export type TrackStatus = 'not_started' | 'in_progress' | 'completed' | 'dismissed';

export interface TrackProgress {
  status: TrackStatus;
  completedSteps: string[];
  rulesAcknowledgedAt: string | null;
  completedAt: string | null;
}

export type TrackAction =
  | { type: 'complete-step'; stepKey: string }
  | { type: 'complete' }
  | { type: 'dismiss' }
  | { type: 'reset' }
  | { type: 'acknowledge-rules' };

export const EMPTY_PROGRESS: TrackProgress = {
  status: 'not_started',
  completedSteps: [],
  rulesAcknowledgedAt: null,
  completedAt: null,
};

/**
 * The same rules the backend applies (`core/users/features/onboarding/application.py`), used for the copy kept in
 * the browser while the backend has no onboarding endpoint yet. Every action is idempotent.
 */
export function applyTrackAction(progress: TrackProgress, action: TrackAction, now: string): TrackProgress {
  switch (action.type) {
    case 'complete-step': {
      const completedSteps = progress.completedSteps.includes(action.stepKey)
        ? progress.completedSteps
        : [...progress.completedSteps, action.stepKey];
      const status = progress.status === 'not_started' || progress.status === 'dismissed' ? 'in_progress' : progress.status;
      return { ...progress, completedSteps, status };
    }
    case 'complete':
      return progress.status === 'completed' ? progress : { ...progress, status: 'completed', completedAt: now };
    case 'dismiss':
      return progress.status === 'completed' || progress.status === 'dismissed' ? progress : { ...progress, status: 'dismissed' };
    case 'reset':
      return { ...progress, status: 'not_started', completedSteps: [], completedAt: null };
    case 'acknowledge-rules':
      return progress.rulesAcknowledgedAt ? progress : { ...progress, rulesAcknowledgedAt: now };
  }
}

/** Modules of `track` finished, counting only modules the guide still has. */
export function finishedModules(track: GuideTrack, progress: TrackProgress): number {
  return track.modules.filter((module) => progress.completedSteps.includes(module.id)).length;
}

/** Whether every module is finished and, where the track has one, the rules check is done. */
export function isTrackDone(track: GuideTrack, progress: TrackProgress): boolean {
  return finishedModules(track, progress) === track.modules.length && (!track.hasRulesCheck || Boolean(progress.rulesAcknowledgedAt));
}

/** The first module not finished yet, or the first module when all are. */
export function nextModuleIndex(track: GuideTrack, progress: TrackProgress): number {
  const index = track.modules.findIndex((module) => !progress.completedSteps.includes(module.id));
  return index === -1 ? 0 : index;
}

interface ServerTrack {
  track_key?: { value?: unknown } | null;
  status?: { value?: unknown } | null;
  completed_steps?: unknown;
  rules_acknowledged_at?: unknown;
  completed_at?: unknown;
}

const STATUSES: readonly TrackStatus[] = ['not_started', 'in_progress', 'completed', 'dismissed'];

/** Reads one track of the backend's payload; anything malformed reads as not started. */
export function progressFromServer(track: ServerTrack | null | undefined): TrackProgress {
  const status = STATUSES.find((value) => value === track?.status?.value) ?? 'not_started';
  const steps = Array.isArray(track?.completed_steps)
    ? track.completed_steps.filter((step): step is string => typeof step === 'string')
    : [];
  return {
    status,
    completedSteps: steps,
    rulesAcknowledgedAt: typeof track?.rules_acknowledged_at === 'string' ? track.rules_acknowledged_at : null,
    completedAt: typeof track?.completed_at === 'string' ? track.completed_at : null,
  };
}

export function trackKeyFromServer(track: ServerTrack | null | undefined): TrackKey | null {
  const value = track?.track_key?.value;
  return value === 'member_v1' || value === 'coord_v1' || value === 'finance_v1' || value === 'admin_v1' ? value : null;
}
