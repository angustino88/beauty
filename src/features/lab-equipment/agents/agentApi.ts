import { baseApi } from '@/shared/lib/api';
import { getApiErrorMessage } from '@/shared/notifications';
import type {
  AgentDetailResponseRead,
  AgentListResponseRead,
  AgentSoftwareDetailSerializersAgentSoftwareDetailResponseRead,
  EnrollmentGrantIssuedResponse,
  EnrollmentGrantListResponseRead,
  EnrollmentGrantResponseRead,
  SoftwareBatchCancelSerializersSoftwareBatchDetailResponseRead,
  SoftwareBatchComputerListSerializersBatchComputerPaginatedResponseRead,
  SoftwareBatchCreate,
  SoftwareBatchCreateSerializersSoftwareBatchDetailResponseRead,
  SoftwareBatchDetailSerializersSoftwareBatchDetailResponseRead,
  SoftwareBatchListSerializersSoftwareBatchPaginatedResponseRead,
  SoftwareBatchRetrySerializersSoftwareBatchDetailResponseRead,
  SoftwareCatalogDetailSerializersSoftwareCatalogStatusDetailResponseRead,
  SoftwareComputerListSerializersSoftwareComputerPaginatedResponseRead,
  SoftwareOverviewDetailSerializersSoftwareOverviewDetailResponseRead,
  SoftwarePackageDetailSerializersSoftwarePackageDetailResponseRead,
  SoftwarePackageListSerializersComparedPackagePaginatedResponseRead,
  SoftwareRuleComputerListSerializersSoftwareRuleComputerPaginatedResponseRead,
  SoftwareRuleCreate,
  SoftwareRuleCreateSerializersSoftwareRuleDetailDetailResponseRead,
  SoftwareRuleDetailSerializersSoftwareRuleDetailDetailResponseRead,
  SoftwareRuleListSerializersSoftwareRulePaginatedResponseRead,
} from '@/shared/api/generated/api';
import type { AgentCommandListResponse, AgentCommandResponse, CommandRequest } from './commandModel';
import type { DeploymentOrigin, DeploymentState } from './deploymentModel';
import type { ComputerAvailability, RuleComputerState, SoftwarePresence } from './softwareModel';

export interface SoftwarePackageFilter {
  /** Compare with these computers; without them with every computer of the lab. */
  agentIds?: number[];
  presence?: SoftwarePresence;
  search?: string;
  page: number;
  pageSize: number;
}

export interface SoftwareComputerFilter {
  agentIds?: number[];
  availability?: ComputerAvailability;
  /** The packages whose version on each computer is wanted. */
  packageIds?: number[];
  /** Only computers with software that is older than it should be; with `packageIds`: that need one of these. */
  isOutdated?: boolean;
  search?: string;
  page?: number;
  pageSize: number;
}

export interface DeploymentFilter {
  states?: readonly DeploymentState[];
  origin?: DeploymentOrigin;
  search?: string;
  page: number;
  pageSize: number;
}

/**
 * Operator endpoints for computing agents (`/api/agents`). Handwritten over the generated types so
 * every write refreshes the agent column, the drawer and the grant history together.
 */
