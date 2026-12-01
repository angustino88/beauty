import { useUsersRetrieveQuery } from '@/shared/api/generated/api';
import { mapUserOptions } from './mapper';

interface IUserOption {
  id: number;
  username: string;
  display_name?: string;
}

export function useGetUsersQuery(options?: Parameters<typeof useUsersRetrieveQuery>[1]) {
  const result = useUsersRetrieveQuery({}, options);
  return { ...result, data: result.data === undefined ? undefined : mapUserOptions(result.data) };
}

export type { IUserOption };
