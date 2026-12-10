import { baseApi } from '@/shared/lib/api';
import type { UsersRetrieveApiResponse } from '@/shared/api/generated/api';
import { getAvatarUrl } from '@/shared/utils/avatar';

export const userAvatarApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAvatarByUsername: build.query<string | null, string>({
      query: (username) => ({ url: '/api/users', params: { username } }),
      transformResponse: (response: UsersRetrieveApiResponse, _meta, username) => {
        const list = Array.isArray(response?.data) ? response.data : [];
        const user = list.find((item) => item?.username === username);
        return getAvatarUrl(user?.avatar_url ?? null, username);
      },
      // Avatars change infrequently; avoid re-fetching per table row on navigation/focus.
      keepUnusedDataFor: 600,
    }),
  }),
  overrideExisting: false,
});

export const { useGetAvatarByUsernameQuery } = userAvatarApi;
