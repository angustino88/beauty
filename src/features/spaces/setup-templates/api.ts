import { generatedApi } from '@/shared/api/generated/api';
import type { NamedReference } from '@/shared/utils/resourceReferences';

const LIST = [{ type: 'BenchSetupTemplate' as const, id: 'LIST' }];

const taggedApi = generatedApi.enhanceEndpoints({
  endpoints: {
    labsBenchSetupTemplatesRetrieve: { providesTags: LIST },
    labsBenchSetupTemplatesCreate: { invalidatesTags: LIST },
    labsBenchSetupTemplatesUpdateByTemplateId: { invalidatesTags: LIST },
    // Deleting a template takes it off the benches that follow it.
    labsBenchSetupTemplatesDestroyByTemplateId: { invalidatesTags: [...LIST, 'Bench'] },
  },
});

export type Criterion = 'category' | 'kind' | 'type' | 'manufacturer' | 'product_model';

const OPTION_PATHS: Record<Criterion, string> = {
  category: '/api/labs/equipment-categories/options',
  kind: '/api/labs/equipment-kinds/options',
  type: '/api/labs/equipment-types/options',
  manufacturer: '/api/labs/equipment-manufacturers/options',
  product_model: '/api/labs/equipment-product-models/options',
};

const criterionApi = taggedApi.injectEndpoints({
  endpoints: (build) => ({
    getCriterionOptions: build.query<NamedReference[], { criterion: Criterion; params: Record<string, string | number | undefined> }>({
      query: ({ criterion, params }) => ({ url: OPTION_PATHS[criterion], params }),
      transformResponse: (response: { data?: NamedReference[] }) => response.data ?? [],
    }),
  }),
  overrideExisting: false,
});

export const {
  useLabsBenchSetupTemplatesRetrieveQuery: useSetupTemplatesQuery,
  useLabsBenchSetupTemplatesCreateMutation: useCreateSetupTemplateMutation,
  useLabsBenchSetupTemplatesUpdateByTemplateIdMutation: useReplaceSetupTemplateMutation,
  useLabsBenchSetupTemplatesDestroyByTemplateIdMutation: useDeleteSetupTemplateMutation,
  useGetCriterionOptionsQuery,
} = criterionApi;
