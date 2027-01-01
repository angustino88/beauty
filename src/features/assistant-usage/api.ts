import { baseApi } from '@/shared/lib/api';
import { resolveChatbotHttpUrl } from '@/shared/config/env';
import type { UsageReport } from './types';

/** The chatbot's address; null when this deployment has none. */
export const CHATBOT_URL = resolveChatbotHttpUrl();

const assistantUsageApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAssistantUsage: build.query<UsageReport, number>({
      // The chatbot takes the access token only, so no cookies go to it.
      query: (days) => ({ url: `${CHATBOT_URL}/usage/report`, params: { days }, credentials: 'omit' }),
      transformResponse: (response: { data: UsageReport }) => response.data,
    }),
  }),
});

export const { useGetAssistantUsageQuery } = assistantUsageApi;
