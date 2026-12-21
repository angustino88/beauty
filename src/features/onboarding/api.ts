import { baseApi } from '@/shared/lib/api';
import type { TrackAction } from './progress';
import type { TrackKey } from './tracks';

/** `GET /api/users/me/onboarding` payload (`data`). Read with `progressFromServer`. */
export interface OnboardingPayload {
  is_new_user?: boolean;
  tracks?: Array<{
    track_key?: { value?: string } | null;
    status?: { value?: string } | null;
    completed_steps?: string[];
    rules_acknowledged_at?: string | null;
    completed_at?: string | null;
  }>;
}

const ACTION_PATH: Record<TrackAction['type'], string> = {
  'complete-step': 'complete-step',
  complete: 'complete',
  dismiss: 'dismiss',
  reset: 'reset',
  'acknowledge-rules': 'acknowledge-rules',
};

const unwrap = (response: unknown): OnboardingPayload =>
  (typeof response === 'object' && response !== null && 'data' in response
    ? (response as { data: OnboardingPayload }).data
    : {}) ?? {};

// Written by hand until the generated client is regenerated from the backend schema that adds these routes
// (lab-mango `core/users/features/onboarding`); the shapes match `openapi/users-onboarding.yml`.
const onboardingApi = baseApi.enhanceEndpoints({ addTagTypes: ['Onboarding'] }).injectEndpoints({
  endpoints: (build) => ({
    getOnboarding: build.query<OnboardingPayload, void>({
      query: () => ({ url: '/api/users/me/onboarding' }),
      transformResponse: unwrap,
      providesTags: ['Onboarding'],
    }),
    updateOnboardingTrack: build.mutation<unknown, { trackKey: TrackKey; action: TrackAction }>({
      query: ({ trackKey, action }) => ({
        url: `/api/users/me/onboarding/tracks/${trackKey}/actions/${ACTION_PATH[action.type]}`,
        method: 'POST',
        body: action.type === 'complete-step' ? { step_key: action.stepKey } : {},
      }),
      invalidatesTags: ['Onboarding'],
    }),
  }),
  overrideExisting: false,
});

export const { useGetOnboardingQuery, useUpdateOnboardingTrackMutation } = onboardingApi;