export const agentApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getComputingAgents: build.query<AgentListResponseRead, { equipmentIds: number[]; liveOnly?: boolean }>({
      query: ({ equipmentIds, liveOnly }) => ({
        url: '/api/agents',
        params: {
          equipment: equipmentIds.join(','),
          state: liveOnly ? 'pending,active' : undefined,
          page_size: 100,
        },
      }),
      providesTags: (result) => [
        { type: 'Agent' as const, id: 'LIST' },
        ...(result?.data ?? []).map((agent) => ({ type: 'Agent' as const, id: agent.id })),
      ],
    }),
    getAgentGrants: build.query<EnrollmentGrantListResponseRead, { agentId: number }>({
      query: ({ agentId }) => ({ url: `/api/agents/${agentId}/enrollment-grants`, params: { page_size: 20 } }),
      providesTags: (_result, _error, { agentId }) => [{ type: 'AgentGrant' as const, id: agentId }],
    }),
    /** First enrollment of a computer: creates a pending agent and returns the grant once. */
    issueAgentGrant: build.mutation<EnrollmentGrantIssuedResponse, { equipmentUid: string; ttlMinutes: number }>({
      query: ({ equipmentUid, ttlMinutes }) => ({
        url: '/api/agents',
        method: 'POST',
        body: { equipment_uid: equipmentUid, ttl_minutes: ttlMinutes },
      }),
      invalidatesTags: [{ type: 'Agent', id: 'LIST' }, 'AgentGrant'],
    }),
    /** New grant for a pending agent, or recovery of an active one (it stops working until re-enrolled). */
    reissueAgentGrant: build.mutation<EnrollmentGrantIssuedResponse, { agentId: number; ttlMinutes: number }>({
      query: ({ agentId, ttlMinutes }) => ({
        url: `/api/agents/${agentId}/enrollment-grants`,
        method: 'POST',
        body: { ttl_minutes: ttlMinutes },
      }),
      invalidatesTags: (_result, _error, { agentId }) => [
        { type: 'Agent', id: 'LIST' },
        { type: 'Agent', id: agentId },
        { type: 'AgentGrant', id: agentId },
        // Recovery and retirement make the computer's device observations unconfirmed on the server.
        'Monitoring',
      ],
    }),
    revokeAgentGrant: build.mutation<EnrollmentGrantResponseRead, { agentId: number; grantId: number }>({
      query: ({ agentId, grantId }) => ({
        url: `/api/agents/${agentId}/enrollment-grants/${grantId}/actions/revoke`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, { agentId }) => [
        { type: 'Agent', id: 'LIST' },
        { type: 'Agent', id: agentId },
        { type: 'AgentGrant', id: agentId },
      ],
    }),
    retireAgent: build.mutation<AgentDetailResponseRead, { agentId: number; action: 'revoke' | 'decommission' }>({
      query: ({ agentId, action }) => ({ url: `/api/agents/${agentId}/actions/${action}`, method: 'POST' }),
      invalidatesTags: (_result, _error, { agentId }) => [
        { type: 'Agent', id: 'LIST' },
        { type: 'Agent', id: agentId },
        { type: 'AgentGrant', id: agentId },
        // Recovery and retirement make the computer's device observations unconfirmed on the server.
        'Monitoring',
      ],
    }),
    /** Newest first. The dialog polls this while a command is open (no live updates for commands yet). */
    getAgentCommands: build.query<AgentCommandListResponse, { agentId: number }>({
      query: ({ agentId }) => ({ url: `/api/agents/${agentId}/commands`, params: { page_size: 10 } }),
      providesTags: (_result, _error, { agentId }) => [{ type: 'AgentCommand' as const, id: agentId }],
    }),
    /** One command with what it returned (log, processes, output); the list leaves that out. */
    getAgentCommand: build.query<AgentCommandResponse, { agentId: number; commandId: string }>({
      query: ({ agentId, commandId }) => ({ url: `/api/agents/${agentId}/commands/${commandId}` }),
    }),
    /** Queues a signed typed action. The key is kept across retries of the same body, so a lost response cannot run it twice. */
    queueAgentCommand: build.mutation<AgentCommandResponse, { agentId: number; body: CommandRequest; idempotencyKey: string }>({
      query: ({ agentId, body, idempotencyKey }) => ({
        url: `/api/agents/${agentId}/commands`,
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body,
      }),
      invalidatesTags: (_result, _error, { agentId }) => [{ type: 'AgentCommand', id: agentId }, { type: 'AgentCommand', id: 'ALL' }],
    }),
    cancelAgentCommand: build.mutation<AgentCommandResponse, { agentId: number; commandId: string }>({
      query: ({ agentId, commandId }) => ({
        url: `/api/agents/${agentId}/commands/${commandId}/actions/cancel`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, { agentId }) => [{ type: 'AgentCommand', id: agentId }, { type: 'AgentCommand', id: 'ALL' }],
    }),
    /** What is installed on one computer, compared with the software repository. */
    getAgentSoftware: build.query<AgentSoftwareDetailSerializersAgentSoftwareDetailResponseRead, { agentId: number }>({
      query: ({ agentId }) => ({ url: `/api/agents/${agentId}/software` }),
      providesTags: (_result, _error, { agentId }) => [{ type: 'AgentSoftware' as const, id: agentId }],
    }),
    /** One package of the software repository with its versions, newest first. */
    getSoftwarePackage: build.query<SoftwarePackageDetailSerializersSoftwarePackageDetailResponseRead, { packageId: number }>({
      query: ({ packageId }) => ({ url: `/api/software-packages/${packageId}` }),
      providesTags: (_result, _error, { packageId }) => [{ type: 'SoftwarePackage' as const, id: packageId }],
    }),
    /** Packages that can be installed, by name, with what the computers in `agentIds` have of each. */
    getSoftwarePackages: build.query<SoftwarePackageListSerializersComparedPackagePaginatedResponseRead, SoftwarePackageFilter>({
      query: ({ agentIds, presence, search, page, pageSize }) => ({
        url: '/api/software-packages',
        params: { agent_ids: agentIds?.join(',') || undefined, presence, q: search || undefined, page, page_size: pageSize },
      }),
      providesTags: [{ type: 'SoftwarePackage', id: 'LIST' }],
    }),
    /** Computers with an active agent, by name, with how much of their software is out of date. */
    getSoftwareComputers: build.query<SoftwareComputerListSerializersSoftwareComputerPaginatedResponseRead, SoftwareComputerFilter>({
      query: ({ agentIds, availability, packageIds, isOutdated, search, page, pageSize }) => ({
        url: '/api/software-computers',
        params: {
          agent_ids: agentIds?.join(','),
          availability,
          package_ids: packageIds?.join(',') || undefined,
          is_outdated: isOutdated,
          q: search || undefined,
          page,
          page_size: pageSize,
        },
      }),
      providesTags: [{ type: 'Agent', id: 'LIST' }, { type: 'AgentSoftware', id: 'LIST' }],
    }),
    /** How fresh the package list is. */
    getSoftwareCatalog: build.query<SoftwareCatalogDetailSerializersSoftwareCatalogStatusDetailResponseRead, void>({
      query: () => ({ url: '/api/software-catalog' }),
      providesTags: [{ type: 'SoftwarePackage', id: 'LIST' }],
    }),
    /** The numbers of the whole lab, and what needs somebody. */
    getSoftwareOverview: build.query<SoftwareOverviewDetailSerializersSoftwareOverviewDetailResponseRead, void>({
      query: () => ({ url: '/api/software-overview' }),
      providesTags: [{ type: 'SoftwarePackage', id: 'LIST' }, { type: 'AgentSoftware', id: 'LIST' }, 'SoftwareJob', 'SoftwareRule'],
    }),
    /** Installs or removes several packages on several computers; the server works through them. */
    createSoftwareBatch: build.mutation<
      SoftwareBatchCreateSerializersSoftwareBatchDetailResponseRead,
      { body: SoftwareBatchCreate; idempotencyKey: string }
    >({
      query: ({ body, idempotencyKey }) => ({
        url: '/api/software-batches',
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body,
      }),
      invalidatesTags: ['SoftwareJob', 'AgentCommand'],
    }),
    /** Requests, the newest first, with how their computers are doing. */
    getSoftwareBatches: build.query<SoftwareBatchListSerializersSoftwareBatchPaginatedResponseRead, DeploymentFilter>({
      query: ({ states, origin, search, page, pageSize }) => ({
        url: '/api/software-batches',
        params: { states: states?.join(','), origin, q: search || undefined, page, page_size: pageSize },
      }),
      providesTags: ['SoftwareJob'],
    }),
    getSoftwareBatch: build.query<SoftwareBatchDetailSerializersSoftwareBatchDetailResponseRead, { batchId: string }>({
      query: ({ batchId }) => ({ url: `/api/software-batches/${batchId}` }),
      providesTags: ['SoftwareJob'],
    }),
    cancelSoftwareBatch: build.mutation<SoftwareBatchCancelSerializersSoftwareBatchDetailResponseRead, { batchId: string }>({
      query: ({ batchId }) => ({ url: `/api/software-batches/${batchId}/actions/cancel`, method: 'POST' }),
      invalidatesTags: ['SoftwareJob', 'AgentCommand'],
    }),
    /** How each computer of a request is doing, by name, with its jobs in running order. */
    getSoftwareBatchComputers: build.query<
      SoftwareBatchComputerListSerializersBatchComputerPaginatedResponseRead,
      { batchId: string; page: number; pageSize: number }
    >({
      query: ({ batchId, page, pageSize }) => ({
        url: `/api/software-batches/${batchId}/computers`,
        params: { page, page_size: pageSize },
      }),
      providesTags: ['SoftwareJob'],
    }),
    /** Asks again for what failed, only on the computers where it failed. Returns the new request. */
    retrySoftwareBatch: build.mutation<
      SoftwareBatchRetrySerializersSoftwareBatchDetailResponseRead,
      { batchId: string; idempotencyKey: string }
    >({
      query: ({ batchId, idempotencyKey }) => ({
        url: `/api/software-batches/${batchId}/actions/retry`,
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
      invalidatesTags: ['SoftwareJob', 'AgentCommand'],
    }),
    /** Rules that keep software up to date, by package, with how many computers are in each state. */
    getSoftwareRules: build.query<SoftwareRuleListSerializersSoftwareRulePaginatedResponseRead, { page: number; pageSize: number }>({
      query: ({ page, pageSize }) => ({ url: '/api/software-rules', params: { page, page_size: pageSize } }),
      providesTags: ['SoftwareRule'],
    }),
    /** One rule with the computers it names. */
    getSoftwareRule: build.query<SoftwareRuleDetailSerializersSoftwareRuleDetailDetailResponseRead, { ruleId: string }>({
      query: ({ ruleId }) => ({ url: `/api/software-rules/${ruleId}` }),
      providesTags: ['SoftwareRule'],
    }),
    /** How each computer stands to a rule, by name. */
    getSoftwareRuleComputers: build.query<
      SoftwareRuleComputerListSerializersSoftwareRuleComputerPaginatedResponseRead,
      { ruleId: string; state?: RuleComputerState; page: number; pageSize: number }
    >({
      query: ({ ruleId, state, page, pageSize }) => ({
        url: `/api/software-rules/${ruleId}/computers`,
        params: { state, page, page_size: pageSize },
      }),
      providesTags: ['SoftwareRule'],
    }),
    /** Saves a rule. A change is a new rule that ends the old one (`replaces_id`), so two people cannot overwrite each other. */
    createSoftwareRule: build.mutation<
      SoftwareRuleCreateSerializersSoftwareRuleDetailDetailResponseRead,
      { body: SoftwareRuleCreate; idempotencyKey: string }
    >({
      query: ({ body, idempotencyKey }) => ({
        url: '/api/software-rules',
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body,
      }),
      invalidatesTags: ['SoftwareRule', 'SoftwareJob'],
    }),
    /** Pausing and ending also cancel the rule's jobs that no computer has begun. */
    actOnSoftwareRule: build.mutation<
      SoftwareRuleDetailSerializersSoftwareRuleDetailDetailResponseRead,
      { ruleId: string; action: 'pause' | 'resume' | 'end' }
    >({
      query: ({ ruleId, action }) => ({ url: `/api/software-rules/${ruleId}/actions/${action}`, method: 'POST' }),
      invalidatesTags: ['SoftwareRule', 'SoftwareJob', 'AgentCommand'],
    }),
  }),
});

