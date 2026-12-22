import { generatedApi } from '@/shared/api/generated/api';
import { useCallback } from 'react';
import type { TrackAction } from './progress';
import type { TrackKey } from './tracks';

const onboardingApi = generatedApi.enhanceEndpoints({
  addTagTypes: ['Onboarding'],
  endpoints: {
    usersMeOnboardingRetrieve: { providesTags: ['Onboarding'] },
    usersMeOnboardingTracksActionsAcknowledgeRulesCreateByTrackKey: { invalidatesTags: ['Onboarding'] },
    usersMeOnboardingTracksActionsCompleteCreateByTrackKey: { invalidatesTags: ['Onboarding'] },
    usersMeOnboardingTracksActionsCompleteStepCreateByTrackKey: { invalidatesTags: ['Onboarding'] },
    usersMeOnboardingTracksActionsDismissCreateByTrackKey: { invalidatesTags: ['Onboarding'] },
    usersMeOnboardingTracksActionsResetCreateByTrackKey: { invalidatesTags: ['Onboarding'] },
  },
});

export const useGetOnboardingQuery = onboardingApi.useUsersMeOnboardingRetrieveQuery;

/** One function for the five track actions; it rejects when the server refuses. */
export function useUpdateOnboardingTrack(): (trackKey: TrackKey, action: TrackAction) => Promise<void> {
  const [acknowledgeRules] = onboardingApi.useUsersMeOnboardingTracksActionsAcknowledgeRulesCreateByTrackKeyMutation();
  const [complete] = onboardingApi.useUsersMeOnboardingTracksActionsCompleteCreateByTrackKeyMutation();
  const [completeStep] = onboardingApi.useUsersMeOnboardingTracksActionsCompleteStepCreateByTrackKeyMutation();
  const [dismiss] = onboardingApi.useUsersMeOnboardingTracksActionsDismissCreateByTrackKeyMutation();
  const [reset] = onboardingApi.useUsersMeOnboardingTracksActionsResetCreateByTrackKeyMutation();

  return useCallback(
    async (trackKey, action) => {
      switch (action.type) {
        case 'complete-step':
          await completeStep({ trackKey, onboardingStepComplete: { step_key: action.stepKey } }).unwrap();
          return;
        case 'acknowledge-rules':
          await acknowledgeRules({ trackKey }).unwrap();
          return;
        case 'complete':
          await complete({ trackKey }).unwrap();
          return;
        case 'dismiss':
          await dismiss({ trackKey }).unwrap();
          return;
        case 'reset':
          await reset({ trackKey }).unwrap();
      }
    },
    [acknowledgeRules, complete, completeStep, dismiss, reset],
  );
}
