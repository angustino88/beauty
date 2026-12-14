import { baseApi } from '@/shared/lib/api';
import type { IPurchase, IPurchaseItem, IPurchasePriority } from './types';
import { mapPurchase, mapPurchaseItem } from './mapper';

export type Grant = 'viewer' | 'editor';
export type Workspace = {
  order: IPurchase;
  lines: IPurchaseItem[] | null;
  role: Grant | 'manager';
  members: { username: string; role: Grant }[];
  online: string[];
  activity: { actor: string; action: string; item_id: number | null; occurred_at: string }[];
  priorities: IPurchasePriority[];
};
type Shared = { count: number; orders: { purchase: IPurchase; role: Grant }[] };
type Operation =
  | { workspace_action: 'share'; username: string; role: Grant | 'remove' }
  | { workspace_action: 'sync' | 'export'; version?: number }
  | { workspace_action: 'add' | 'edit' | 'delete'; version?: number; item_id?: number; line?: object };

export const { useSharedOrdersQuery, useWorkspaceMutation } = baseApi.injectEndpoints({
  endpoints: (build) => ({
    sharedOrders: build.query<Shared, number>({
      query: (page) => ({ url: '/api/labs/shared-purchases', params: { page } }),
      keepUnusedDataFor: 0,
      transformResponse: ({ data }: { data: Shared }) => ({
        count: data.count,
        orders: data.orders.map((row) => ({ ...row, purchase: mapPurchase(row.purchase) })),
      }),
    }),
    workspace: build.mutation<Workspace, { id: number; body: Operation }>({
      query: ({ id, body }) => ({ url: `/api/labs/purchases/${id}/actions/workspace`, method: 'POST', body }),
      transformResponse: ({ data }: { data: Workspace & { item_count: number } }) => ({
        ...data,
        order: mapPurchase({ ...data.order, item_count: data.item_count }),
        lines: data.lines?.map(mapPurchaseItem) ?? null,
      }),
      invalidatesTags: (_, error, { id, body }) =>
        error || !['add', 'edit', 'delete'].includes(body.workspace_action)
          ? []
          : [
              { type: 'Purchase', id },
              { type: 'Purchase', id: 'items-' + id },
              { type: 'Purchase', id: 'LIST' },
            ],
    }),
  }),
});
