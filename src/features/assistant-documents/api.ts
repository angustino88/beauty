import { baseApi } from '@/shared/lib/api';
import { resolveChatbotHttpUrl } from '@/shared/config/env';
import type { AssistantDocument, AssistantLibrary } from './types';

/** The chatbot's address; null when this deployment has none. */
export const CHATBOT_URL = resolveChatbotHttpUrl();

// Large files on slow connections; the default is 30 seconds.
const UPLOAD_TIMEOUT_MS = 180_000;

const documentsUrl = (name?: string) =>
  `${CHATBOT_URL}/knowledge/documents${name === undefined ? '' : `/${encodeURIComponent(name)}`}`;

// The chatbot takes the access token only, so no cookies go to it.
const credentials = 'omit' as const;

const assistantDocumentsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAssistantLibrary: build.query<AssistantLibrary, void>({
      query: () => ({ url: documentsUrl(), credentials }),
      transformResponse: (response: { data: AssistantLibrary }) => response.data,
      providesTags: ['AssistantDocument'],
    }),
    uploadAssistantDocument: build.mutation<AssistantDocument, { file: File; replace: boolean }>({
      query: ({ file, replace }) => ({
        url: documentsUrl(file.name),
        method: 'PUT',
        params: { replace },
        headers: { 'Content-Type': 'application/octet-stream' },
        body: file,
        credentials,
        timeout: UPLOAD_TIMEOUT_MS,
      }),
      transformResponse: (response: { data: AssistantDocument }) => response.data,
      invalidatesTags: ['AssistantDocument'],
    }),
    deleteAssistantDocument: build.mutation<void, string>({
      query: (name) => ({ url: documentsUrl(name), method: 'DELETE', credentials }),
      invalidatesTags: ['AssistantDocument'],
    }),
  }),
});

export const {
  useGetAssistantLibraryQuery,
  useUploadAssistantDocumentMutation,
  useDeleteAssistantDocumentMutation,
} = assistantDocumentsApi;
