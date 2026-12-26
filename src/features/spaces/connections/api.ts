import { generatedApi } from '@/shared/api/generated/api';

const LIST = [{ type: 'EquipmentConnection' as const, id: 'LIST' }];

// A unit's place decides its connections, and moves happen on many screens, so these reads also depend on them.
const PLACES = [{ type: 'Equipment' as const, id: 'LIST' }, { type: 'ResourceMapping' as const, id: 'LIST' }];

const connectionApi = generatedApi.enhanceEndpoints({
  endpoints: {
    labsBenchesConnectionsRetrieveByBenchId: { providesTags: [...LIST, ...PLACES] },
    labsEquipmentConnectionsRetrieveByEquipmentId: { providesTags: [...LIST, ...PLACES] },
    labsBenchSetupTemplatesCheckRetrieveByTemplateId: {
      providesTags: [...LIST, ...PLACES, { type: 'BenchSetupTemplate', id: 'LIST' }],
    },
    labsEquipmentConnectionsCreate: { invalidatesTags: LIST },
    labsEquipmentConnectionsPartialUpdateByConnectionId: { invalidatesTags: LIST },
    labsEquipmentConnectionsActionsDisconnectCreateByConnectionId: { invalidatesTags: LIST },
  },
});

export const {
  useLabsBenchesConnectionsRetrieveByBenchIdQuery: useBenchConnectionsQuery,
  useLabsEquipmentConnectionsRetrieveByEquipmentIdQuery: useUnitConnectionsQuery,
  useLabsBenchSetupTemplatesCheckRetrieveByTemplateIdQuery: useSetupCheckQuery,
  useLabsEquipmentConnectionsCreateMutation: useConnectEquipmentMutation,
  useLabsEquipmentConnectionsPartialUpdateByConnectionIdMutation: useUpdateConnectionMutation,
  useLabsEquipmentConnectionsActionsDisconnectCreateByConnectionIdMutation: useDisconnectEquipmentMutation,
} = connectionApi;