export const {
  useGetComputingAgentsQuery,
  useGetAgentGrantsQuery,
  useIssueAgentGrantMutation,
  useReissueAgentGrantMutation,
  useRevokeAgentGrantMutation,
  useRetireAgentMutation,
  useGetAgentCommandsQuery,
  useGetAgentCommandQuery,
  useQueueAgentCommandMutation,
  useCancelAgentCommandMutation,
  useGetAgentSoftwareQuery,
  useGetSoftwarePackageQuery,
  useGetSoftwarePackagesQuery,
  useGetSoftwareComputersQuery,
  useGetSoftwareCatalogQuery,
  useCreateSoftwareBatchMutation,
  useGetSoftwareBatchQuery,
  useCancelSoftwareBatchMutation,
  useGetSoftwareOverviewQuery,
  useGetSoftwareBatchesQuery,
  useGetSoftwareBatchComputersQuery,
  useRetrySoftwareBatchMutation,
  useGetSoftwareRulesQuery,
  useGetSoftwareRuleQuery,
  useGetSoftwareRuleComputersQuery,
  useCreateSoftwareRuleMutation,
  useActOnSoftwareRuleMutation,
} = agentApi;

/** The backend's `{error: {message}}` envelope, or a sanitized fallback. */
export function agentErrorMessage(error: unknown, fallback: string): string {
  return getApiErrorMessage(error, fallback);
}
