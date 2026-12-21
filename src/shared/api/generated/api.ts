import { baseApi as api } from "@/shared/lib/api";
const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    agentCheckInBooking: build.mutation<
      AgentCheckInBookingApiResponse,
      AgentCheckInBookingApiArg
    >({
      query: (queryArg) => ({
        url: `/agent/bookings/actions/check-in`,
        method: "POST",
        body: queryArg.agentBookingValidationRequest,
      }),
    }),
    agentCompleteBooking: build.mutation<
      AgentCompleteBookingApiResponse,
      AgentCompleteBookingApiArg
    >({
      query: (queryArg) => ({
        url: `/agent/bookings/actions/complete`,
        method: "POST",
        body: queryArg.agentBookingValidationRequest,
      }),
    }),
    agentExtendBooking: build.mutation<
      AgentExtendBookingApiResponse,
      AgentExtendBookingApiArg
    >({
      query: (queryArg) => ({
        url: `/agent/bookings/actions/extend`,
        method: "POST",
        body: queryArg.agentBookingExtendRequest,
      }),
    }),
    agentValidateBooking: build.mutation<
      AgentValidateBookingApiResponse,
      AgentValidateBookingApiArg
    >({
      query: (queryArg) => ({
        url: `/agent/bookings/actions/validate`,
        method: "POST",
        body: queryArg.agentBookingValidationRequest,
      }),
    }),
    agentDeviceObservationsActionsReportCreate: build.mutation<
      AgentDeviceObservationsActionsReportCreateApiResponse,
      AgentDeviceObservationsActionsReportCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/agent/device-observations/actions/report`,
        method: "POST",
        body: queryArg.deviceObservationReport,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    enrollAgent: build.mutation<EnrollAgentApiResponse, EnrollAgentApiArg>({
      query: (queryArg) => ({
        url: `/agent/enrollments`,
        method: "POST",
        body: queryArg.enrollAgentRequest,
      }),
    }),
    agentReportActivity: build.mutation<
      AgentReportActivityApiResponse,
      AgentReportActivityApiArg
    >({
      query: (queryArg) => ({
        url: `/agent/equipment/activity`,
        method: "PATCH",
        body: queryArg.patchedAgentActivityReport,
      }),
    }),
    agentReportComputingProfile: build.mutation<
      AgentReportComputingProfileApiResponse,
      AgentReportComputingProfileApiArg
    >({
      query: (queryArg) => ({
        url: `/agent/equipment/computing-profile`,
        method: "PATCH",
        body: queryArg.patchedAgentComputingProfileReport,
      }),
    }),
    agentHeartbeat: build.mutation<
      AgentHeartbeatApiResponse,
      AgentHeartbeatApiArg
    >({
      query: (queryArg) => ({
        url: `/agent/heartbeat`,
        method: "POST",
        body: queryArg.agentHeartbeatRequest,
      }),
    }),
    getAgentInfo: build.query<GetAgentInfoApiResponse, GetAgentInfoApiArg>({
      query: () => ({ url: `/agent/info` }),
    }),
    agentLicenseChecksRetrieve: build.query<
      AgentLicenseChecksRetrieveApiResponse,
      AgentLicenseChecksRetrieveApiArg
    >({
      query: () => ({ url: `/agent/license-checks` }),
    }),
    agentLicenseChecksActionsReportCreateByCheckKey: build.mutation<
      AgentLicenseChecksActionsReportCreateByCheckKeyApiResponse,
      AgentLicenseChecksActionsReportCreateByCheckKeyApiArg
    >({
      query: (queryArg) => ({
        url: `/agent/license-checks/${queryArg.checkKey}/actions/report`,
        method: "POST",
        body: queryArg.licenseCheckRunReport,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    agentMonitoringPolicyRetrieve: build.query<
      AgentMonitoringPolicyRetrieveApiResponse,
      AgentMonitoringPolicyRetrieveApiArg
    >({
      query: () => ({ url: `/agent/monitoring-policy` }),
    }),
    agentRecordSessionLog: build.mutation<
      AgentRecordSessionLogApiResponse,
      AgentRecordSessionLogApiArg
    >({
      query: (queryArg) => ({
        url: `/agent/session-logs`,
        method: "POST",
        body: queryArg.agentSessionLogReport,
      }),
    }),
    agentReportStorageQuotas: build.mutation<
      AgentReportStorageQuotasApiResponse,
      AgentReportStorageQuotasApiArg
    >({
      query: (queryArg) => ({
        url: `/agent/storage-quotas`,
        method: "POST",
        body: queryArg.agentStorageQuotaReport,
      }),
    }),
    agentTelemetryConfigRetrieve: build.query<
      AgentTelemetryConfigRetrieveApiResponse,
      AgentTelemetryConfigRetrieveApiArg
    >({
      query: () => ({ url: `/agent/telemetry/config` }),
    }),
    agentTelemetryDiscoveriesCreate: build.mutation<
      AgentTelemetryDiscoveriesCreateApiResponse,
      AgentTelemetryDiscoveriesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/agent/telemetry/discoveries`,
        method: "POST",
        body: queryArg.discoveryReport,
      }),
    }),
    agentTelemetrySamplesBulkCreate: build.mutation<
      AgentTelemetrySamplesBulkCreateApiResponse,
      AgentTelemetrySamplesBulkCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/agent/telemetry/samples/bulk`,
        method: "POST",
        body: queryArg.telemetryBulk,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    agentCheckUserAccess: build.mutation<
      AgentCheckUserAccessApiResponse,
      AgentCheckUserAccessApiArg
    >({
      query: (queryArg) => ({
        url: `/agent/users/actions/check-access`,
        method: "POST",
        body: queryArg.agentUserAccessRequest,
      }),
    }),
    aadLoginCreate: build.mutation<
      AadLoginCreateApiResponse,
      AadLoginCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/aad-login`,
        method: "POST",
        body: queryArg.aadLogin,
      }),
    }),
    listAgents: build.query<ListAgentsApiResponse, ListAgentsApiArg>({
      query: (queryArg) => ({
        url: `/api/agents`,
        params: {
          equipment: queryArg.equipment,
          equipment_uid: queryArg.equipmentUid,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          state: queryArg.state,
        },
      }),
    }),
    createAgentGrant: build.mutation<
      CreateAgentGrantApiResponse,
      CreateAgentGrantApiArg
    >({
      query: (queryArg) => ({
        url: `/api/agents`,
        method: "POST",
        body: queryArg.createAgentGrantRequest,
      }),
    }),
    getAgentDetail: build.query<
      GetAgentDetailApiResponse,
      GetAgentDetailApiArg
    >({
      query: (queryArg) => ({ url: `/api/agents/${queryArg.id}` }),
    }),
    decommissionAgent: build.mutation<
      DecommissionAgentApiResponse,
      DecommissionAgentApiArg
    >({
      query: (queryArg) => ({
        url: `/api/agents/${queryArg.id}/actions/decommission`,
        method: "POST",
      }),
    }),
    revokeAgent: build.mutation<RevokeAgentApiResponse, RevokeAgentApiArg>({
      query: (queryArg) => ({
        url: `/api/agents/${queryArg.id}/actions/revoke`,
        method: "POST",
      }),
    }),
    listAgentGrants: build.query<
      ListAgentGrantsApiResponse,
      ListAgentGrantsApiArg
    >({
      query: (queryArg) => ({
        url: `/api/agents/${queryArg.id}/enrollment-grants`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    createAgentRecoveryGrant: build.mutation<
      CreateAgentRecoveryGrantApiResponse,
      CreateAgentRecoveryGrantApiArg
    >({
      query: (queryArg) => ({
        url: `/api/agents/${queryArg.id}/enrollment-grants`,
        method: "POST",
        body: queryArg.createGrantForAgentRequest,
      }),
    }),
    revokeAgentGrant: build.mutation<
      RevokeAgentGrantApiResponse,
      RevokeAgentGrantApiArg
    >({
      query: (queryArg) => ({
        url: `/api/agents/${queryArg.id}/enrollment-grants/${queryArg.grantId}/actions/revoke`,
        method: "POST",
      }),
    }),
    benchBookingCalendarFeedIcs: build.query<
      BenchBookingCalendarFeedIcsApiResponse,
      BenchBookingCalendarFeedIcsApiArg
    >({
      query: (queryArg) => ({
        url: `/api/calendar/bench-bookings/${queryArg.token}.ics`,
      }),
    }),
    csrfTokenRetrieve: build.query<
      CsrfTokenRetrieveApiResponse,
      CsrfTokenRetrieveApiArg
    >({
      query: () => ({ url: `/api/csrf-token` }),
    }),
    labsAnalyticsBenchGroupRetrieve: build.query<
      LabsAnalyticsBenchGroupRetrieveApiResponse,
      LabsAnalyticsBenchGroupRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/analytics/bench-group` }),
    }),
    labsAnalyticsBookedVsUsedRetrieve: build.query<
      LabsAnalyticsBookedVsUsedRetrieveApiResponse,
      LabsAnalyticsBookedVsUsedRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/booked-vs-used`,
        params: {
          ends_at_gte: queryArg.endsAtGte,
          starts_at_lt: queryArg.startsAtLt,
        },
      }),
    }),
    labsAnalyticsBookingRetrieve: build.query<
      LabsAnalyticsBookingRetrieveApiResponse,
      LabsAnalyticsBookingRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/booking`,
        params: {
          date_gte: queryArg.dateGte,
          date_lt: queryArg.dateLt,
          unit: queryArg.unit,
        },
      }),
    }),
    labsAnalyticsEquipmentAvailabilityRetrieve: build.query<
      LabsAnalyticsEquipmentAvailabilityRetrieveApiResponse,
      LabsAnalyticsEquipmentAvailabilityRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/equipment-availability`,
        params: {
          ends_at_gte: queryArg.endsAtGte,
          starts_at_lt: queryArg.startsAtLt,
        },
      }),
    }),
    labsAnalyticsFinanceExpenseTypeBreakdownRetrieve: build.query<
      LabsAnalyticsFinanceExpenseTypeBreakdownRetrieveApiResponse,
      LabsAnalyticsFinanceExpenseTypeBreakdownRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/finance/expense-type-breakdown`,
        params: {
          currency: queryArg.currency,
          month_gte: queryArg.monthGte,
          month_lt: queryArg.monthLt,
          timezone: queryArg.timezone,
        },
      }),
    }),
    labsAnalyticsFinanceMonthlyTrendsRetrieve: build.query<
      LabsAnalyticsFinanceMonthlyTrendsRetrieveApiResponse,
      LabsAnalyticsFinanceMonthlyTrendsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/finance/monthly-trends`,
        params: {
          currency: queryArg.currency,
          month_gte: queryArg.monthGte,
          month_lt: queryArg.monthLt,
          timezone: queryArg.timezone,
        },
      }),
    }),
    labsAnalyticsFinanceSummaryRetrieve: build.query<
      LabsAnalyticsFinanceSummaryRetrieveApiResponse,
      LabsAnalyticsFinanceSummaryRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/finance/summary`,
        params: {
          currency: queryArg.currency,
          month_gte: queryArg.monthGte,
          month_lt: queryArg.monthLt,
          timezone: queryArg.timezone,
        },
      }),
    }),
    labsAnalyticsLabCountRetrieve: build.query<
      LabsAnalyticsLabCountRetrieveApiResponse,
      LabsAnalyticsLabCountRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/lab-count`,
        params: {
          date_gte: queryArg.dateGte,
          date_lt: queryArg.dateLt,
          unit: queryArg.unit,
        },
      }),
    }),
    labsAnalyticsLabEfficiencyRetrieve: build.query<
      LabsAnalyticsLabEfficiencyRetrieveApiResponse,
      LabsAnalyticsLabEfficiencyRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/lab-efficiency`,
        params: {
          ends_at_gte: queryArg.endsAtGte,
          order: queryArg.order,
          starts_at_lt: queryArg.startsAtLt,
          top: queryArg.top,
        },
      }),
    }),
    labsAnalyticsLabEquipmentStatusRetrieve: build.query<
      LabsAnalyticsLabEquipmentStatusRetrieveApiResponse,
      LabsAnalyticsLabEquipmentStatusRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/analytics/lab-equipment-status` }),
    }),
    labsAnalyticsLabUsageByTimeframeRetrieve: build.query<
      LabsAnalyticsLabUsageByTimeframeRetrieveApiResponse,
      LabsAnalyticsLabUsageByTimeframeRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/lab-usage-by-timeframe`,
        params: {
          ends_at_gte: queryArg.endsAtGte,
          starts_at_lt: queryArg.startsAtLt,
        },
      }),
    }),
    labsAnalyticsLabVisitsRetrieve: build.query<
      LabsAnalyticsLabVisitsRetrieveApiResponse,
      LabsAnalyticsLabVisitsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/lab-visits`,
        params: {
          date_gte: queryArg.dateGte,
          date_lt: queryArg.dateLt,
          unit: queryArg.unit,
        },
      }),
    }),
    labsAnalyticsLabVisitsCreate: build.mutation<
      LabsAnalyticsLabVisitsCreateApiResponse,
      LabsAnalyticsLabVisitsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/lab-visits`,
        method: "POST",
        body: queryArg.labVisitLogCreate,
      }),
    }),
    labsAnalyticsNoShowsRetrieve: build.query<
      LabsAnalyticsNoShowsRetrieveApiResponse,
      LabsAnalyticsNoShowsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/no-shows`,
        params: {
          group_by: queryArg.groupBy,
          limit: queryArg.limit,
          starts_at_gte: queryArg.startsAtGte,
          starts_at_lt: queryArg.startsAtLt,
        },
      }),
    }),
    labsAnalyticsProjectUsageRetrieve: build.query<
      LabsAnalyticsProjectUsageRetrieveApiResponse,
      LabsAnalyticsProjectUsageRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/project-usage`,
        params: {
          ends_at_gte: queryArg.endsAtGte,
          order: queryArg.order,
          starts_at_lt: queryArg.startsAtLt,
          top: queryArg.top,
        },
      }),
    }),
    labsAnalyticsStorageQuotaRetrieve: build.query<
      LabsAnalyticsStorageQuotaRetrieveApiResponse,
      LabsAnalyticsStorageQuotaRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/storage-quota`,
        params: {
          log_date: queryArg.logDate,
          top: queryArg.top,
        },
      }),
    }),
    labsAnalyticsStorageQuotaCreate: build.mutation<
      LabsAnalyticsStorageQuotaCreateApiResponse,
      LabsAnalyticsStorageQuotaCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/storage-quota`,
        method: "POST",
        body: queryArg.storageQuotaCreate,
      }),
    }),
    labsAnalyticsUserBookingEfficiencyRetrieve: build.query<
      LabsAnalyticsUserBookingEfficiencyRetrieveApiResponse,
      LabsAnalyticsUserBookingEfficiencyRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/user-booking-efficiency`,
        params: {
          ends_at_gte: queryArg.endsAtGte,
          order: queryArg.order,
          starts_at_lt: queryArg.startsAtLt,
          top: queryArg.top,
        },
      }),
    }),
    labsAnalyticsUserCountRetrieve: build.query<
      LabsAnalyticsUserCountRetrieveApiResponse,
      LabsAnalyticsUserCountRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/user-count`,
        params: {
          date_gte: queryArg.dateGte,
          date_lt: queryArg.dateLt,
          unit: queryArg.unit,
        },
      }),
    }),
    labsAnalyticsUserLabUsageRetrieve: build.query<
      LabsAnalyticsUserLabUsageRetrieveApiResponse,
      LabsAnalyticsUserLabUsageRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/analytics/user-lab-usage`,
        params: {
          ends_at_gte: queryArg.endsAtGte,
          order: queryArg.order,
          starts_at_lt: queryArg.startsAtLt,
          top: queryArg.top,
        },
      }),
    }),
    labsAuditCatalogRetrieve: build.query<
      LabsAuditCatalogRetrieveApiResponse,
      LabsAuditCatalogRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/audit-catalog`,
        params: {
          changed_at_gte: queryArg.changedAtGte,
          cursor: queryArg.cursor,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsAuditSessionsRetrieve: build.query<
      LabsAuditSessionsRetrieveApiResponse,
      LabsAuditSessionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/audit-sessions`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
          scope_kind: queryArg.scopeKind,
          started_by_id: queryArg.startedById,
          status: queryArg.status,
        },
      }),
    }),
    labsAuditSessionsCreate: build.mutation<
      LabsAuditSessionsCreateApiResponse,
      LabsAuditSessionsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/audit-sessions`,
        method: "POST",
        body: queryArg.createAuditSessionRequest,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsAuditSessionsRetrieveBySessionId: build.query<
      LabsAuditSessionsRetrieveBySessionIdApiResponse,
      LabsAuditSessionsRetrieveBySessionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/audit-sessions/${queryArg.sessionId}`,
      }),
    }),
    labsAuditSessionsPartialUpdateBySessionId: build.mutation<
      LabsAuditSessionsPartialUpdateBySessionIdApiResponse,
      LabsAuditSessionsPartialUpdateBySessionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/audit-sessions/${queryArg.sessionId}`,
        method: "PATCH",
        body: queryArg.patchedUpdateAuditSessionRequest,
      }),
    }),
    labsAuditSessionsActionsCancelCreateBySessionId: build.mutation<
      LabsAuditSessionsActionsCancelCreateBySessionIdApiResponse,
      LabsAuditSessionsActionsCancelCreateBySessionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/audit-sessions/${queryArg.sessionId}/actions/cancel`,
        method: "POST",
        body: queryArg.auditSessionActionRequest,
      }),
    }),
    labsAuditSessionsActionsCompleteCreateBySessionId: build.mutation<
      LabsAuditSessionsActionsCompleteCreateBySessionIdApiResponse,
      LabsAuditSessionsActionsCompleteCreateBySessionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/audit-sessions/${queryArg.sessionId}/actions/complete`,
        method: "POST",
        body: queryArg.auditSessionActionRequest,
      }),
    }),
    labsAuditSessionsItemsRetrieveBySessionId: build.query<
      LabsAuditSessionsItemsRetrieveBySessionIdApiResponse,
      LabsAuditSessionsItemsRetrieveBySessionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/audit-sessions/${queryArg.sessionId}/items`,
        params: {
          membership: queryArg.membership,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          parent_uid: queryArg.parentUid,
          q: queryArg.q,
          resource_type: queryArg.resourceType,
          status: queryArg.status,
        },
      }),
    }),
    labsAuditSessionsScansCreateBySessionId: build.mutation<
      LabsAuditSessionsScansCreateBySessionIdApiResponse,
      LabsAuditSessionsScansCreateBySessionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/audit-sessions/${queryArg.sessionId}/scans`,
        method: "POST",
        body: queryArg.recordSessionScanRequest,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsAuditSessionsSummaryRetrieveBySessionId: build.query<
      LabsAuditSessionsSummaryRetrieveBySessionIdApiResponse,
      LabsAuditSessionsSummaryRetrieveBySessionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/audit-sessions/${queryArg.sessionId}/summary`,
      }),
    }),
    labsAuditSessionsPreviewRetrieve: build.query<
      LabsAuditSessionsPreviewRetrieveApiResponse,
      LabsAuditSessionsPreviewRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/audit-sessions/preview`,
        params: {
          bench_group_id: queryArg.benchGroupId,
          department_id: queryArg.departmentId,
          equipment_category_id: queryArg.equipmentCategoryId,
          equipment_kind_id: queryArg.equipmentKindId,
          group_id: queryArg.groupId,
          include_descendants: queryArg.includeDescendants,
          include_inactive: queryArg.includeInactive,
          include_licenses: queryArg.includeLicenses,
          license_category_id: queryArg.licenseCategoryId,
          owner_id: queryArg.ownerId,
          resource_types: queryArg.resourceTypes,
          resource_uids: queryArg.resourceUids,
          root_bench_id: queryArg.rootBenchId,
          root_building_id: queryArg.rootBuildingId,
          root_room_id: queryArg.rootRoomId,
          root_station_id: queryArg.rootStationId,
          scope_kind: queryArg.scopeKind,
          source_session_id: queryArg.sourceSessionId,
        },
      }),
    }),
    labsAuditsRetrieve: build.query<
      LabsAuditsRetrieveApiResponse,
      LabsAuditsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/audits`,
        params: {
          audited_at_gte: queryArg.auditedAtGte,
          audited_at_lt: queryArg.auditedAtLt,
          auditor_id: queryArg.auditorId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
          resource_type: queryArg.resourceType,
          result: queryArg.result,
          session_id: queryArg.sessionId,
        },
      }),
    }),
    labsAuditsRetrieveByAuditId: build.query<
      LabsAuditsRetrieveByAuditIdApiResponse,
      LabsAuditsRetrieveByAuditIdApiArg
    >({
      query: (queryArg) => ({ url: `/api/labs/audits/${queryArg.auditId}` }),
    }),
    labsAuditsPartialUpdateByAuditId: build.mutation<
      LabsAuditsPartialUpdateByAuditIdApiResponse,
      LabsAuditsPartialUpdateByAuditIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/audits/${queryArg.auditId}`,
        method: "PATCH",
        body: queryArg.patchedUpdateResourceAuditRequest,
      }),
    }),
    labsAuditsDestroyByAuditId: build.mutation<
      LabsAuditsDestroyByAuditIdApiResponse,
      LabsAuditsDestroyByAuditIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/audits/${queryArg.auditId}`,
        method: "DELETE",
      }),
    }),
    labsBenchBookingSeriesCreate: build.mutation<
      LabsBenchBookingSeriesCreateApiResponse,
      LabsBenchBookingSeriesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-booking-series`,
        method: "POST",
        body: queryArg.benchBookingSeriesCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsBenchBookingSeriesRetrieveBySeriesId: build.query<
      LabsBenchBookingSeriesRetrieveBySeriesIdApiResponse,
      LabsBenchBookingSeriesRetrieveBySeriesIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-booking-series/${queryArg.seriesId}`,
      }),
    }),
    labsBenchBookingSeriesActionsCancelCreateBySeriesId: build.mutation<
      LabsBenchBookingSeriesActionsCancelCreateBySeriesIdApiResponse,
      LabsBenchBookingSeriesActionsCancelCreateBySeriesIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-booking-series/${queryArg.seriesId}/actions/cancel`,
        method: "POST",
        body: queryArg.benchBookingSeriesCancel,
      }),
    }),
    labsBenchBookingSeriesActionsCheckCreate: build.mutation<
      LabsBenchBookingSeriesActionsCheckCreateApiResponse,
      LabsBenchBookingSeriesActionsCheckCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-booking-series/actions/check`,
        method: "POST",
        body: queryArg.benchBookingSeriesRule,
      }),
    }),
    labsBenchBookingsRetrieve: build.query<
      LabsBenchBookingsRetrieveApiResponse,
      LabsBenchBookingsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-bookings`,
        params: {
          approval_status: queryArg.approvalStatus,
          bench_id: queryArg.benchId,
          booking_code: queryArg.bookingCode,
          creator_id: queryArg.creatorId,
          ends_at_gte: queryArg.endsAtGte,
          ordering: queryArg.ordering,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          project_id: queryArg.projectId,
          q: queryArg.q,
          starts_at_lt: queryArg.startsAtLt,
          status: queryArg.status,
          view_side: queryArg.viewSide,
        },
      }),
    }),
    labsBenchBookingsCreate: build.mutation<
      LabsBenchBookingsCreateApiResponse,
      LabsBenchBookingsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-bookings`,
        method: "POST",
        body: queryArg.benchBookingCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsBenchBookingsRetrieveByBookingId: build.query<
      LabsBenchBookingsRetrieveByBookingIdApiResponse,
      LabsBenchBookingsRetrieveByBookingIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-bookings/${queryArg.bookingId}`,
      }),
    }),
    labsBenchBookingsPartialUpdateByBookingId: build.mutation<
      LabsBenchBookingsPartialUpdateByBookingIdApiResponse,
      LabsBenchBookingsPartialUpdateByBookingIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-bookings/${queryArg.bookingId}`,
        method: "PATCH",
        body: queryArg.patchedBenchBookingUpdate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsBenchBookingsActionsApproveCreateByBookingId: build.mutation<
      LabsBenchBookingsActionsApproveCreateByBookingIdApiResponse,
      LabsBenchBookingsActionsApproveCreateByBookingIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-bookings/${queryArg.bookingId}/actions/approve`,
        method: "POST",
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsBenchBookingsActionsCancelCreateByBookingId: build.mutation<
      LabsBenchBookingsActionsCancelCreateByBookingIdApiResponse,
      LabsBenchBookingsActionsCancelCreateByBookingIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-bookings/${queryArg.bookingId}/actions/cancel`,
        method: "POST",
        body: queryArg.benchBookingCancelAction,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsBenchBookingsActionsCompleteCreateByBookingId: build.mutation<
      LabsBenchBookingsActionsCompleteCreateByBookingIdApiResponse,
      LabsBenchBookingsActionsCompleteCreateByBookingIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-bookings/${queryArg.bookingId}/actions/complete`,
        method: "POST",
      }),
    }),
    labsBenchBookingsActionsFollowCreateByBookingId: build.mutation<
      LabsBenchBookingsActionsFollowCreateByBookingIdApiResponse,
      LabsBenchBookingsActionsFollowCreateByBookingIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-bookings/${queryArg.bookingId}/actions/follow`,
        method: "POST",
      }),
    }),
    labsBenchBookingsActionsRejectCreateByBookingId: build.mutation<
      LabsBenchBookingsActionsRejectCreateByBookingIdApiResponse,
      LabsBenchBookingsActionsRejectCreateByBookingIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-bookings/${queryArg.bookingId}/actions/reject`,
        method: "POST",
        body: queryArg.benchBookingRejectAction,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsBenchBookingsActionsCheckCreate: build.mutation<
      LabsBenchBookingsActionsCheckCreateApiResponse,
      LabsBenchBookingsActionsCheckCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-bookings/actions/check`,
        method: "POST",
        body: queryArg.benchBookingCheckRequest,
      }),
    }),
    labsBenchBookingsCalendarFeedRetrieve: build.query<
      LabsBenchBookingsCalendarFeedRetrieveApiResponse,
      LabsBenchBookingsCalendarFeedRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/bench-bookings/calendar-feed` }),
    }),
    labsBenchBookingsCalendarFeedActionsDisableCreate: build.mutation<
      LabsBenchBookingsCalendarFeedActionsDisableCreateApiResponse,
      LabsBenchBookingsCalendarFeedActionsDisableCreateApiArg
    >({
      query: () => ({
        url: `/api/labs/bench-bookings/calendar-feed/actions/disable`,
        method: "POST",
      }),
    }),
    labsBenchBookingsCalendarFeedActionsResetCreate: build.mutation<
      LabsBenchBookingsCalendarFeedActionsResetCreateApiResponse,
      LabsBenchBookingsCalendarFeedActionsResetCreateApiArg
    >({
      query: () => ({
        url: `/api/labs/bench-bookings/calendar-feed/actions/reset`,
        method: "POST",
      }),
    }),
    labsBenchBookingsCodeRetrieveByBookingCode: build.query<
      LabsBenchBookingsCodeRetrieveByBookingCodeApiResponse,
      LabsBenchBookingsCodeRetrieveByBookingCodeApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-bookings/code/${queryArg.bookingCode}`,
      }),
    }),
    labsBenchBookingsCodePartialUpdateByBookingCode: build.mutation<
      LabsBenchBookingsCodePartialUpdateByBookingCodeApiResponse,
      LabsBenchBookingsCodePartialUpdateByBookingCodeApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-bookings/code/${queryArg.bookingCode}`,
        method: "PATCH",
        body: queryArg.patchedBenchBookingUpdate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsBenchBookingsCodeActionsCancelCreateByBookingCode: build.mutation<
      LabsBenchBookingsCodeActionsCancelCreateByBookingCodeApiResponse,
      LabsBenchBookingsCodeActionsCancelCreateByBookingCodeApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-bookings/code/${queryArg.bookingCode}/actions/cancel`,
        method: "POST",
        body: queryArg.benchBookingCancelAction,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsBenchBookingsPolicyRetrieve: build.query<
      LabsBenchBookingsPolicyRetrieveApiResponse,
      LabsBenchBookingsPolicyRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/bench-bookings/policy` }),
    }),
    labsBenchBookingsReferenceDataProjectsRetrieve: build.query<
      LabsBenchBookingsReferenceDataProjectsRetrieveApiResponse,
      LabsBenchBookingsReferenceDataProjectsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-bookings/reference-data/projects`,
        params: {
          is_active: queryArg.isActive,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsBenchBookingsReferenceDataProjectsCreate: build.mutation<
      LabsBenchBookingsReferenceDataProjectsCreateApiResponse,
      LabsBenchBookingsReferenceDataProjectsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-bookings/reference-data/projects`,
        method: "POST",
        body: queryArg.labProjectCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsBenchBookingsReferenceDataProjectsRetrieveByReferenceId: build.query<
      LabsBenchBookingsReferenceDataProjectsRetrieveByReferenceIdApiResponse,
      LabsBenchBookingsReferenceDataProjectsRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-bookings/reference-data/projects/${queryArg.referenceId}`,
      }),
    }),
    labsBenchGroupsRetrieve: build.query<
      LabsBenchGroupsRetrieveApiResponse,
      LabsBenchGroupsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-groups`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsBenchGroupsCreate: build.mutation<
      LabsBenchGroupsCreateApiResponse,
      LabsBenchGroupsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-groups`,
        method: "POST",
        body: queryArg.benchReferenceWrite,
      }),
    }),
    labsBenchGroupsRetrieveByReferenceId: build.query<
      LabsBenchGroupsRetrieveByReferenceIdApiResponse,
      LabsBenchGroupsRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-groups/${queryArg.referenceId}`,
      }),
    }),
    labsBenchGroupsPartialUpdateByReferenceId: build.mutation<
      LabsBenchGroupsPartialUpdateByReferenceIdApiResponse,
      LabsBenchGroupsPartialUpdateByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-groups/${queryArg.referenceId}`,
        method: "PATCH",
        body: queryArg.patchedBenchReferenceWrite,
      }),
    }),
    labsBenchGroupsDestroyByReferenceId: build.mutation<
      LabsBenchGroupsDestroyByReferenceIdApiResponse,
      LabsBenchGroupsDestroyByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-groups/${queryArg.referenceId}`,
        method: "DELETE",
      }),
    }),
    labsBenchGroupsOptionsRetrieve: build.query<
      LabsBenchGroupsOptionsRetrieveApiResponse,
      LabsBenchGroupsOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-groups/options`,
        params: {
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsBenchSetupTemplatesRetrieve: build.query<
      LabsBenchSetupTemplatesRetrieveApiResponse,
      LabsBenchSetupTemplatesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-setup-templates`,
        params: {
          bench_type: queryArg.benchType,
          is_active: queryArg.isActive,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsBenchSetupTemplatesCreate: build.mutation<
      LabsBenchSetupTemplatesCreateApiResponse,
      LabsBenchSetupTemplatesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-setup-templates`,
        method: "POST",
        body: queryArg.benchSetupTemplateWrite,
      }),
    }),
    labsBenchSetupTemplatesRetrieveByTemplateId: build.query<
      LabsBenchSetupTemplatesRetrieveByTemplateIdApiResponse,
      LabsBenchSetupTemplatesRetrieveByTemplateIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-setup-templates/${queryArg.templateId}`,
      }),
    }),
    labsBenchSetupTemplatesUpdateByTemplateId: build.mutation<
      LabsBenchSetupTemplatesUpdateByTemplateIdApiResponse,
      LabsBenchSetupTemplatesUpdateByTemplateIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-setup-templates/${queryArg.templateId}`,
        method: "PUT",
        body: queryArg.benchSetupTemplateWrite,
      }),
    }),
    labsBenchSetupTemplatesDestroyByTemplateId: build.mutation<
      LabsBenchSetupTemplatesDestroyByTemplateIdApiResponse,
      LabsBenchSetupTemplatesDestroyByTemplateIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-setup-templates/${queryArg.templateId}`,
        method: "DELETE",
      }),
    }),
    labsBenchSetupTemplatesCheckRetrieveByTemplateId: build.query<
      LabsBenchSetupTemplatesCheckRetrieveByTemplateIdApiResponse,
      LabsBenchSetupTemplatesCheckRetrieveByTemplateIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-setup-templates/${queryArg.templateId}/check`,
        params: {
          bench_id: queryArg.benchId,
        },
      }),
    }),
    labsBenchSlotWatchesRetrieve: build.query<
      LabsBenchSlotWatchesRetrieveApiResponse,
      LabsBenchSlotWatchesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-slot-watches`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          status: queryArg.status,
          updated_at_gte: queryArg.updatedAtGte,
        },
      }),
    }),
    labsBenchSlotWatchesCreate: build.mutation<
      LabsBenchSlotWatchesCreateApiResponse,
      LabsBenchSlotWatchesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-slot-watches`,
        method: "POST",
        body: queryArg.benchSlotWatchCreate,
      }),
    }),
    labsBenchSlotWatchesRetrieveByWatchId: build.query<
      LabsBenchSlotWatchesRetrieveByWatchIdApiResponse,
      LabsBenchSlotWatchesRetrieveByWatchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-slot-watches/${queryArg.watchId}`,
      }),
    }),
    labsBenchSlotWatchesActionsCancelCreateByWatchId: build.mutation<
      LabsBenchSlotWatchesActionsCancelCreateByWatchIdApiResponse,
      LabsBenchSlotWatchesActionsCancelCreateByWatchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-slot-watches/${queryArg.watchId}/actions/cancel`,
        method: "POST",
      }),
    }),
    labsBenchTypesRetrieve: build.query<
      LabsBenchTypesRetrieveApiResponse,
      LabsBenchTypesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-types`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsBenchTypesCreate: build.mutation<
      LabsBenchTypesCreateApiResponse,
      LabsBenchTypesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-types`,
        method: "POST",
        body: queryArg.benchReferenceWrite,
      }),
    }),
    labsBenchTypesRetrieveByReferenceId: build.query<
      LabsBenchTypesRetrieveByReferenceIdApiResponse,
      LabsBenchTypesRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-types/${queryArg.referenceId}`,
      }),
    }),
    labsBenchTypesPartialUpdateByReferenceId: build.mutation<
      LabsBenchTypesPartialUpdateByReferenceIdApiResponse,
      LabsBenchTypesPartialUpdateByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-types/${queryArg.referenceId}`,
        method: "PATCH",
        body: queryArg.patchedBenchReferenceWrite,
      }),
    }),
    labsBenchTypesDestroyByReferenceId: build.mutation<
      LabsBenchTypesDestroyByReferenceIdApiResponse,
      LabsBenchTypesDestroyByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-types/${queryArg.referenceId}`,
        method: "DELETE",
      }),
    }),
    labsBenchTypesOptionsRetrieve: build.query<
      LabsBenchTypesOptionsRetrieveApiResponse,
      LabsBenchTypesOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/bench-types/options`,
        params: {
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsBenchesRetrieve: build.query<
      LabsBenchesRetrieveApiResponse,
      LabsBenchesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches`,
        params: {
          activity_status: queryArg.activityStatus,
          bench_group_id: queryArg.benchGroupId,
          condition: queryArg.condition,
          created_at_gte: queryArg.createdAtGte,
          created_at_lt: queryArg.createdAtLt,
          favorite: queryArg.favorite,
          group_id: queryArg.groupId,
          id: queryArg.id,
          lifecycle_status: queryArg.lifecycleStatus,
          ordering: queryArg.ordering,
          owner_id: queryArg.ownerId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
          setup_location_id: queryArg.setupLocationId,
          type_id: queryArg.typeId,
        },
      }),
    }),
    labsBenchesCreate: build.mutation<
      LabsBenchesCreateApiResponse,
      LabsBenchesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches`,
        method: "POST",
        body: queryArg.benchCreate,
      }),
    }),
    labsBenchesRetrieveByBenchId: build.query<
      LabsBenchesRetrieveByBenchIdApiResponse,
      LabsBenchesRetrieveByBenchIdApiArg
    >({
      query: (queryArg) => ({ url: `/api/labs/benches/${queryArg.benchId}` }),
    }),
    labsBenchesUpdateByBenchId: build.mutation<
      LabsBenchesUpdateByBenchIdApiResponse,
      LabsBenchesUpdateByBenchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.benchId}`,
        method: "PUT",
        body: queryArg.benchUpdate,
      }),
    }),
    labsBenchesPartialUpdateByBenchId: build.mutation<
      LabsBenchesPartialUpdateByBenchIdApiResponse,
      LabsBenchesPartialUpdateByBenchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.benchId}`,
        method: "PATCH",
        body: queryArg.patchedBenchUpdate,
      }),
    }),
    labsBenchesDestroyByBenchId: build.mutation<
      LabsBenchesDestroyByBenchIdApiResponse,
      LabsBenchesDestroyByBenchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.benchId}`,
        method: "DELETE",
      }),
    }),
    labsBenchesActionsChangeLifecycleCreateByBenchId: build.mutation<
      LabsBenchesActionsChangeLifecycleCreateByBenchIdApiResponse,
      LabsBenchesActionsChangeLifecycleCreateByBenchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.benchId}/actions/change-lifecycle`,
        method: "POST",
        body: queryArg.benchLifecycleWrite,
      }),
    }),
    labsBenchesActionsFavoriteCreateByBenchId: build.mutation<
      LabsBenchesActionsFavoriteCreateByBenchIdApiResponse,
      LabsBenchesActionsFavoriteCreateByBenchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.benchId}/actions/favorite`,
        method: "POST",
      }),
    }),
    labsBenchesActionsFavoriteDestroyByBenchId: build.mutation<
      LabsBenchesActionsFavoriteDestroyByBenchIdApiResponse,
      LabsBenchesActionsFavoriteDestroyByBenchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.benchId}/actions/favorite`,
        method: "DELETE",
      }),
    }),
    labsBenchesActionsForceDeleteCreateByBenchId: build.mutation<
      LabsBenchesActionsForceDeleteCreateByBenchIdApiResponse,
      LabsBenchesActionsForceDeleteCreateByBenchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.benchId}/actions/force-delete`,
        method: "POST",
        body: queryArg.benchForceDelete,
      }),
    }),
    labsBenchesActionsPlaceCreateByBenchId: build.mutation<
      LabsBenchesActionsPlaceCreateByBenchIdApiResponse,
      LabsBenchesActionsPlaceCreateByBenchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.benchId}/actions/place`,
        method: "POST",
        body: queryArg.benchPlacement,
      }),
    }),
    labsBenchesActionsPlacePartialUpdateByBenchId: build.mutation<
      LabsBenchesActionsPlacePartialUpdateByBenchIdApiResponse,
      LabsBenchesActionsPlacePartialUpdateByBenchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.benchId}/actions/place`,
        method: "PATCH",
        body: queryArg.patchedBenchPlacement,
      }),
    }),
    labsBenchesEquipmentRetrieveByBenchId: build.query<
      LabsBenchesEquipmentRetrieveByBenchIdApiResponse,
      LabsBenchesEquipmentRetrieveByBenchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.benchId}/equipment`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsBenchesEquipmentCandidatesRetrieveByBenchId: build.query<
      LabsBenchesEquipmentCandidatesRetrieveByBenchIdApiResponse,
      LabsBenchesEquipmentCandidatesRetrieveByBenchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.benchId}/equipment-candidates`,
        params: {
          category: queryArg.category,
          kind: queryArg.kind,
          manufacturer: queryArg.manufacturer,
          near: queryArg.near,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          product_model_id: queryArg.productModelId,
          q: queryArg.q,
          readiness: queryArg.readiness,
          type: queryArg["type"],
        },
      }),
    }),
    labsBenchesImageRetrieveByBenchId: build.query<
      LabsBenchesImageRetrieveByBenchIdApiResponse,
      LabsBenchesImageRetrieveByBenchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.benchId}/image`,
      }),
    }),
    labsBenchesImageUpdateByBenchId: build.mutation<
      LabsBenchesImageUpdateByBenchIdApiResponse,
      LabsBenchesImageUpdateByBenchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.benchId}/image`,
        method: "PUT",
        body: queryArg.resourceImageUpload,
      }),
    }),
    labsBenchesImageDestroyByBenchId: build.mutation<
      LabsBenchesImageDestroyByBenchIdApiResponse,
      LabsBenchesImageDestroyByBenchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.benchId}/image`,
        method: "DELETE",
      }),
    }),
    labsBenchesLayoutRetrieveByBenchId: build.query<
      LabsBenchesLayoutRetrieveByBenchIdApiResponse,
      LabsBenchesLayoutRetrieveByBenchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.benchId}/layout`,
      }),
    }),
    labsBenchesLayoutUpdateByBenchId: build.mutation<
      LabsBenchesLayoutUpdateByBenchIdApiResponse,
      LabsBenchesLayoutUpdateByBenchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.benchId}/layout`,
        method: "PUT",
        body: queryArg.benchLayoutWrite,
      }),
    }),
    labsBenchesAssessmentRetrieveById: build.query<
      LabsBenchesAssessmentRetrieveByIdApiResponse,
      LabsBenchesAssessmentRetrieveByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.id}/assessment`,
        params: {
          date_gte: queryArg.dateGte,
          date_lt: queryArg.dateLt,
        },
      }),
    }),
    labsBenchesProfileRetrieveById: build.query<
      LabsBenchesProfileRetrieveByIdApiResponse,
      LabsBenchesProfileRetrieveByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.id}/profile`,
        params: {
          date_gte: queryArg.dateGte,
          date_lt: queryArg.dateLt,
        },
      }),
    }),
    labsBenchesVisualModelRetrieveById: build.query<
      LabsBenchesVisualModelRetrieveByIdApiResponse,
      LabsBenchesVisualModelRetrieveByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.id}/visual-model`,
      }),
    }),
    labsBenchesVisualModelUpdateById: build.mutation<
      LabsBenchesVisualModelUpdateByIdApiResponse,
      LabsBenchesVisualModelUpdateByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.id}/visual-model`,
        method: "PUT",
        body: queryArg.selectionWrite,
      }),
    }),
    labsBenchesWeeklyUsageRetrieveById: build.query<
      LabsBenchesWeeklyUsageRetrieveByIdApiResponse,
      LabsBenchesWeeklyUsageRetrieveByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.id}/weekly-usage`,
      }),
    }),
    labsBenchesMappingRetrieveByResourceId: build.query<
      LabsBenchesMappingRetrieveByResourceIdApiResponse,
      LabsBenchesMappingRetrieveByResourceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/${queryArg.resourceId}/mapping`,
        params: {
          benches_cursor: queryArg.benchesCursor,
          equipment_cursor: queryArg.equipmentCursor,
          license_assignments_cursor: queryArg.licenseAssignmentsCursor,
          licenses_cursor: queryArg.licensesCursor,
          page_size: queryArg.pageSize,
          room_slots_cursor: queryArg.roomSlotsCursor,
          rooms_cursor: queryArg.roomsCursor,
          station_slots_cursor: queryArg.stationSlotsCursor,
          stations_cursor: queryArg.stationsCursor,
        },
      }),
    }),
    labsBenchesAvailabilityRetrieve: build.query<
      LabsBenchesAvailabilityRetrieveApiResponse,
      LabsBenchesAvailabilityRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/availability`,
        params: {
          bench_group_id: queryArg.benchGroupId,
          bench_id: queryArg.benchId,
          ends_at: queryArg.endsAt,
          free_minutes_min: queryArg.freeMinutesMin,
          has_computing: queryArg.hasComputing,
          limit: queryArg.limit,
          mode: queryArg.mode,
          q: queryArg.q,
          setup_location_id: queryArg.setupLocationId,
          starts_at: queryArg.startsAt,
          type_id: queryArg.typeId,
        },
      }),
    }),
    labsBenchesBookingChoicesRetrieve: build.query<
      LabsBenchesBookingChoicesRetrieveApiResponse,
      LabsBenchesBookingChoicesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/booking-choices`,
        params: {
          has_computing: queryArg.hasComputing,
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsBenchesFiltersRetrieve: build.query<
      LabsBenchesFiltersRetrieveApiResponse,
      LabsBenchesFiltersRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/filters`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsBenchesOptionsRetrieve: build.query<
      LabsBenchesOptionsRetrieveApiResponse,
      LabsBenchesOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/options`,
        params: {
          bench_group_id: queryArg.benchGroupId,
          favorite: queryArg.favorite,
          include_ids: queryArg.includeIds,
          lifecycle_status: queryArg.lifecycleStatus,
          q: queryArg.q,
          setup_location_id: queryArg.setupLocationId,
          type_id: queryArg.typeId,
        },
      }),
    }),
    labsBenchesReferenceDataRetrieve: build.query<
      LabsBenchesReferenceDataRetrieveApiResponse,
      LabsBenchesReferenceDataRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/benches/reference-data` }),
    }),
    labsBenchesReferenceDataGroupsRetrieve: build.query<
      LabsBenchesReferenceDataGroupsRetrieveApiResponse,
      LabsBenchesReferenceDataGroupsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/reference-data/groups`,
        params: {
          is_active: queryArg.isActive,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsBenchesReferenceDataGroupsCreate: build.mutation<
      LabsBenchesReferenceDataGroupsCreateApiResponse,
      LabsBenchesReferenceDataGroupsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/reference-data/groups`,
        method: "POST",
        body: queryArg.benchGroupCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsBenchesReferenceDataGroupsRetrieveByReferenceId: build.query<
      LabsBenchesReferenceDataGroupsRetrieveByReferenceIdApiResponse,
      LabsBenchesReferenceDataGroupsRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/reference-data/groups/${queryArg.referenceId}`,
      }),
    }),
    labsBenchesReferenceDataTypesRetrieve: build.query<
      LabsBenchesReferenceDataTypesRetrieveApiResponse,
      LabsBenchesReferenceDataTypesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/reference-data/types`,
        params: {
          is_active: queryArg.isActive,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsBenchesReferenceDataTypesCreate: build.mutation<
      LabsBenchesReferenceDataTypesCreateApiResponse,
      LabsBenchesReferenceDataTypesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/reference-data/types`,
        method: "POST",
        body: queryArg.benchTypeCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsBenchesReferenceDataTypesRetrieveByReferenceId: build.query<
      LabsBenchesReferenceDataTypesRetrieveByReferenceIdApiResponse,
      LabsBenchesReferenceDataTypesRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/benches/reference-data/types/${queryArg.referenceId}`,
      }),
    }),
    labsBenchesStatusSummaryRetrieve: build.query<
      LabsBenchesStatusSummaryRetrieveApiResponse,
      LabsBenchesStatusSummaryRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/benches/status-summary` }),
    }),
    labsBuildingsRetrieve: build.query<
      LabsBuildingsRetrieveApiResponse,
      LabsBuildingsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/buildings`,
        params: {
          city_id: queryArg.cityId,
          include_ids: queryArg.includeIds,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsBuildingsRetrieveByBuildingId: build.query<
      LabsBuildingsRetrieveByBuildingIdApiResponse,
      LabsBuildingsRetrieveByBuildingIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/buildings/${queryArg.buildingId}`,
      }),
    }),
    labsBuildingsOptionsRetrieve: build.query<
      LabsBuildingsOptionsRetrieveApiResponse,
      LabsBuildingsOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/buildings/options`,
        params: {
          city_id: queryArg.cityId,
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsCitiesRetrieve: build.query<
      LabsCitiesRetrieveApiResponse,
      LabsCitiesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/cities`,
        params: {
          country_id: queryArg.countryId,
          include_ids: queryArg.includeIds,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsCitiesRetrieveByCityId: build.query<
      LabsCitiesRetrieveByCityIdApiResponse,
      LabsCitiesRetrieveByCityIdApiArg
    >({
      query: (queryArg) => ({ url: `/api/labs/cities/${queryArg.cityId}` }),
    }),
    labsCitiesOptionsRetrieve: build.query<
      LabsCitiesOptionsRetrieveApiResponse,
      LabsCitiesOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/cities/options`,
        params: {
          country_id: queryArg.countryId,
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsCountriesRetrieve: build.query<
      LabsCountriesRetrieveApiResponse,
      LabsCountriesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/countries`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsCountriesRetrieveByCountryId: build.query<
      LabsCountriesRetrieveByCountryIdApiResponse,
      LabsCountriesRetrieveByCountryIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/countries/${queryArg.countryId}`,
      }),
    }),
    labsCountriesOptionsRetrieve: build.query<
      LabsCountriesOptionsRetrieveApiResponse,
      LabsCountriesOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/countries/options`,
        params: {
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsCurrenciesRetrieve: build.query<
      LabsCurrenciesRetrieveApiResponse,
      LabsCurrenciesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/currencies`,
        params: {
          include_inactive: queryArg.includeInactive,
        },
      }),
    }),
    labsDashboardRetrieve: build.query<
      LabsDashboardRetrieveApiResponse,
      LabsDashboardRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/dashboard`,
        params: {
          activity_status: queryArg.activityStatus,
          bench_group: queryArg.benchGroup,
          condition: queryArg.condition,
          has_computing: queryArg.hasComputing,
          is_booked: queryArg.isBooked,
          is_favorite: queryArg.isFavorite,
          is_mapped: queryArg.isMapped,
          lifecycle_status: queryArg.lifecycleStatus,
          location: queryArg.location,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsDashboardBenchesRetrieveByBenchId: build.query<
      LabsDashboardBenchesRetrieveByBenchIdApiResponse,
      LabsDashboardBenchesRetrieveByBenchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/dashboard/benches/${queryArg.benchId}`,
      }),
    }),
    labsDashboardRoomsRetrieve: build.query<
      LabsDashboardRoomsRetrieveApiResponse,
      LabsDashboardRoomsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/dashboard/rooms`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsDashboardRoomsLayoutRetrieveByResourceId: build.query<
      LabsDashboardRoomsLayoutRetrieveByResourceIdApiResponse,
      LabsDashboardRoomsLayoutRetrieveByResourceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/dashboard/rooms/${queryArg.resourceId}/layout`,
        params: {
          benches_cursor: queryArg.benchesCursor,
          equipment_cursor: queryArg.equipmentCursor,
          page_size: queryArg.pageSize,
          room_slots_cursor: queryArg.roomSlotsCursor,
          rooms_cursor: queryArg.roomsCursor,
          station_slots_cursor: queryArg.stationSlotsCursor,
          stations_cursor: queryArg.stationsCursor,
        },
      }),
    }),
    labsDashboardSummaryRetrieve: build.query<
      LabsDashboardSummaryRetrieveApiResponse,
      LabsDashboardSummaryRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/dashboard/summary` }),
    }),
    labsDcimContainmentZonesPartialUpdateByZoneId: build.mutation<
      LabsDcimContainmentZonesPartialUpdateByZoneIdApiResponse,
      LabsDcimContainmentZonesPartialUpdateByZoneIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/dcim-containment-zones/${queryArg.zoneId}`,
        method: "PATCH",
        body: queryArg.patchedDcimContainmentZoneUpdate,
      }),
    }),
    labsDcimContainmentZonesDestroyByZoneId: build.mutation<
      LabsDcimContainmentZonesDestroyByZoneIdApiResponse,
      LabsDcimContainmentZonesDestroyByZoneIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/dcim-containment-zones/${queryArg.zoneId}`,
        method: "DELETE",
      }),
    }),
    labsDcimLinksPartialUpdateByLinkId: build.mutation<
      LabsDcimLinksPartialUpdateByLinkIdApiResponse,
      LabsDcimLinksPartialUpdateByLinkIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/dcim-links/${queryArg.linkId}`,
        method: "PATCH",
        body: queryArg.patchedDcimLinkUpdate,
      }),
    }),
    labsDcimLinksDestroyByLinkId: build.mutation<
      LabsDcimLinksDestroyByLinkIdApiResponse,
      LabsDcimLinksDestroyByLinkIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/dcim-links/${queryArg.linkId}`,
        method: "DELETE",
      }),
    }),
    labsDcimNodesPartialUpdateByNodeId: build.mutation<
      LabsDcimNodesPartialUpdateByNodeIdApiResponse,
      LabsDcimNodesPartialUpdateByNodeIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/dcim-nodes/${queryArg.nodeId}`,
        method: "PATCH",
        body: queryArg.patchedDcimNodeUpdate,
      }),
    }),
    labsDcimNodesDestroyByNodeId: build.mutation<
      LabsDcimNodesDestroyByNodeIdApiResponse,
      LabsDcimNodesDestroyByNodeIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/dcim-nodes/${queryArg.nodeId}`,
        method: "DELETE",
      }),
    }),
    labsDepartmentsRetrieve: build.query<
      LabsDepartmentsRetrieveApiResponse,
      LabsDepartmentsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/departments`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsDepartmentsRetrieveByDepartmentId: build.query<
      LabsDepartmentsRetrieveByDepartmentIdApiResponse,
      LabsDepartmentsRetrieveByDepartmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/departments/${queryArg.departmentId}`,
      }),
    }),
    labsDepartmentsOptionsRetrieve: build.query<
      LabsDepartmentsOptionsRetrieveApiResponse,
      LabsDepartmentsOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/departments/options`,
        params: {
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsDeviceConnectionsRetrieve: build.query<
      LabsDeviceConnectionsRetrieveApiResponse,
      LabsDeviceConnectionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/device-connections`,
        params: {
          bench_id: queryArg.benchId,
          computing_id: queryArg.computingId,
          is_attention_required: queryArg.isAttentionRequired,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
          state: queryArg.state,
        },
      }),
    }),
    labsDeviceConnectionsRetrieveByConnectionId: build.query<
      LabsDeviceConnectionsRetrieveByConnectionIdApiResponse,
      LabsDeviceConnectionsRetrieveByConnectionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/device-connections/${queryArg.connectionId}`,
      }),
    }),
    labsDeviceConnectionsActionsLinkCreateByConnectionId: build.mutation<
      LabsDeviceConnectionsActionsLinkCreateByConnectionIdApiResponse,
      LabsDeviceConnectionsActionsLinkCreateByConnectionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/device-connections/${queryArg.connectionId}/actions/link`,
        method: "POST",
        body: queryArg.linkDeviceConnectionRequest,
      }),
    }),
    labsDeviceConnectionsSummaryRetrieve: build.query<
      LabsDeviceConnectionsSummaryRetrieveApiResponse,
      LabsDeviceConnectionsSummaryRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/device-connections/summary`,
        params: {
          bench_id: queryArg.benchId,
        },
      }),
    }),
    labsDowntimesRetrieve: build.query<
      LabsDowntimesRetrieveApiResponse,
      LabsDowntimesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/downtimes`,
        params: {
          booking_access: queryArg.bookingAccess,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          resource_id: queryArg.resourceId,
          resource_type: queryArg.resourceType,
          state: queryArg.state,
        },
      }),
    }),
    labsDowntimesCreate: build.mutation<
      LabsDowntimesCreateApiResponse,
      LabsDowntimesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/downtimes`,
        method: "POST",
        body: queryArg.downtimeCreate,
      }),
    }),
    labsDowntimesRetrieveByDowntimeId: build.query<
      LabsDowntimesRetrieveByDowntimeIdApiResponse,
      LabsDowntimesRetrieveByDowntimeIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/downtimes/${queryArg.downtimeId}`,
      }),
    }),
    labsDowntimesActionsCancelCreateByDowntimeId: build.mutation<
      LabsDowntimesActionsCancelCreateByDowntimeIdApiResponse,
      LabsDowntimesActionsCancelCreateByDowntimeIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/downtimes/${queryArg.downtimeId}/actions/cancel`,
        method: "POST",
      }),
    }),
    labsDowntimesActionsChangeBookingAccessCreateByDowntimeId: build.mutation<
      LabsDowntimesActionsChangeBookingAccessCreateByDowntimeIdApiResponse,
      LabsDowntimesActionsChangeBookingAccessCreateByDowntimeIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/downtimes/${queryArg.downtimeId}/actions/change-booking-access`,
        method: "POST",
        body: queryArg.downtimeChangeBookingAccess,
      }),
    }),
    labsDowntimesActionsEndCreateByDowntimeId: build.mutation<
      LabsDowntimesActionsEndCreateByDowntimeIdApiResponse,
      LabsDowntimesActionsEndCreateByDowntimeIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/downtimes/${queryArg.downtimeId}/actions/end`,
        method: "POST",
      }),
    }),
    labsEquipmentRetrieve: build.query<
      LabsEquipmentRetrieveApiResponse,
      LabsEquipmentRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment`,
        params: {
          assigned: queryArg.assigned,
          calibration_status: queryArg.calibrationStatus,
          category_id: queryArg.categoryId,
          condition: queryArg.condition,
          created_at_gte: queryArg.createdAtGte,
          created_at_lt: queryArg.createdAtLt,
          customer_id: queryArg.customerId,
          department_id: queryArg.departmentId,
          group_id: queryArg.groupId,
          id: queryArg.id,
          kind_id: queryArg.kindId,
          lifecycle_state: queryArg.lifecycleState,
          loan_overdue: queryArg.loanOverdue,
          manufacturer_id: queryArg.manufacturerId,
          material_id: queryArg.materialId,
          on_loan: queryArg.onLoan,
          ordering: queryArg.ordering,
          owner_id: queryArg.ownerId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          product_model_id: queryArg.productModelId,
          protocol_id: queryArg.protocolId,
          q: queryArg.q,
          resolution_id: queryArg.resolutionId,
          size_id: queryArg.sizeId,
          status: queryArg.status,
          technical_user_id: queryArg.technicalUserId,
          type_id: queryArg.typeId,
        },
      }),
    }),
    labsEquipmentCreate: build.mutation<
      LabsEquipmentCreateApiResponse,
      LabsEquipmentCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment`,
        method: "POST",
        body: queryArg.equipmentCreate,
      }),
    }),
    labsEquipmentCategoriesRetrieve: build.query<
      LabsEquipmentCategoriesRetrieveApiResponse,
      LabsEquipmentCategoriesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-categories`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsEquipmentCategoriesRetrieveByCategoryId: build.query<
      LabsEquipmentCategoriesRetrieveByCategoryIdApiResponse,
      LabsEquipmentCategoriesRetrieveByCategoryIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-categories/${queryArg.categoryId}`,
      }),
    }),
    labsEquipmentCategoriesVisualModelRetrieveById: build.query<
      LabsEquipmentCategoriesVisualModelRetrieveByIdApiResponse,
      LabsEquipmentCategoriesVisualModelRetrieveByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-categories/${queryArg.id}/visual-model`,
      }),
    }),
    labsEquipmentCategoriesVisualModelUpdateById: build.mutation<
      LabsEquipmentCategoriesVisualModelUpdateByIdApiResponse,
      LabsEquipmentCategoriesVisualModelUpdateByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-categories/${queryArg.id}/visual-model`,
        method: "PUT",
        body: queryArg.selectionWrite,
      }),
    }),
    labsEquipmentCategoriesOptionsRetrieve: build.query<
      LabsEquipmentCategoriesOptionsRetrieveApiResponse,
      LabsEquipmentCategoriesOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-categories/options`,
        params: {
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentKindsRetrieve: build.query<
      LabsEquipmentKindsRetrieveApiResponse,
      LabsEquipmentKindsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-kinds`,
        params: {
          category_id: queryArg.categoryId,
          include_ids: queryArg.includeIds,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentKindsRetrieveByKindId: build.query<
      LabsEquipmentKindsRetrieveByKindIdApiResponse,
      LabsEquipmentKindsRetrieveByKindIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-kinds/${queryArg.kindId}`,
      }),
    }),
    labsEquipmentKindsOptionsRetrieve: build.query<
      LabsEquipmentKindsOptionsRetrieveApiResponse,
      LabsEquipmentKindsOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-kinds/options`,
        params: {
          category_id: queryArg.categoryId,
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentLoanBatchesRetrieveByBatchId: build.query<
      LabsEquipmentLoanBatchesRetrieveByBatchIdApiResponse,
      LabsEquipmentLoanBatchesRetrieveByBatchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-loan-batches/${queryArg.batchId}`,
      }),
    }),
    labsEquipmentLoansRetrieve: build.query<
      LabsEquipmentLoansRetrieveApiResponse,
      LabsEquipmentLoansRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-loans`,
        params: {
          batch_id: queryArg.batchId,
          borrower_id: queryArg.borrowerId,
          borrower_name: queryArg.borrowerName,
          equipment_id: queryArg.equipmentId,
          open: queryArg.open,
          overdue: queryArg.overdue,
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsEquipmentLoansCreate: build.mutation<
      LabsEquipmentLoansCreateApiResponse,
      LabsEquipmentLoansCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-loans`,
        method: "POST",
        body: queryArg.equipmentLendBatch,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentLoansActionsExtendCreate: build.mutation<
      LabsEquipmentLoansActionsExtendCreateApiResponse,
      LabsEquipmentLoansActionsExtendCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-loans/actions/extend`,
        method: "POST",
        body: queryArg.equipmentExtendLoans,
      }),
    }),
    labsEquipmentLoansActionsReturnCreate: build.mutation<
      LabsEquipmentLoansActionsReturnCreateApiResponse,
      LabsEquipmentLoansActionsReturnCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-loans/actions/return`,
        method: "POST",
        body: queryArg.equipmentReturnBatch,
      }),
    }),
    labsEquipmentManufacturersRetrieve: build.query<
      LabsEquipmentManufacturersRetrieveApiResponse,
      LabsEquipmentManufacturersRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-manufacturers`,
        params: {
          category_id: queryArg.categoryId,
          include_ids: queryArg.includeIds,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentManufacturersRetrieveByManufacturerId: build.query<
      LabsEquipmentManufacturersRetrieveByManufacturerIdApiResponse,
      LabsEquipmentManufacturersRetrieveByManufacturerIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-manufacturers/${queryArg.manufacturerId}`,
      }),
    }),
    labsEquipmentManufacturersOptionsRetrieve: build.query<
      LabsEquipmentManufacturersOptionsRetrieveApiResponse,
      LabsEquipmentManufacturersOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-manufacturers/options`,
        params: {
          category_id: queryArg.categoryId,
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentProductModelsRetrieve: build.query<
      LabsEquipmentProductModelsRetrieveApiResponse,
      LabsEquipmentProductModelsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-product-models`,
        params: {
          include_ids: queryArg.includeIds,
          manufacturer_id: queryArg.manufacturerId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
          type_id: queryArg.typeId,
        },
      }),
    }),
    labsEquipmentProductModelsRetrieveByModelId: build.query<
      LabsEquipmentProductModelsRetrieveByModelIdApiResponse,
      LabsEquipmentProductModelsRetrieveByModelIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-product-models/${queryArg.modelId}`,
      }),
    }),
    labsEquipmentProductModelsVisualModelRetrieveById: build.query<
      LabsEquipmentProductModelsVisualModelRetrieveByIdApiResponse,
      LabsEquipmentProductModelsVisualModelRetrieveByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-product-models/${queryArg.id}/visual-model`,
      }),
    }),
    labsEquipmentProductModelsVisualModelUpdateById: build.mutation<
      LabsEquipmentProductModelsVisualModelUpdateByIdApiResponse,
      LabsEquipmentProductModelsVisualModelUpdateByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-product-models/${queryArg.id}/visual-model`,
        method: "PUT",
        body: queryArg.selectionWrite,
      }),
    }),
    labsEquipmentProductModelsOptionsRetrieve: build.query<
      LabsEquipmentProductModelsOptionsRetrieveApiResponse,
      LabsEquipmentProductModelsOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-product-models/options`,
        params: {
          include_ids: queryArg.includeIds,
          manufacturer_id: queryArg.manufacturerId,
          q: queryArg.q,
          type_id: queryArg.typeId,
        },
      }),
    }),
    labsEquipmentReservationsRetrieve: build.query<
      LabsEquipmentReservationsRetrieveApiResponse,
      LabsEquipmentReservationsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-reservations`,
        params: {
          batch_id: queryArg.batchId,
          borrower_name: queryArg.borrowerName,
          ends_at_gte: queryArg.endsAtGte,
          equipment_id: queryArg.equipmentId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          starts_at_lt: queryArg.startsAtLt,
          status: queryArg.status,
        },
      }),
    }),
    labsEquipmentReservationsCreate: build.mutation<
      LabsEquipmentReservationsCreateApiResponse,
      LabsEquipmentReservationsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-reservations`,
        method: "POST",
        body: queryArg.equipmentReserve,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentReservationsRetrieveByBatchId: build.query<
      LabsEquipmentReservationsRetrieveByBatchIdApiResponse,
      LabsEquipmentReservationsRetrieveByBatchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-reservations/${queryArg.batchId}`,
      }),
    }),
    labsEquipmentReservationsPartialUpdateByBatchId: build.mutation<
      LabsEquipmentReservationsPartialUpdateByBatchIdApiResponse,
      LabsEquipmentReservationsPartialUpdateByBatchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-reservations/${queryArg.batchId}`,
        method: "PATCH",
        body: queryArg.patchedEquipmentReservationUpdate,
      }),
    }),
    labsEquipmentReservationsActionsCancelCreateByBatchId: build.mutation<
      LabsEquipmentReservationsActionsCancelCreateByBatchIdApiResponse,
      LabsEquipmentReservationsActionsCancelCreateByBatchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-reservations/${queryArg.batchId}/actions/cancel`,
        method: "POST",
        body: queryArg.equipmentReservationCancel,
      }),
    }),
    labsEquipmentReservationsActionsHandOverCreateByBatchId: build.mutation<
      LabsEquipmentReservationsActionsHandOverCreateByBatchIdApiResponse,
      LabsEquipmentReservationsActionsHandOverCreateByBatchIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-reservations/${queryArg.batchId}/actions/hand-over`,
        method: "POST",
        body: queryArg.equipmentReservationHandOver,
      }),
    }),
    labsEquipmentTypesRetrieve: build.query<
      LabsEquipmentTypesRetrieveApiResponse,
      LabsEquipmentTypesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-types`,
        params: {
          category_id: queryArg.categoryId,
          include_ids: queryArg.includeIds,
          kind_id: queryArg.kindId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentTypesRetrieveByTypeId: build.query<
      LabsEquipmentTypesRetrieveByTypeIdApiResponse,
      LabsEquipmentTypesRetrieveByTypeIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-types/${queryArg.typeId}`,
      }),
    }),
    labsEquipmentTypesOptionsRetrieve: build.query<
      LabsEquipmentTypesOptionsRetrieveApiResponse,
      LabsEquipmentTypesOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment-types/options`,
        params: {
          category_id: queryArg.categoryId,
          include_ids: queryArg.includeIds,
          kind_id: queryArg.kindId,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentActionsChangeConditionCreateByEquipmentId: build.mutation<
      LabsEquipmentActionsChangeConditionCreateByEquipmentIdApiResponse,
      LabsEquipmentActionsChangeConditionCreateByEquipmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/actions/change-condition`,
        method: "POST",
        body: queryArg.equipmentChangeCondition,
      }),
    }),
    labsEquipmentActionsChangeLifecycleCreateByEquipmentId: build.mutation<
      LabsEquipmentActionsChangeLifecycleCreateByEquipmentIdApiResponse,
      LabsEquipmentActionsChangeLifecycleCreateByEquipmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/actions/change-lifecycle`,
        method: "POST",
        body: queryArg.equipmentChangeLifecycle,
      }),
    }),
    labsEquipmentActionsExtendLoanCreateByEquipmentId: build.mutation<
      LabsEquipmentActionsExtendLoanCreateByEquipmentIdApiResponse,
      LabsEquipmentActionsExtendLoanCreateByEquipmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/actions/extend-loan`,
        method: "POST",
        body: queryArg.equipmentExtendLoan,
      }),
    }),
    labsEquipmentActionsForceDeleteCreateByEquipmentId: build.mutation<
      LabsEquipmentActionsForceDeleteCreateByEquipmentIdApiResponse,
      LabsEquipmentActionsForceDeleteCreateByEquipmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/actions/force-delete`,
        method: "POST",
        body: queryArg.equipmentForceDelete,
      }),
    }),
    labsEquipmentActionsHandOverCreateByEquipmentId: build.mutation<
      LabsEquipmentActionsHandOverCreateByEquipmentIdApiResponse,
      LabsEquipmentActionsHandOverCreateByEquipmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/actions/hand-over`,
        method: "POST",
        body: queryArg.equipmentHandOver,
      }),
    }),
    labsEquipmentActionsReturnCreateByEquipmentId: build.mutation<
      LabsEquipmentActionsReturnCreateByEquipmentIdApiResponse,
      LabsEquipmentActionsReturnCreateByEquipmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/actions/return`,
        method: "POST",
        body: queryArg.equipmentReturn,
      }),
    }),
    labsEquipmentActivityRetrieveByEquipmentId: build.query<
      LabsEquipmentActivityRetrieveByEquipmentIdApiResponse,
      LabsEquipmentActivityRetrieveByEquipmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/activity`,
      }),
    }),
    labsEquipmentHardwareIdsRetrieveByEquipmentId: build.query<
      LabsEquipmentHardwareIdsRetrieveByEquipmentIdApiResponse,
      LabsEquipmentHardwareIdsRetrieveByEquipmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/hardware-ids`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsEquipmentHardwareIdsCreateByEquipmentId: build.mutation<
      LabsEquipmentHardwareIdsCreateByEquipmentIdApiResponse,
      LabsEquipmentHardwareIdsCreateByEquipmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/hardware-ids`,
        method: "POST",
        body: queryArg.registerHardwareIdRequest,
      }),
    }),
    labsEquipmentHardwareIdsDestroyByEquipmentIdHardwareIdId: build.mutation<
      LabsEquipmentHardwareIdsDestroyByEquipmentIdHardwareIdIdApiResponse,
      LabsEquipmentHardwareIdsDestroyByEquipmentIdHardwareIdIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/hardware-ids/${queryArg.hardwareIdId}`,
        method: "DELETE",
      }),
    }),
    labsEquipmentImageRetrieveByEquipmentId: build.query<
      LabsEquipmentImageRetrieveByEquipmentIdApiResponse,
      LabsEquipmentImageRetrieveByEquipmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/image`,
      }),
    }),
    labsEquipmentImageUpdateByEquipmentId: build.mutation<
      LabsEquipmentImageUpdateByEquipmentIdApiResponse,
      LabsEquipmentImageUpdateByEquipmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/image`,
        method: "PUT",
        body: queryArg.resourceImageUpload,
      }),
    }),
    labsEquipmentImageDestroyByEquipmentId: build.mutation<
      LabsEquipmentImageDestroyByEquipmentIdApiResponse,
      LabsEquipmentImageDestroyByEquipmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/image`,
        method: "DELETE",
      }),
    }),
    labsEquipmentLoanRetrieveByEquipmentId: build.query<
      LabsEquipmentLoanRetrieveByEquipmentIdApiResponse,
      LabsEquipmentLoanRetrieveByEquipmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/loan`,
      }),
    }),
    labsEquipmentPlacementRetrieveByEquipmentId: build.query<
      LabsEquipmentPlacementRetrieveByEquipmentIdApiResponse,
      LabsEquipmentPlacementRetrieveByEquipmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/placement`,
      }),
    }),
    labsEquipmentPlacementUpdateByEquipmentId: build.mutation<
      LabsEquipmentPlacementUpdateByEquipmentIdApiResponse,
      LabsEquipmentPlacementUpdateByEquipmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/placement`,
        method: "PUT",
        body: queryArg.equipmentPlacementWrite,
      }),
    }),
    labsEquipmentPlacementDestroyByEquipmentId: build.mutation<
      LabsEquipmentPlacementDestroyByEquipmentIdApiResponse,
      LabsEquipmentPlacementDestroyByEquipmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/placement`,
        method: "DELETE",
      }),
    }),
    labsEquipmentStatusChangesRetrieveByEquipmentId: build.query<
      LabsEquipmentStatusChangesRetrieveByEquipmentIdApiResponse,
      LabsEquipmentStatusChangesRetrieveByEquipmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.equipmentId}/status-changes`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsEquipmentRetrieveById: build.query<
      LabsEquipmentRetrieveByIdApiResponse,
      LabsEquipmentRetrieveByIdApiArg
    >({
      query: (queryArg) => ({ url: `/api/labs/equipment/${queryArg.id}` }),
    }),
    labsEquipmentPartialUpdateById: build.mutation<
      LabsEquipmentPartialUpdateByIdApiResponse,
      LabsEquipmentPartialUpdateByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.id}`,
        method: "PATCH",
        body: queryArg.patchedEquipmentUpdate,
      }),
    }),
    labsEquipmentDestroyById: build.mutation<
      LabsEquipmentDestroyByIdApiResponse,
      LabsEquipmentDestroyByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.id}`,
        method: "DELETE",
      }),
    }),
    labsEquipmentVisualModelRetrieveById: build.query<
      LabsEquipmentVisualModelRetrieveByIdApiResponse,
      LabsEquipmentVisualModelRetrieveByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.id}/visual-model`,
      }),
    }),
    labsEquipmentVisualModelUpdateById: build.mutation<
      LabsEquipmentVisualModelUpdateByIdApiResponse,
      LabsEquipmentVisualModelUpdateByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.id}/visual-model`,
        method: "PUT",
        body: queryArg.selectionWrite,
      }),
    }),
    labsEquipmentMappingRetrieveByResourceId: build.query<
      LabsEquipmentMappingRetrieveByResourceIdApiResponse,
      LabsEquipmentMappingRetrieveByResourceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/${queryArg.resourceId}/mapping`,
        params: {
          benches_cursor: queryArg.benchesCursor,
          equipment_cursor: queryArg.equipmentCursor,
          license_assignments_cursor: queryArg.licenseAssignmentsCursor,
          licenses_cursor: queryArg.licensesCursor,
          page_size: queryArg.pageSize,
          room_slots_cursor: queryArg.roomSlotsCursor,
          rooms_cursor: queryArg.roomsCursor,
          station_slots_cursor: queryArg.stationSlotsCursor,
          stations_cursor: queryArg.stationsCursor,
        },
      }),
    }),
    labsEquipmentActionsMatchCreate: build.mutation<
      LabsEquipmentActionsMatchCreateApiResponse,
      LabsEquipmentActionsMatchCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/actions/match`,
        method: "POST",
        body: queryArg.equipmentMatchRequest,
      }),
    }),
    labsEquipmentComputingActivitySummaryRetrieve: build.query<
      LabsEquipmentComputingActivitySummaryRetrieveApiResponse,
      LabsEquipmentComputingActivitySummaryRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/equipment/computing/activity-summary` }),
    }),
    labsEquipmentFacetsRetrieve: build.query<
      LabsEquipmentFacetsRetrieveApiResponse,
      LabsEquipmentFacetsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/facets`,
        params: {
          assigned: queryArg.assigned,
          calibration_status: queryArg.calibrationStatus,
          category_id: queryArg.categoryId,
          condition: queryArg.condition,
          created_at_gte: queryArg.createdAtGte,
          created_at_lt: queryArg.createdAtLt,
          customer_id: queryArg.customerId,
          department_id: queryArg.departmentId,
          dimension: queryArg.dimension,
          group_id: queryArg.groupId,
          id: queryArg.id,
          kind_id: queryArg.kindId,
          lifecycle_state: queryArg.lifecycleState,
          loan_overdue: queryArg.loanOverdue,
          manufacturer_id: queryArg.manufacturerId,
          material_id: queryArg.materialId,
          on_loan: queryArg.onLoan,
          owner_id: queryArg.ownerId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          product_model_id: queryArg.productModelId,
          protocol_id: queryArg.protocolId,
          q: queryArg.q,
          resolution_id: queryArg.resolutionId,
          size_id: queryArg.sizeId,
          status: queryArg.status,
          technical_user_id: queryArg.technicalUserId,
          type_id: queryArg.typeId,
        },
      }),
    }),
    labsEquipmentFiltersRetrieve: build.query<
      LabsEquipmentFiltersRetrieveApiResponse,
      LabsEquipmentFiltersRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/filters`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsEquipmentOptionsRetrieve: build.query<
      LabsEquipmentOptionsRetrieveApiResponse,
      LabsEquipmentOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/options`,
        params: {
          assignable: queryArg.assignable,
          assigned: queryArg.assigned,
          category_id: queryArg.categoryId,
          include_ids: queryArg.includeIds,
          kind_id: queryArg.kindId,
          lifecycle_state: queryArg.lifecycleState,
          manufacturer_id: queryArg.manufacturerId,
          q: queryArg.q,
          status: queryArg.status,
          type_id: queryArg.typeId,
        },
      }),
    }),
    labsEquipmentReferenceDataRetrieve: build.query<
      LabsEquipmentReferenceDataRetrieveApiResponse,
      LabsEquipmentReferenceDataRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data`,
        params: {
          category_id: queryArg.categoryId,
        },
      }),
    }),
    labsEquipmentReferenceDataCategoriesRetrieve: build.query<
      LabsEquipmentReferenceDataCategoriesRetrieveApiResponse,
      LabsEquipmentReferenceDataCategoriesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/categories`,
        params: {
          is_active: queryArg.isActive,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentReferenceDataCategoriesRetrieveByReferenceId: build.query<
      LabsEquipmentReferenceDataCategoriesRetrieveByReferenceIdApiResponse,
      LabsEquipmentReferenceDataCategoriesRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/categories/${queryArg.referenceId}`,
      }),
    }),
    labsEquipmentReferenceDataDepartmentsRetrieve: build.query<
      LabsEquipmentReferenceDataDepartmentsRetrieveApiResponse,
      LabsEquipmentReferenceDataDepartmentsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/departments`,
        params: {
          is_active: queryArg.isActive,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentReferenceDataDepartmentsCreate: build.mutation<
      LabsEquipmentReferenceDataDepartmentsCreateApiResponse,
      LabsEquipmentReferenceDataDepartmentsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/departments`,
        method: "POST",
        body: queryArg.departmentCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentReferenceDataDepartmentsRetrieveByReferenceId: build.query<
      LabsEquipmentReferenceDataDepartmentsRetrieveByReferenceIdApiResponse,
      LabsEquipmentReferenceDataDepartmentsRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/departments/${queryArg.referenceId}`,
      }),
    }),
    labsEquipmentReferenceDataDisplayResolutionsRetrieve: build.query<
      LabsEquipmentReferenceDataDisplayResolutionsRetrieveApiResponse,
      LabsEquipmentReferenceDataDisplayResolutionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/display-resolutions`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentReferenceDataDisplayResolutionsCreate: build.mutation<
      LabsEquipmentReferenceDataDisplayResolutionsCreateApiResponse,
      LabsEquipmentReferenceDataDisplayResolutionsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/display-resolutions`,
        method: "POST",
        body: queryArg.displayResolutionCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentReferenceDataDisplayResolutionsRetrieveByReferenceId:
      build.query<
        LabsEquipmentReferenceDataDisplayResolutionsRetrieveByReferenceIdApiResponse,
        LabsEquipmentReferenceDataDisplayResolutionsRetrieveByReferenceIdApiArg
      >({
        query: (queryArg) => ({
          url: `/api/labs/equipment/reference-data/display-resolutions/${queryArg.referenceId}`,
        }),
      }),
    labsEquipmentReferenceDataDisplaySizesRetrieve: build.query<
      LabsEquipmentReferenceDataDisplaySizesRetrieveApiResponse,
      LabsEquipmentReferenceDataDisplaySizesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/display-sizes`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentReferenceDataDisplaySizesCreate: build.mutation<
      LabsEquipmentReferenceDataDisplaySizesCreateApiResponse,
      LabsEquipmentReferenceDataDisplaySizesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/display-sizes`,
        method: "POST",
        body: queryArg.displaySizeCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentReferenceDataDisplaySizesRetrieveByReferenceId: build.query<
      LabsEquipmentReferenceDataDisplaySizesRetrieveByReferenceIdApiResponse,
      LabsEquipmentReferenceDataDisplaySizesRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/display-sizes/${queryArg.referenceId}`,
      }),
    }),
    labsEquipmentReferenceDataGroupsRetrieve: build.query<
      LabsEquipmentReferenceDataGroupsRetrieveApiResponse,
      LabsEquipmentReferenceDataGroupsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/groups`,
        params: {
          department_id: queryArg.departmentId,
          is_active: queryArg.isActive,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentReferenceDataGroupsCreate: build.mutation<
      LabsEquipmentReferenceDataGroupsCreateApiResponse,
      LabsEquipmentReferenceDataGroupsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/groups`,
        method: "POST",
        body: queryArg.groupCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentReferenceDataGroupsRetrieveByReferenceId: build.query<
      LabsEquipmentReferenceDataGroupsRetrieveByReferenceIdApiResponse,
      LabsEquipmentReferenceDataGroupsRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/groups/${queryArg.referenceId}`,
      }),
    }),
    labsEquipmentReferenceDataInterfacesRetrieve: build.query<
      LabsEquipmentReferenceDataInterfacesRetrieveApiResponse,
      LabsEquipmentReferenceDataInterfacesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/interfaces`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentReferenceDataInterfacesCreate: build.mutation<
      LabsEquipmentReferenceDataInterfacesCreateApiResponse,
      LabsEquipmentReferenceDataInterfacesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/interfaces`,
        method: "POST",
        body: queryArg.equipmentInterfaceCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentReferenceDataInterfacesRetrieveByReferenceId: build.query<
      LabsEquipmentReferenceDataInterfacesRetrieveByReferenceIdApiResponse,
      LabsEquipmentReferenceDataInterfacesRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/interfaces/${queryArg.referenceId}`,
      }),
    }),
    labsEquipmentReferenceDataKindsRetrieve: build.query<
      LabsEquipmentReferenceDataKindsRetrieveApiResponse,
      LabsEquipmentReferenceDataKindsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/kinds`,
        params: {
          category_id: queryArg.categoryId,
          is_active: queryArg.isActive,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentReferenceDataKindsCreate: build.mutation<
      LabsEquipmentReferenceDataKindsCreateApiResponse,
      LabsEquipmentReferenceDataKindsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/kinds`,
        method: "POST",
        body: queryArg.equipmentKindCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentReferenceDataKindsRetrieveByReferenceId: build.query<
      LabsEquipmentReferenceDataKindsRetrieveByReferenceIdApiResponse,
      LabsEquipmentReferenceDataKindsRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/kinds/${queryArg.referenceId}`,
      }),
    }),
    labsEquipmentReferenceDataManufacturersRetrieve: build.query<
      LabsEquipmentReferenceDataManufacturersRetrieveApiResponse,
      LabsEquipmentReferenceDataManufacturersRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/manufacturers`,
        params: {
          is_active: queryArg.isActive,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentReferenceDataManufacturersCreate: build.mutation<
      LabsEquipmentReferenceDataManufacturersCreateApiResponse,
      LabsEquipmentReferenceDataManufacturersCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/manufacturers`,
        method: "POST",
        body: queryArg.equipmentManufacturerCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentReferenceDataManufacturersRetrieveByReferenceId: build.query<
      LabsEquipmentReferenceDataManufacturersRetrieveByReferenceIdApiResponse,
      LabsEquipmentReferenceDataManufacturersRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/manufacturers/${queryArg.referenceId}`,
      }),
    }),
    labsEquipmentReferenceDataMaterialsRetrieve: build.query<
      LabsEquipmentReferenceDataMaterialsRetrieveApiResponse,
      LabsEquipmentReferenceDataMaterialsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/materials`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentReferenceDataMaterialsCreate: build.mutation<
      LabsEquipmentReferenceDataMaterialsCreateApiResponse,
      LabsEquipmentReferenceDataMaterialsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/materials`,
        method: "POST",
        body: queryArg.materialCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentReferenceDataMaterialsRetrieveByReferenceId: build.query<
      LabsEquipmentReferenceDataMaterialsRetrieveByReferenceIdApiResponse,
      LabsEquipmentReferenceDataMaterialsRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/materials/${queryArg.referenceId}`,
      }),
    }),
    labsEquipmentReferenceDataNetworkingProtocolsRetrieve: build.query<
      LabsEquipmentReferenceDataNetworkingProtocolsRetrieveApiResponse,
      LabsEquipmentReferenceDataNetworkingProtocolsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/networking-protocols`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentReferenceDataNetworkingProtocolsCreate: build.mutation<
      LabsEquipmentReferenceDataNetworkingProtocolsCreateApiResponse,
      LabsEquipmentReferenceDataNetworkingProtocolsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/networking-protocols`,
        method: "POST",
        body: queryArg.networkingProtocolCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentReferenceDataNetworkingProtocolsRetrieveByReferenceId:
      build.query<
        LabsEquipmentReferenceDataNetworkingProtocolsRetrieveByReferenceIdApiResponse,
        LabsEquipmentReferenceDataNetworkingProtocolsRetrieveByReferenceIdApiArg
      >({
        query: (queryArg) => ({
          url: `/api/labs/equipment/reference-data/networking-protocols/${queryArg.referenceId}`,
        }),
      }),
    labsEquipmentReferenceDataProductModelSpecificationsRetrieve: build.query<
      LabsEquipmentReferenceDataProductModelSpecificationsRetrieveApiResponse,
      LabsEquipmentReferenceDataProductModelSpecificationsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/product-model-specifications`,
        params: {
          definition_id: queryArg.definitionId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          product_model_id: queryArg.productModelId,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentReferenceDataProductModelSpecificationsCreate: build.mutation<
      LabsEquipmentReferenceDataProductModelSpecificationsCreateApiResponse,
      LabsEquipmentReferenceDataProductModelSpecificationsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/product-model-specifications`,
        method: "POST",
        body: queryArg.productModelSpecificationCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentReferenceDataProductModelSpecificationsRetrieveByReferenceId:
      build.query<
        LabsEquipmentReferenceDataProductModelSpecificationsRetrieveByReferenceIdApiResponse,
        LabsEquipmentReferenceDataProductModelSpecificationsRetrieveByReferenceIdApiArg
      >({
        query: (queryArg) => ({
          url: `/api/labs/equipment/reference-data/product-model-specifications/${queryArg.referenceId}`,
        }),
      }),
    labsEquipmentReferenceDataProductModelsRetrieve: build.query<
      LabsEquipmentReferenceDataProductModelsRetrieveApiResponse,
      LabsEquipmentReferenceDataProductModelsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/product-models`,
        params: {
          equipment_type_id: queryArg.equipmentTypeId,
          is_active: queryArg.isActive,
          manufacturer_id: queryArg.manufacturerId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentReferenceDataProductModelsCreate: build.mutation<
      LabsEquipmentReferenceDataProductModelsCreateApiResponse,
      LabsEquipmentReferenceDataProductModelsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/product-models`,
        method: "POST",
        body: queryArg.equipmentProductModelCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentReferenceDataProductModelsRetrieveByReferenceId: build.query<
      LabsEquipmentReferenceDataProductModelsRetrieveByReferenceIdApiResponse,
      LabsEquipmentReferenceDataProductModelsRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/product-models/${queryArg.referenceId}`,
      }),
    }),
    labsEquipmentReferenceDataSampleCharacteristicsRetrieve: build.query<
      LabsEquipmentReferenceDataSampleCharacteristicsRetrieveApiResponse,
      LabsEquipmentReferenceDataSampleCharacteristicsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/sample-characteristics`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentReferenceDataSampleCharacteristicsCreate: build.mutation<
      LabsEquipmentReferenceDataSampleCharacteristicsCreateApiResponse,
      LabsEquipmentReferenceDataSampleCharacteristicsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/sample-characteristics`,
        method: "POST",
        body: queryArg.sampleCharacteristicCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentReferenceDataSampleCharacteristicsRetrieveByReferenceId:
      build.query<
        LabsEquipmentReferenceDataSampleCharacteristicsRetrieveByReferenceIdApiResponse,
        LabsEquipmentReferenceDataSampleCharacteristicsRetrieveByReferenceIdApiArg
      >({
        query: (queryArg) => ({
          url: `/api/labs/equipment/reference-data/sample-characteristics/${queryArg.referenceId}`,
        }),
      }),
    labsEquipmentReferenceDataSampleCustomersRetrieve: build.query<
      LabsEquipmentReferenceDataSampleCustomersRetrieveApiResponse,
      LabsEquipmentReferenceDataSampleCustomersRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/sample-customers`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentReferenceDataSampleCustomersCreate: build.mutation<
      LabsEquipmentReferenceDataSampleCustomersCreateApiResponse,
      LabsEquipmentReferenceDataSampleCustomersCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/sample-customers`,
        method: "POST",
        body: queryArg.sampleCustomerCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentReferenceDataSampleCustomersRetrieveByReferenceId: build.query<
      LabsEquipmentReferenceDataSampleCustomersRetrieveByReferenceIdApiResponse,
      LabsEquipmentReferenceDataSampleCustomersRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/sample-customers/${queryArg.referenceId}`,
      }),
    }),
    labsEquipmentReferenceDataSpecificationDefinitionsRetrieve: build.query<
      LabsEquipmentReferenceDataSpecificationDefinitionsRetrieveApiResponse,
      LabsEquipmentReferenceDataSpecificationDefinitionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/specification-definitions`,
        params: {
          category_id: queryArg.categoryId,
          is_active: queryArg.isActive,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentReferenceDataSpecificationDefinitionsCreate: build.mutation<
      LabsEquipmentReferenceDataSpecificationDefinitionsCreateApiResponse,
      LabsEquipmentReferenceDataSpecificationDefinitionsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/specification-definitions`,
        method: "POST",
        body: queryArg.specificationDefinitionCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentReferenceDataSpecificationDefinitionsRetrieveByReferenceId:
      build.query<
        LabsEquipmentReferenceDataSpecificationDefinitionsRetrieveByReferenceIdApiResponse,
        LabsEquipmentReferenceDataSpecificationDefinitionsRetrieveByReferenceIdApiArg
      >({
        query: (queryArg) => ({
          url: `/api/labs/equipment/reference-data/specification-definitions/${queryArg.referenceId}`,
        }),
      }),
    labsEquipmentReferenceDataTechnicalUsersRetrieve: build.query<
      LabsEquipmentReferenceDataTechnicalUsersRetrieveApiResponse,
      LabsEquipmentReferenceDataTechnicalUsersRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/technical-users`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentReferenceDataTechnicalUsersCreate: build.mutation<
      LabsEquipmentReferenceDataTechnicalUsersCreateApiResponse,
      LabsEquipmentReferenceDataTechnicalUsersCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/technical-users`,
        method: "POST",
        body: queryArg.technicalUserCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentReferenceDataTechnicalUsersRetrieveByReferenceId: build.query<
      LabsEquipmentReferenceDataTechnicalUsersRetrieveByReferenceIdApiResponse,
      LabsEquipmentReferenceDataTechnicalUsersRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/technical-users/${queryArg.referenceId}`,
      }),
    }),
    labsEquipmentReferenceDataTypesRetrieve: build.query<
      LabsEquipmentReferenceDataTypesRetrieveApiResponse,
      LabsEquipmentReferenceDataTypesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/types`,
        params: {
          is_active: queryArg.isActive,
          kind_id: queryArg.kindId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsEquipmentReferenceDataTypesCreate: build.mutation<
      LabsEquipmentReferenceDataTypesCreateApiResponse,
      LabsEquipmentReferenceDataTypesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/types`,
        method: "POST",
        body: queryArg.equipmentTypeCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsEquipmentReferenceDataTypesRetrieveByReferenceId: build.query<
      LabsEquipmentReferenceDataTypesRetrieveByReferenceIdApiResponse,
      LabsEquipmentReferenceDataTypesRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/reference-data/types/${queryArg.referenceId}`,
      }),
    }),
    labsEquipmentStatusSummaryRetrieve: build.query<
      LabsEquipmentStatusSummaryRetrieveApiResponse,
      LabsEquipmentStatusSummaryRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/equipment/status-summary`,
        params: {
          category_id: queryArg.categoryId,
        },
      }),
    }),
    labsExpectedDevicesRetrieve: build.query<
      LabsExpectedDevicesRetrieveApiResponse,
      LabsExpectedDevicesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/expected-devices`,
        params: {
          bench_id: queryArg.benchId,
          computing_id: queryArg.computingId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          presence: queryArg.presence,
        },
      }),
    }),
    labsExpectedDevicesCreate: build.mutation<
      LabsExpectedDevicesCreateApiResponse,
      LabsExpectedDevicesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/expected-devices`,
        method: "POST",
        body: queryArg.createExpectedDeviceRequest,
      }),
    }),
    labsExpectedDevicesPartialUpdateByExpectedDeviceId: build.mutation<
      LabsExpectedDevicesPartialUpdateByExpectedDeviceIdApiResponse,
      LabsExpectedDevicesPartialUpdateByExpectedDeviceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/expected-devices/${queryArg.expectedDeviceId}`,
        method: "PATCH",
        body: queryArg.patchedUpdateExpectedDeviceRequest,
      }),
    }),
    labsExpectedDevicesDestroyByExpectedDeviceId: build.mutation<
      LabsExpectedDevicesDestroyByExpectedDeviceIdApiResponse,
      LabsExpectedDevicesDestroyByExpectedDeviceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/expected-devices/${queryArg.expectedDeviceId}`,
        method: "DELETE",
      }),
    }),
    labsExpensesRetrieve: build.query<
      LabsExpensesRetrieveApiResponse,
      LabsExpensesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/expenses`,
        params: {
          billing_period: queryArg.billingPeriod,
          expense_type: queryArg.expenseType,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          resource_id: queryArg.resourceId,
          resource_kind: queryArg.resourceKind,
        },
      }),
    }),
    labsExpensesCreate: build.mutation<
      LabsExpensesCreateApiResponse,
      LabsExpensesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/expenses`,
        method: "POST",
        body: queryArg.expenseCreate,
      }),
    }),
    labsExpensesPaymentsRetrieveByExpenseId: build.query<
      LabsExpensesPaymentsRetrieveByExpenseIdApiResponse,
      LabsExpensesPaymentsRetrieveByExpenseIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/expenses/${queryArg.expenseId}/payments`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsExpensesPaymentsCreateByExpenseId: build.mutation<
      LabsExpensesPaymentsCreateByExpenseIdApiResponse,
      LabsExpensesPaymentsCreateByExpenseIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/expenses/${queryArg.expenseId}/payments`,
        method: "POST",
        body: queryArg.expensePaymentWrite,
      }),
    }),
    labsExpensesReportRetrieve: build.query<
      LabsExpensesReportRetrieveApiResponse,
      LabsExpensesReportRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/expenses/report`,
        params: {
          billing_period: queryArg.billingPeriod,
          currency: queryArg.currency,
          expense_type: queryArg.expenseType,
          resource_id: queryArg.resourceId,
          resource_kind: queryArg.resourceKind,
          room_id: queryArg.roomId,
          start_date_gte: queryArg.startDateGte,
          start_date_lt: queryArg.startDateLt,
          status: queryArg.status,
        },
      }),
    }),
    labsGoodsReceiptsRetrieve: build.query<
      LabsGoodsReceiptsRetrieveApiResponse,
      LabsGoodsReceiptsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/goods-receipts`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
          receivable: queryArg.receivable,
          received_at_gte: queryArg.receivedAtGte,
          received_at_lt: queryArg.receivedAtLt,
          state: queryArg.state,
        },
      }),
    }),
    labsGoodsReceiptsActionsRecordDeliveryCreate: build.mutation<
      LabsGoodsReceiptsActionsRecordDeliveryCreateApiResponse,
      LabsGoodsReceiptsActionsRecordDeliveryCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/goods-receipts/actions/record-delivery`,
        method: "POST",
        body: queryArg.deliveryUpload,
      }),
    }),
    labsGroupsRetrieve: build.query<
      LabsGroupsRetrieveApiResponse,
      LabsGroupsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/groups`,
        params: {
          department_id: queryArg.departmentId,
          include_ids: queryArg.includeIds,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsGroupsRetrieveByGroupId: build.query<
      LabsGroupsRetrieveByGroupIdApiResponse,
      LabsGroupsRetrieveByGroupIdApiArg
    >({
      query: (queryArg) => ({ url: `/api/labs/groups/${queryArg.groupId}` }),
    }),
    labsGroupsOptionsRetrieve: build.query<
      LabsGroupsOptionsRetrieveApiResponse,
      LabsGroupsOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/groups/options`,
        params: {
          department_id: queryArg.departmentId,
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsKeyBookingsRetrieve: build.query<
      LabsKeyBookingsRetrieveApiResponse,
      LabsKeyBookingsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/key-bookings`,
        params: {
          include_past: queryArg.includePast,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          scope: queryArg.scope,
        },
      }),
    }),
    labsKeyBookingsCreate: build.mutation<
      LabsKeyBookingsCreateApiResponse,
      LabsKeyBookingsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/key-bookings`,
        method: "POST",
        body: queryArg.keyBookingCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsKeyBookingsRetrieveByBookingId: build.query<
      LabsKeyBookingsRetrieveByBookingIdApiResponse,
      LabsKeyBookingsRetrieveByBookingIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/key-bookings/${queryArg.bookingId}`,
      }),
    }),
    labsKeyBookingsActionsCancelCreateByBookingId: build.mutation<
      LabsKeyBookingsActionsCancelCreateByBookingIdApiResponse,
      LabsKeyBookingsActionsCancelCreateByBookingIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/key-bookings/${queryArg.bookingId}/actions/cancel`,
        method: "POST",
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsKeyBookingsPolicyRetrieve: build.query<
      LabsKeyBookingsPolicyRetrieveApiResponse,
      LabsKeyBookingsPolicyRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/key-bookings/policy` }),
    }),
    labsKeyDeviceObservationsRetrieve: build.query<
      LabsKeyDeviceObservationsRetrieveApiResponse,
      LabsKeyDeviceObservationsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/key-device-observations`,
        params: {
          device_id: queryArg.deviceId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          status: queryArg.status,
        },
      }),
    }),
    labsKeyDeviceObservationsActionsResolveCreateByObservationId:
      build.mutation<
        LabsKeyDeviceObservationsActionsResolveCreateByObservationIdApiResponse,
        LabsKeyDeviceObservationsActionsResolveCreateByObservationIdApiArg
      >({
        query: (queryArg) => ({
          url: `/api/labs/key-device-observations/${queryArg.observationId}/actions/resolve`,
          method: "POST",
          body: queryArg.keyDeviceObservationResolve,
        }),
      }),
    labsKeyDevicesRetrieve: build.query<
      LabsKeyDevicesRetrieveApiResponse,
      LabsKeyDevicesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/key-devices`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsKeyDevicesActionsReportCreateByDeviceId: build.mutation<
      LabsKeyDevicesActionsReportCreateByDeviceIdApiResponse,
      LabsKeyDevicesActionsReportCreateByDeviceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/key-devices/${queryArg.deviceId}/actions/report`,
        method: "POST",
        body: queryArg.keyDeviceEventBatch,
      }),
    }),
    labsKeyEventsRetrieve: build.query<
      LabsKeyEventsRetrieveApiResponse,
      LabsKeyEventsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/key-events`,
        params: {
          locker_id: queryArg.lockerId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsKeyLoansRetrieve: build.query<
      LabsKeyLoansRetrieveApiResponse,
      LabsKeyLoansRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/key-loans`,
        params: {
          open_only: queryArg.openOnly,
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsKeyLoansCreate: build.mutation<
      LabsKeyLoansCreateApiResponse,
      LabsKeyLoansCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/key-loans`,
        method: "POST",
        body: queryArg.keyLoanCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsKeyLoansActionsMarkLostCreateByLoanId: build.mutation<
      LabsKeyLoansActionsMarkLostCreateByLoanIdApiResponse,
      LabsKeyLoansActionsMarkLostCreateByLoanIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/key-loans/${queryArg.loanId}/actions/mark-lost`,
        method: "POST",
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsKeyLoansActionsReturnCreateByLoanId: build.mutation<
      LabsKeyLoansActionsReturnCreateByLoanIdApiResponse,
      LabsKeyLoansActionsReturnCreateByLoanIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/key-loans/${queryArg.loanId}/actions/return`,
        method: "POST",
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsKeyLockersRetrieve: build.query<
      LabsKeyLockersRetrieveApiResponse,
      LabsKeyLockersRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/key-lockers`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsKeyLockersCreate: build.mutation<
      LabsKeyLockersCreateApiResponse,
      LabsKeyLockersCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/key-lockers`,
        method: "POST",
        body: queryArg.keyLockerCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsKeyLockersRetrieveByLockerId: build.query<
      LabsKeyLockersRetrieveByLockerIdApiResponse,
      LabsKeyLockersRetrieveByLockerIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/key-lockers/${queryArg.lockerId}`,
        params: {
          days: queryArg.days,
        },
      }),
    }),
    labsLabDashboardRetrieve: build.query<
      LabsLabDashboardRetrieveApiResponse,
      LabsLabDashboardRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/lab-dashboard` }),
    }),
    labsLabKeysCreate: build.mutation<
      LabsLabKeysCreateApiResponse,
      LabsLabKeysCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/lab-keys`,
        method: "POST",
        body: queryArg.labKeyCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsLabKeysRetrieveByKeyId: build.query<
      LabsLabKeysRetrieveByKeyIdApiResponse,
      LabsLabKeysRetrieveByKeyIdApiArg
    >({
      query: (queryArg) => ({ url: `/api/labs/lab-keys/${queryArg.keyId}` }),
    }),
    labsLabKeysPartialUpdateByKeyId: build.mutation<
      LabsLabKeysPartialUpdateByKeyIdApiResponse,
      LabsLabKeysPartialUpdateByKeyIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/lab-keys/${queryArg.keyId}`,
        method: "PATCH",
        body: queryArg.patchedLabKeyUpdate,
      }),
    }),
    labsLabProjectsRetrieve: build.query<
      LabsLabProjectsRetrieveApiResponse,
      LabsLabProjectsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/lab-projects`,
        params: {
          is_active: queryArg.isActive,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsLabProjectsRetrieveByProjectId: build.query<
      LabsLabProjectsRetrieveByProjectIdApiResponse,
      LabsLabProjectsRetrieveByProjectIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/lab-projects/${queryArg.projectId}`,
      }),
    }),
    labsLabProjectsOptionsRetrieve: build.query<
      LabsLabProjectsOptionsRetrieveApiResponse,
      LabsLabProjectsOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/lab-projects/options`,
        params: {
          active_on: queryArg.activeOn,
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsLabSessionsRetrieve: build.query<
      LabsLabSessionsRetrieveApiResponse,
      LabsLabSessionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/lab-sessions`,
        params: {
          access_type: queryArg.accessType,
          bench_id: queryArg.benchId,
          computer_id: queryArg.computerId,
          login_at_gte: queryArg.loginAtGte,
          login_at_lt: queryArg.loginAtLt,
          ordering: queryArg.ordering,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
          user_id: queryArg.userId,
        },
      }),
    }),
    labsLeaderboardExportRetrieve: build.query<
      LabsLeaderboardExportRetrieveApiResponse,
      LabsLeaderboardExportRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/leaderboard/export`,
        params: {
          date_gte: queryArg.dateGte,
          date_lt: queryArg.dateLt,
          type: queryArg["type"],
        },
      }),
    }),
    labsLeaderboardLabRetrieve: build.query<
      LabsLeaderboardLabRetrieveApiResponse,
      LabsLeaderboardLabRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/leaderboard/lab`,
        params: {
          date_gte: queryArg.dateGte,
          date_lt: queryArg.dateLt,
        },
      }),
    }),
    labsLeaderboardPersonaRetrieve: build.query<
      LabsLeaderboardPersonaRetrieveApiResponse,
      LabsLeaderboardPersonaRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/leaderboard/persona`,
        params: {
          date_gte: queryArg.dateGte,
          date_lt: queryArg.dateLt,
        },
      }),
    }),
    labsLeaderboardUsersAssessmentRetrieveById: build.query<
      LabsLeaderboardUsersAssessmentRetrieveByIdApiResponse,
      LabsLeaderboardUsersAssessmentRetrieveByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/leaderboard/users/${queryArg.id}/assessment`,
        params: {
          date_gte: queryArg.dateGte,
          date_lt: queryArg.dateLt,
        },
      }),
    }),
    labsLeaderboardUsersProfileRetrieveById: build.query<
      LabsLeaderboardUsersProfileRetrieveByIdApiResponse,
      LabsLeaderboardUsersProfileRetrieveByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/leaderboard/users/${queryArg.id}/profile`,
        params: {
          date_gte: queryArg.dateGte,
          date_lt: queryArg.dateLt,
        },
      }),
    }),
    labsLeaderboardUsersWeeklyUsageRetrieveById: build.query<
      LabsLeaderboardUsersWeeklyUsageRetrieveByIdApiResponse,
      LabsLeaderboardUsersWeeklyUsageRetrieveByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/leaderboard/users/${queryArg.id}/weekly-usage`,
      }),
    }),
    labsLicenseCategoriesRetrieve: build.query<
      LabsLicenseCategoriesRetrieveApiResponse,
      LabsLicenseCategoriesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-categories`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsLicenseCategoriesRetrieveByCategoryId: build.query<
      LabsLicenseCategoriesRetrieveByCategoryIdApiResponse,
      LabsLicenseCategoriesRetrieveByCategoryIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-categories/${queryArg.categoryId}`,
      }),
    }),
    labsLicenseCategoriesOptionsRetrieve: build.query<
      LabsLicenseCategoriesOptionsRetrieveApiResponse,
      LabsLicenseCategoriesOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-categories/options`,
        params: {
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsLicenseChecksRetrieve: build.query<
      LabsLicenseChecksRetrieveApiResponse,
      LabsLicenseChecksRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-checks`,
        params: {
          is_enabled: queryArg.isEnabled,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsLicenseChecksCreate: build.mutation<
      LabsLicenseChecksCreateApiResponse,
      LabsLicenseChecksCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-checks`,
        method: "POST",
        body: queryArg.licenseCheckWrite,
      }),
    }),
    labsLicenseChecksRetrieveByCheckId: build.query<
      LabsLicenseChecksRetrieveByCheckIdApiResponse,
      LabsLicenseChecksRetrieveByCheckIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-checks/${queryArg.checkId}`,
      }),
    }),
    labsLicenseChecksPartialUpdateByCheckId: build.mutation<
      LabsLicenseChecksPartialUpdateByCheckIdApiResponse,
      LabsLicenseChecksPartialUpdateByCheckIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-checks/${queryArg.checkId}`,
        method: "PATCH",
        body: queryArg.patchedLicenseCheckWrite,
      }),
    }),
    labsLicenseChecksDestroyByCheckId: build.mutation<
      LabsLicenseChecksDestroyByCheckIdApiResponse,
      LabsLicenseChecksDestroyByCheckIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-checks/${queryArg.checkId}`,
        method: "DELETE",
      }),
    }),
    labsLicenseChecksRunsRetrieveByCheckId: build.query<
      LabsLicenseChecksRunsRetrieveByCheckIdApiResponse,
      LabsLicenseChecksRunsRetrieveByCheckIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-checks/${queryArg.checkId}/runs`,
      }),
    }),
    labsLicenseChecksPresetsRetrieve: build.query<
      LabsLicenseChecksPresetsRetrieveApiResponse,
      LabsLicenseChecksPresetsRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/license-checks/presets` }),
    }),
    labsLicenseObservationsRetrieve: build.query<
      LabsLicenseObservationsRetrieveApiResponse,
      LabsLicenseObservationsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-observations`,
        params: {
          check_id: queryArg.checkId,
          computing_id: queryArg.computingId,
          include_removed: queryArg.includeRemoved,
          is_attention_required: queryArg.isAttentionRequired,
          license_id: queryArg.licenseId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
          status: queryArg.status,
        },
      }),
    }),
    labsLicenseProductsRetrieve: build.query<
      LabsLicenseProductsRetrieveApiResponse,
      LabsLicenseProductsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-products`,
        params: {
          include_ids: queryArg.includeIds,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
          vendor_id: queryArg.vendorId,
        },
      }),
    }),
    labsLicenseProductsRetrieveByProductId: build.query<
      LabsLicenseProductsRetrieveByProductIdApiResponse,
      LabsLicenseProductsRetrieveByProductIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-products/${queryArg.productId}`,
      }),
    }),
    labsLicenseProductsOptionsRetrieve: build.query<
      LabsLicenseProductsOptionsRetrieveApiResponse,
      LabsLicenseProductsOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-products/options`,
        params: {
          include_ids: queryArg.includeIds,
          q: queryArg.q,
          vendor_id: queryArg.vendorId,
        },
      }),
    }),
    labsLicenseRestrictionsRetrieve: build.query<
      LabsLicenseRestrictionsRetrieveApiResponse,
      LabsLicenseRestrictionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-restrictions`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsLicenseRestrictionsRetrieveByRestrictionId: build.query<
      LabsLicenseRestrictionsRetrieveByRestrictionIdApiResponse,
      LabsLicenseRestrictionsRetrieveByRestrictionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-restrictions/${queryArg.restrictionId}`,
      }),
    }),
    labsLicenseRestrictionsOptionsRetrieve: build.query<
      LabsLicenseRestrictionsOptionsRetrieveApiResponse,
      LabsLicenseRestrictionsOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-restrictions/options`,
        params: {
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsLicenseTypesRetrieve: build.query<
      LabsLicenseTypesRetrieveApiResponse,
      LabsLicenseTypesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-types`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsLicenseTypesRetrieveByTypeId: build.query<
      LabsLicenseTypesRetrieveByTypeIdApiResponse,
      LabsLicenseTypesRetrieveByTypeIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-types/${queryArg.typeId}`,
      }),
    }),
    labsLicenseTypesOptionsRetrieve: build.query<
      LabsLicenseTypesOptionsRetrieveApiResponse,
      LabsLicenseTypesOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-types/options`,
        params: {
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsLicenseVendorsRetrieve: build.query<
      LabsLicenseVendorsRetrieveApiResponse,
      LabsLicenseVendorsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-vendors`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsLicenseVendorsRetrieveByVendorId: build.query<
      LabsLicenseVendorsRetrieveByVendorIdApiResponse,
      LabsLicenseVendorsRetrieveByVendorIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-vendors/${queryArg.vendorId}`,
      }),
    }),
    labsLicenseVendorsOptionsRetrieve: build.query<
      LabsLicenseVendorsOptionsRetrieveApiResponse,
      LabsLicenseVendorsOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/license-vendors/options`,
        params: {
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsLicensesRetrieve: build.query<
      LabsLicensesRetrieveApiResponse,
      LabsLicensesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses`,
        params: {
          created_at_gte: queryArg.createdAtGte,
          created_at_lt: queryArg.createdAtLt,
          group_id: queryArg.groupId,
          id: queryArg.id,
          ordering: queryArg.ordering,
          owner_id: queryArg.ownerId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
          status: queryArg.status,
        },
      }),
    }),
    labsLicensesCreate: build.mutation<
      LabsLicensesCreateApiResponse,
      LabsLicensesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses`,
        method: "POST",
        body: queryArg.licenseCreate,
      }),
    }),
    labsLicensesRetrieveByLicenseId: build.query<
      LabsLicensesRetrieveByLicenseIdApiResponse,
      LabsLicensesRetrieveByLicenseIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/${queryArg.licenseId}`,
      }),
    }),
    labsLicensesPartialUpdateByLicenseId: build.mutation<
      LabsLicensesPartialUpdateByLicenseIdApiResponse,
      LabsLicensesPartialUpdateByLicenseIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/${queryArg.licenseId}`,
        method: "PATCH",
        body: queryArg.patchedLicenseUpdate,
      }),
    }),
    labsLicensesDestroyByLicenseId: build.mutation<
      LabsLicensesDestroyByLicenseIdApiResponse,
      LabsLicensesDestroyByLicenseIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/${queryArg.licenseId}`,
        method: "DELETE",
      }),
    }),
    labsLicensesActionsAssignCreateByLicenseId: build.mutation<
      LabsLicensesActionsAssignCreateByLicenseIdApiResponse,
      LabsLicensesActionsAssignCreateByLicenseIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/${queryArg.licenseId}/actions/assign`,
        method: "POST",
        body: queryArg.licenseAssignmentRequest,
      }),
    }),
    labsLicensesActionsAssignDestroyByLicenseId: build.mutation<
      LabsLicensesActionsAssignDestroyByLicenseIdApiResponse,
      LabsLicensesActionsAssignDestroyByLicenseIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/${queryArg.licenseId}/actions/assign`,
        method: "DELETE",
      }),
    }),
    labsLicensesActionsChangeStatusCreateByLicenseId: build.mutation<
      LabsLicensesActionsChangeStatusCreateByLicenseIdApiResponse,
      LabsLicensesActionsChangeStatusCreateByLicenseIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/${queryArg.licenseId}/actions/change-status`,
        method: "POST",
        body: queryArg.licenseStatus,
      }),
    }),
    labsLicensesActionsUnassignCreateByLicenseId: build.mutation<
      LabsLicensesActionsUnassignCreateByLicenseIdApiResponse,
      LabsLicensesActionsUnassignCreateByLicenseIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/${queryArg.licenseId}/actions/unassign`,
        method: "POST",
        body: queryArg.licenseAssignmentRequest,
      }),
    }),
    labsLicensesHistoryRetrieveByLicenseId: build.query<
      LabsLicensesHistoryRetrieveByLicenseIdApiResponse,
      LabsLicensesHistoryRetrieveByLicenseIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/${queryArg.licenseId}/history`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsLicensesImageRetrieveByLicenseId: build.query<
      LabsLicensesImageRetrieveByLicenseIdApiResponse,
      LabsLicensesImageRetrieveByLicenseIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/${queryArg.licenseId}/image`,
      }),
    }),
    labsLicensesImageUpdateByLicenseId: build.mutation<
      LabsLicensesImageUpdateByLicenseIdApiResponse,
      LabsLicensesImageUpdateByLicenseIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/${queryArg.licenseId}/image`,
        method: "PUT",
        body: queryArg.resourceImageUpload,
      }),
    }),
    labsLicensesImageDestroyByLicenseId: build.mutation<
      LabsLicensesImageDestroyByLicenseIdApiResponse,
      LabsLicensesImageDestroyByLicenseIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/${queryArg.licenseId}/image`,
        method: "DELETE",
      }),
    }),
    labsLicensesCategoriesSummaryRetrieve: build.query<
      LabsLicensesCategoriesSummaryRetrieveApiResponse,
      LabsLicensesCategoriesSummaryRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/categories/summary`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsLicensesFiltersRetrieve: build.query<
      LabsLicensesFiltersRetrieveApiResponse,
      LabsLicensesFiltersRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/filters`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsLicensesReferenceDataCategoriesRetrieve: build.query<
      LabsLicensesReferenceDataCategoriesRetrieveApiResponse,
      LabsLicensesReferenceDataCategoriesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/reference-data/categories`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsLicensesReferenceDataCategoriesCreate: build.mutation<
      LabsLicensesReferenceDataCategoriesCreateApiResponse,
      LabsLicensesReferenceDataCategoriesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/reference-data/categories`,
        method: "POST",
        body: queryArg.licenseCategoryCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsLicensesReferenceDataCategoriesRetrieveByReferenceId: build.query<
      LabsLicensesReferenceDataCategoriesRetrieveByReferenceIdApiResponse,
      LabsLicensesReferenceDataCategoriesRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/reference-data/categories/${queryArg.referenceId}`,
      }),
    }),
    labsLicensesReferenceDataProductsRetrieve: build.query<
      LabsLicensesReferenceDataProductsRetrieveApiResponse,
      LabsLicensesReferenceDataProductsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/reference-data/products`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
          vendor_id: queryArg.vendorId,
        },
      }),
    }),
    labsLicensesReferenceDataProductsCreate: build.mutation<
      LabsLicensesReferenceDataProductsCreateApiResponse,
      LabsLicensesReferenceDataProductsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/reference-data/products`,
        method: "POST",
        body: queryArg.licenseProductCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsLicensesReferenceDataProductsRetrieveByReferenceId: build.query<
      LabsLicensesReferenceDataProductsRetrieveByReferenceIdApiResponse,
      LabsLicensesReferenceDataProductsRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/reference-data/products/${queryArg.referenceId}`,
      }),
    }),
    labsLicensesReferenceDataRestrictionsRetrieve: build.query<
      LabsLicensesReferenceDataRestrictionsRetrieveApiResponse,
      LabsLicensesReferenceDataRestrictionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/reference-data/restrictions`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsLicensesReferenceDataRestrictionsCreate: build.mutation<
      LabsLicensesReferenceDataRestrictionsCreateApiResponse,
      LabsLicensesReferenceDataRestrictionsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/reference-data/restrictions`,
        method: "POST",
        body: queryArg.licenseRestrictionCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsLicensesReferenceDataRestrictionsRetrieveByReferenceId: build.query<
      LabsLicensesReferenceDataRestrictionsRetrieveByReferenceIdApiResponse,
      LabsLicensesReferenceDataRestrictionsRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/reference-data/restrictions/${queryArg.referenceId}`,
      }),
    }),
    labsLicensesReferenceDataTypesRetrieve: build.query<
      LabsLicensesReferenceDataTypesRetrieveApiResponse,
      LabsLicensesReferenceDataTypesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/reference-data/types`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsLicensesReferenceDataTypesCreate: build.mutation<
      LabsLicensesReferenceDataTypesCreateApiResponse,
      LabsLicensesReferenceDataTypesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/reference-data/types`,
        method: "POST",
        body: queryArg.licenseTypeCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsLicensesReferenceDataTypesRetrieveByReferenceId: build.query<
      LabsLicensesReferenceDataTypesRetrieveByReferenceIdApiResponse,
      LabsLicensesReferenceDataTypesRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/reference-data/types/${queryArg.referenceId}`,
      }),
    }),
    labsLicensesReferenceDataVendorsRetrieve: build.query<
      LabsLicensesReferenceDataVendorsRetrieveApiResponse,
      LabsLicensesReferenceDataVendorsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/reference-data/vendors`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsLicensesReferenceDataVendorsCreate: build.mutation<
      LabsLicensesReferenceDataVendorsCreateApiResponse,
      LabsLicensesReferenceDataVendorsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/reference-data/vendors`,
        method: "POST",
        body: queryArg.licenseVendorCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsLicensesReferenceDataVendorsRetrieveByReferenceId: build.query<
      LabsLicensesReferenceDataVendorsRetrieveByReferenceIdApiResponse,
      LabsLicensesReferenceDataVendorsRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/licenses/reference-data/vendors/${queryArg.referenceId}`,
      }),
    }),
    labsLicensesStatusSummaryRetrieve: build.query<
      LabsLicensesStatusSummaryRetrieveApiResponse,
      LabsLicensesStatusSummaryRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/licenses/status-summary` }),
    }),
    labsLocationsReferenceDataBuildingsRetrieve: build.query<
      LabsLocationsReferenceDataBuildingsRetrieveApiResponse,
      LabsLocationsReferenceDataBuildingsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/locations/reference-data/buildings`,
        params: {
          city_id: queryArg.cityId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsLocationsReferenceDataBuildingsCreate: build.mutation<
      LabsLocationsReferenceDataBuildingsCreateApiResponse,
      LabsLocationsReferenceDataBuildingsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/locations/reference-data/buildings`,
        method: "POST",
        body: queryArg.buildingCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsLocationsReferenceDataBuildingsRetrieveByReferenceId: build.query<
      LabsLocationsReferenceDataBuildingsRetrieveByReferenceIdApiResponse,
      LabsLocationsReferenceDataBuildingsRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/locations/reference-data/buildings/${queryArg.referenceId}`,
      }),
    }),
    labsLocationsReferenceDataCitiesRetrieve: build.query<
      LabsLocationsReferenceDataCitiesRetrieveApiResponse,
      LabsLocationsReferenceDataCitiesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/locations/reference-data/cities`,
        params: {
          country_id: queryArg.countryId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsLocationsReferenceDataCitiesCreate: build.mutation<
      LabsLocationsReferenceDataCitiesCreateApiResponse,
      LabsLocationsReferenceDataCitiesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/locations/reference-data/cities`,
        method: "POST",
        body: queryArg.cityCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsLocationsReferenceDataCitiesRetrieveByReferenceId: build.query<
      LabsLocationsReferenceDataCitiesRetrieveByReferenceIdApiResponse,
      LabsLocationsReferenceDataCitiesRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/locations/reference-data/cities/${queryArg.referenceId}`,
      }),
    }),
    labsLocationsReferenceDataCountriesRetrieve: build.query<
      LabsLocationsReferenceDataCountriesRetrieveApiResponse,
      LabsLocationsReferenceDataCountriesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/locations/reference-data/countries`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsLocationsReferenceDataCountriesCreate: build.mutation<
      LabsLocationsReferenceDataCountriesCreateApiResponse,
      LabsLocationsReferenceDataCountriesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/locations/reference-data/countries`,
        method: "POST",
        body: queryArg.countryCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsLocationsReferenceDataCountriesRetrieveByReferenceId: build.query<
      LabsLocationsReferenceDataCountriesRetrieveByReferenceIdApiResponse,
      LabsLocationsReferenceDataCountriesRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/locations/reference-data/countries/${queryArg.referenceId}`,
      }),
    }),
    labsLocationsReferenceDataStationTypesRetrieve: build.query<
      LabsLocationsReferenceDataStationTypesRetrieveApiResponse,
      LabsLocationsReferenceDataStationTypesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/locations/reference-data/station-types`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsLocationsReferenceDataStationTypesCreate: build.mutation<
      LabsLocationsReferenceDataStationTypesCreateApiResponse,
      LabsLocationsReferenceDataStationTypesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/locations/reference-data/station-types`,
        method: "POST",
        body: queryArg.stationTypeCatalogCreate,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsLocationsReferenceDataStationTypesRetrieveByReferenceId: build.query<
      LabsLocationsReferenceDataStationTypesRetrieveByReferenceIdApiResponse,
      LabsLocationsReferenceDataStationTypesRetrieveByReferenceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/locations/reference-data/station-types/${queryArg.referenceId}`,
      }),
    }),
    labsMonitoringEventsRetrieve: build.query<
      LabsMonitoringEventsRetrieveApiResponse,
      LabsMonitoringEventsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/monitoring-events`,
        params: {
          action: queryArg.action,
          bench_id: queryArg.benchId,
          computer_sku: queryArg.computerSku,
          computing_id: queryArg.computingId,
          occurred_at_gte: queryArg.occurredAtGte,
          occurred_at_lt: queryArg.occurredAtLt,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          subject_type: queryArg.subjectType,
        },
      }),
    }),
    labsMonitoringEventsCreate: build.mutation<
      LabsMonitoringEventsCreateApiResponse,
      LabsMonitoringEventsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/monitoring-events`,
        method: "POST",
        body: queryArg.monitoringEventCreate,
      }),
    }),
    labsMonitoringEventsRetrieveById: build.query<
      LabsMonitoringEventsRetrieveByIdApiResponse,
      LabsMonitoringEventsRetrieveByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/monitoring-events/${queryArg.id}`,
      }),
    }),
    labsMonitoringEventsExportRetrieve: build.query<
      LabsMonitoringEventsExportRetrieveApiResponse,
      LabsMonitoringEventsExportRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/monitoring-events/export`,
        params: {
          action: queryArg.action,
          bench_id: queryArg.benchId,
          computer_sku: queryArg.computerSku,
          computing_id: queryArg.computingId,
          occurred_at_gte: queryArg.occurredAtGte,
          occurred_at_lt: queryArg.occurredAtLt,
          subject_type: queryArg.subjectType,
        },
      }),
    }),
    labsRequisitionItemsResourcesRetrieveByRequisitionItemId: build.query<
      LabsRequisitionItemsResourcesRetrieveByRequisitionItemIdApiResponse,
      LabsRequisitionItemsResourcesRetrieveByRequisitionItemIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisition-items/${queryArg.requisitionItemId}/resources`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsRequisitionItemsResourcesCreateByRequisitionItemId: build.mutation<
      LabsRequisitionItemsResourcesCreateByRequisitionItemIdApiResponse,
      LabsRequisitionItemsResourcesCreateByRequisitionItemIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisition-items/${queryArg.requisitionItemId}/resources`,
        method: "POST",
        body: queryArg.requisitionItemResourceCreate,
      }),
    }),
    labsRequisitionItemsResourcesActionsReleaseCreateByRequisitionItemIdAllocationId:
      build.mutation<
        LabsRequisitionItemsResourcesActionsReleaseCreateByRequisitionItemIdAllocationIdApiResponse,
        LabsRequisitionItemsResourcesActionsReleaseCreateByRequisitionItemIdAllocationIdApiArg
      >({
        query: (queryArg) => ({
          url: `/api/labs/requisition-items/${queryArg.requisitionItemId}/resources/${queryArg.allocationId}/actions/release`,
          method: "POST",
          body: queryArg.requisitionCorrectionInput,
        }),
      }),
    labsRequisitionLinesOutstandingRetrieve: build.query<
      LabsRequisitionLinesOutstandingRetrieveApiResponse,
      LabsRequisitionLinesOutstandingRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisition-lines/outstanding`,
        params: {
          needed_by_date_gte: queryArg.neededByDateGte,
          needed_by_date_lt: queryArg.neededByDateLt,
          overdue: queryArg.overdue,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
          receivable: queryArg.receivable,
          requisition_id: queryArg.requisitionId,
        },
      }),
    }),
    labsRequisitionPrioritiesRetrieve: build.query<
      LabsRequisitionPrioritiesRetrieveApiResponse,
      LabsRequisitionPrioritiesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisition-priorities`,
        params: {
          include_inactive: queryArg.includeInactive,
        },
      }),
    }),
    labsRequisitionsRetrieve: build.query<
      LabsRequisitionsRetrieveApiResponse,
      LabsRequisitionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions`,
        params: {
          needed_by_date_gte: queryArg.neededByDateGte,
          needed_by_date_lt: queryArg.neededByDateLt,
          ordering: queryArg.ordering,
          overdue: queryArg.overdue,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
          request_date_gte: queryArg.requestDateGte,
          request_date_lt: queryArg.requestDateLt,
          shared_with_me: queryArg.sharedWithMe,
          source_department: queryArg.sourceDepartment,
          source_group: queryArg.sourceGroup,
          source_user: queryArg.sourceUser,
          status: queryArg.status,
        },
      }),
    }),
    labsRequisitionsCreate: build.mutation<
      LabsRequisitionsCreateApiResponse,
      LabsRequisitionsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions`,
        method: "POST",
        body: queryArg.requisition,
      }),
    }),
    labsRequisitionsRetrieveByRequisitionId: build.query<
      LabsRequisitionsRetrieveByRequisitionIdApiResponse,
      LabsRequisitionsRetrieveByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}`,
      }),
    }),
    labsRequisitionsActionsAmendOrderCreateByRequisitionId: build.mutation<
      LabsRequisitionsActionsAmendOrderCreateByRequisitionIdApiResponse,
      LabsRequisitionsActionsAmendOrderCreateByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/actions/amend-order`,
        method: "POST",
        body: queryArg.amendOrderInput,
      }),
    }),
    labsRequisitionsActionsApplyLineChangesCreateByRequisitionId:
      build.mutation<
        LabsRequisitionsActionsApplyLineChangesCreateByRequisitionIdApiResponse,
        LabsRequisitionsActionsApplyLineChangesCreateByRequisitionIdApiArg
      >({
        query: (queryArg) => ({
          url: `/api/labs/requisitions/${queryArg.requisitionId}/actions/apply-line-changes`,
          method: "POST",
          body: queryArg.draftLineChangesInput,
        }),
      }),
    labsRequisitionsActionsApproveCreateByRequisitionId: build.mutation<
      LabsRequisitionsActionsApproveCreateByRequisitionIdApiResponse,
      LabsRequisitionsActionsApproveCreateByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/actions/approve`,
        method: "POST",
        body: queryArg.approvalDecisionInput,
      }),
    }),
    labsRequisitionsActionsChangeStatusCreateByRequisitionId: build.mutation<
      LabsRequisitionsActionsChangeStatusCreateByRequisitionIdApiResponse,
      LabsRequisitionsActionsChangeStatusCreateByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/actions/change-status`,
        method: "POST",
        body: queryArg.requisitionStatusTransitionInput,
      }),
    }),
    labsRequisitionsActionsCloseRemainingCreateByRequisitionId: build.mutation<
      LabsRequisitionsActionsCloseRemainingCreateByRequisitionIdApiResponse,
      LabsRequisitionsActionsCloseRemainingCreateByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/actions/close-remaining`,
        method: "POST",
        body: queryArg.closeRemainingInput,
      }),
    }),
    labsRequisitionsActionsDuplicateCreateByRequisitionId: build.mutation<
      LabsRequisitionsActionsDuplicateCreateByRequisitionIdApiResponse,
      LabsRequisitionsActionsDuplicateCreateByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/actions/duplicate`,
        method: "POST",
        body: queryArg.duplicateRequisitionInput,
      }),
    }),
    labsRequisitionsActionsRecordReturnCreateByRequisitionId: build.mutation<
      LabsRequisitionsActionsRecordReturnCreateByRequisitionIdApiResponse,
      LabsRequisitionsActionsRecordReturnCreateByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/actions/record-return`,
        method: "POST",
        body: queryArg.loanReturnInput,
      }),
    }),
    labsRequisitionsActionsRejectCreateByRequisitionId: build.mutation<
      LabsRequisitionsActionsRejectCreateByRequisitionIdApiResponse,
      LabsRequisitionsActionsRejectCreateByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/actions/reject`,
        method: "POST",
        body: queryArg.approvalDecisionInput,
      }),
    }),
    labsRequisitionsActionsReportPresenceCreateByRequisitionId: build.mutation<
      LabsRequisitionsActionsReportPresenceCreateByRequisitionIdApiResponse,
      LabsRequisitionsActionsReportPresenceCreateByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/actions/report-presence`,
        method: "POST",
        body: queryArg.requisitionPresenceInput,
      }),
    }),
    labsRequisitionsActionsRequestApprovalCreateByRequisitionId: build.mutation<
      LabsRequisitionsActionsRequestApprovalCreateByRequisitionIdApiResponse,
      LabsRequisitionsActionsRequestApprovalCreateByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/actions/request-approval`,
        method: "POST",
        body: queryArg.requestApprovalInput,
      }),
    }),
    labsRequisitionsActionsRevisePricesCreateByRequisitionId: build.mutation<
      LabsRequisitionsActionsRevisePricesCreateByRequisitionIdApiResponse,
      LabsRequisitionsActionsRevisePricesCreateByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/actions/revise-prices`,
        method: "POST",
        body: queryArg.requisitionPriceRevisionInput,
      }),
    }),
    labsRequisitionsActionsUpdateReferencesCreateByRequisitionId:
      build.mutation<
        LabsRequisitionsActionsUpdateReferencesCreateByRequisitionIdApiResponse,
        LabsRequisitionsActionsUpdateReferencesCreateByRequisitionIdApiArg
      >({
        query: (queryArg) => ({
          url: `/api/labs/requisitions/${queryArg.requisitionId}/actions/update-references`,
          method: "POST",
          body: queryArg.requisitionReferencesInput,
        }),
      }),
    labsRequisitionsApproverCandidatesRetrieveByRequisitionId: build.query<
      LabsRequisitionsApproverCandidatesRetrieveByRequisitionIdApiResponse,
      LabsRequisitionsApproverCandidatesRetrieveByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/approver-candidates`,
        params: {
          q: queryArg.q,
        },
      }),
    }),
    labsRequisitionsAuditEventsRetrieveByRequisitionId: build.query<
      LabsRequisitionsAuditEventsRetrieveByRequisitionIdApiResponse,
      LabsRequisitionsAuditEventsRetrieveByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/audit-events`,
      }),
    }),
    labsRequisitionsAuditIntegrityRetrieveByRequisitionId: build.query<
      LabsRequisitionsAuditIntegrityRetrieveByRequisitionIdApiResponse,
      LabsRequisitionsAuditIntegrityRetrieveByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/audit-integrity`,
      }),
    }),
    labsRequisitionsCollaboratorCandidatesRetrieveByRequisitionId: build.query<
      LabsRequisitionsCollaboratorCandidatesRetrieveByRequisitionIdApiResponse,
      LabsRequisitionsCollaboratorCandidatesRetrieveByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/collaborator-candidates`,
        params: {
          q: queryArg.q,
        },
      }),
    }),
    labsRequisitionsCollaboratorsRetrieveByRequisitionId: build.query<
      LabsRequisitionsCollaboratorsRetrieveByRequisitionIdApiResponse,
      LabsRequisitionsCollaboratorsRetrieveByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/collaborators`,
      }),
    }),
    labsRequisitionsCollaboratorsUpdateByRequisitionIdUserId: build.mutation<
      LabsRequisitionsCollaboratorsUpdateByRequisitionIdUserIdApiResponse,
      LabsRequisitionsCollaboratorsUpdateByRequisitionIdUserIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/collaborators/${queryArg.userId}`,
        method: "PUT",
        body: queryArg.requisitionCollaboratorInput,
      }),
    }),
    labsRequisitionsCollaboratorsDestroyByRequisitionIdUserId: build.mutation<
      LabsRequisitionsCollaboratorsDestroyByRequisitionIdUserIdApiResponse,
      LabsRequisitionsCollaboratorsDestroyByRequisitionIdUserIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/collaborators/${queryArg.userId}`,
        method: "DELETE",
      }),
    }),
    labsRequisitionsDocumentsRetrieveByRequisitionId: build.query<
      LabsRequisitionsDocumentsRetrieveByRequisitionIdApiResponse,
      LabsRequisitionsDocumentsRetrieveByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/documents`,
      }),
    }),
    labsRequisitionsDocumentsCreateByRequisitionId: build.mutation<
      LabsRequisitionsDocumentsCreateByRequisitionIdApiResponse,
      LabsRequisitionsDocumentsCreateByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/documents`,
        method: "POST",
        body: queryArg.requisitionDocumentUpload,
      }),
    }),
    labsRequisitionsDocumentsActionsVoidCreateByRequisitionIdDocumentId:
      build.mutation<
        LabsRequisitionsDocumentsActionsVoidCreateByRequisitionIdDocumentIdApiResponse,
        LabsRequisitionsDocumentsActionsVoidCreateByRequisitionIdDocumentIdApiArg
      >({
        query: (queryArg) => ({
          url: `/api/labs/requisitions/${queryArg.requisitionId}/documents/${queryArg.documentId}/actions/void`,
          method: "POST",
          body: queryArg.requisitionVoidInput,
        }),
      }),
    labsRequisitionsDocumentsDownloadRetrieveByRequisitionIdDocumentId:
      build.query<
        LabsRequisitionsDocumentsDownloadRetrieveByRequisitionIdDocumentIdApiResponse,
        LabsRequisitionsDocumentsDownloadRetrieveByRequisitionIdDocumentIdApiArg
      >({
        query: (queryArg) => ({
          url: `/api/labs/requisitions/${queryArg.requisitionId}/documents/${queryArg.documentId}/download`,
        }),
      }),
    labsRequisitionsDraftPartialUpdateByRequisitionId: build.mutation<
      LabsRequisitionsDraftPartialUpdateByRequisitionIdApiResponse,
      LabsRequisitionsDraftPartialUpdateByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/draft`,
        method: "PATCH",
        body: queryArg.patchedRequisitionDraftHeaderInput,
      }),
    }),
    labsRequisitionsItemsRetrieveByRequisitionId: build.query<
      LabsRequisitionsItemsRetrieveByRequisitionIdApiResponse,
      LabsRequisitionsItemsRetrieveByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/items`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsRequisitionsItemsCreateByRequisitionId: build.mutation<
      LabsRequisitionsItemsCreateByRequisitionIdApiResponse,
      LabsRequisitionsItemsCreateByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/items`,
        method: "POST",
        body: queryArg.requisitionItem,
      }),
    }),
    labsRequisitionsItemsRetrieveByRequisitionIdItemId: build.query<
      LabsRequisitionsItemsRetrieveByRequisitionIdItemIdApiResponse,
      LabsRequisitionsItemsRetrieveByRequisitionIdItemIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/items/${queryArg.itemId}`,
      }),
    }),
    labsRequisitionsItemsPartialUpdateByRequisitionIdItemId: build.mutation<
      LabsRequisitionsItemsPartialUpdateByRequisitionIdItemIdApiResponse,
      LabsRequisitionsItemsPartialUpdateByRequisitionIdItemIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/items/${queryArg.itemId}`,
        method: "PATCH",
        body: queryArg.patchedDraftLinePatchInput,
      }),
    }),
    labsRequisitionsItemsDestroyByRequisitionIdItemId: build.mutation<
      LabsRequisitionsItemsDestroyByRequisitionIdItemIdApiResponse,
      LabsRequisitionsItemsDestroyByRequisitionIdItemIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/items/${queryArg.itemId}`,
        method: "DELETE",
      }),
    }),
    labsRequisitionsItemsActionsReplaceCreateByRequisitionIdRequisitionItemId:
      build.mutation<
        LabsRequisitionsItemsActionsReplaceCreateByRequisitionIdRequisitionItemIdApiResponse,
        LabsRequisitionsItemsActionsReplaceCreateByRequisitionIdRequisitionItemIdApiArg
      >({
        query: (queryArg) => ({
          url: `/api/labs/requisitions/${queryArg.requisitionId}/items/${queryArg.requisitionItemId}/actions/replace`,
          method: "POST",
          body: queryArg.replaceLineInput,
        }),
      }),
    labsRequisitionsItemsDraftRetrieveByRequisitionId: build.query<
      LabsRequisitionsItemsDraftRetrieveByRequisitionIdApiResponse,
      LabsRequisitionsItemsDraftRetrieveByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/items/draft`,
      }),
    }),
    labsRequisitionsItemsDraftCreateByRequisitionId: build.mutation<
      LabsRequisitionsItemsDraftCreateByRequisitionIdApiResponse,
      LabsRequisitionsItemsDraftCreateByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/items/draft`,
        method: "POST",
        body: queryArg.draftLineInput,
      }),
    }),
    labsRequisitionsLineCellChangesRetrieveByRequisitionId: build.query<
      LabsRequisitionsLineCellChangesRetrieveByRequisitionIdApiResponse,
      LabsRequisitionsLineCellChangesRetrieveByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/line-cell-changes`,
      }),
    }),
    labsRequisitionsReceiptsRetrieveByRequisitionId: build.query<
      LabsRequisitionsReceiptsRetrieveByRequisitionIdApiResponse,
      LabsRequisitionsReceiptsRetrieveByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/receipts`,
      }),
    }),
    labsRequisitionsReceiptsCreateByRequisitionId: build.mutation<
      LabsRequisitionsReceiptsCreateByRequisitionIdApiResponse,
      LabsRequisitionsReceiptsCreateByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/receipts`,
        method: "POST",
        body: queryArg.goodsReceiptInput,
      }),
    }),
    labsRequisitionsReceiptsRetrieveByRequisitionIdReceiptId: build.query<
      LabsRequisitionsReceiptsRetrieveByRequisitionIdReceiptIdApiResponse,
      LabsRequisitionsReceiptsRetrieveByRequisitionIdReceiptIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/receipts/${queryArg.receiptId}`,
      }),
    }),
    labsRequisitionsReceiptsActionsVoidCreateByRequisitionIdReceiptId:
      build.mutation<
        LabsRequisitionsReceiptsActionsVoidCreateByRequisitionIdReceiptIdApiResponse,
        LabsRequisitionsReceiptsActionsVoidCreateByRequisitionIdReceiptIdApiArg
      >({
        query: (queryArg) => ({
          url: `/api/labs/requisitions/${queryArg.requisitionId}/receipts/${queryArg.receiptId}/actions/void`,
          method: "POST",
          body: queryArg.requisitionVoidInput,
        }),
      }),
    labsRequisitionsReceiptsRecordRetrieveByRequisitionIdReceiptId: build.query<
      LabsRequisitionsReceiptsRecordRetrieveByRequisitionIdReceiptIdApiResponse,
      LabsRequisitionsReceiptsRecordRetrieveByRequisitionIdReceiptIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/receipts/${queryArg.receiptId}/record`,
      }),
    }),
    labsRequisitionsRequestFormRetrieveByRequisitionId: build.query<
      LabsRequisitionsRequestFormRetrieveByRequisitionIdApiResponse,
      LabsRequisitionsRequestFormRetrieveByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/request-form`,
      }),
    }),
    labsRequisitionsTransactionsRetrieveByRequisitionId: build.query<
      LabsRequisitionsTransactionsRetrieveByRequisitionIdApiResponse,
      LabsRequisitionsTransactionsRetrieveByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/transactions`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsRequisitionsTransactionsCreateByRequisitionId: build.mutation<
      LabsRequisitionsTransactionsCreateByRequisitionIdApiResponse,
      LabsRequisitionsTransactionsCreateByRequisitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/${queryArg.requisitionId}/transactions`,
        method: "POST",
        body: queryArg.requisitionTransactionWrite,
      }),
    }),
    labsRequisitionsSourcePeopleRetrieve: build.query<
      LabsRequisitionsSourcePeopleRetrieveApiResponse,
      LabsRequisitionsSourcePeopleRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/source-people`,
        params: {
          q: queryArg.q,
        },
      }),
    }),
    labsRequisitionsSourceUnitsRetrieve: build.query<
      LabsRequisitionsSourceUnitsRetrieveApiResponse,
      LabsRequisitionsSourceUnitsRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/requisitions/source-units` }),
    }),
    labsRequisitionsSummaryRetrieve: build.query<
      LabsRequisitionsSummaryRetrieveApiResponse,
      LabsRequisitionsSummaryRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/requisitions/summary`,
        params: {
          needed_by_date_gte: queryArg.neededByDateGte,
          needed_by_date_lt: queryArg.neededByDateLt,
          q: queryArg.q,
          request_date_gte: queryArg.requestDateGte,
          request_date_lt: queryArg.requestDateLt,
          shared_with_me: queryArg.sharedWithMe,
          source_department: queryArg.sourceDepartment,
          source_group: queryArg.sourceGroup,
          source_user: queryArg.sourceUser,
        },
      }),
    }),
    labsResourceMappingsRetrieve: build.query<
      LabsResourceMappingsRetrieveApiResponse,
      LabsResourceMappingsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/resource-mappings`,
        params: {
          bench_id: queryArg.benchId,
          equipment_category_id: queryArg.equipmentCategoryId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
          room_id: queryArg.roomId,
          state: queryArg.state,
          station_id: queryArg.stationId,
        },
      }),
    }),
    labsResourcesLookupRetrieve: build.query<
      LabsResourcesLookupRetrieveApiResponse,
      LabsResourcesLookupRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/resources/lookup`,
        params: {
          limit: queryArg.limit,
          q: queryArg.q,
          types: queryArg.types,
        },
      }),
    }),
    labsResourcesUidAuditsRetrieveByUid: build.query<
      LabsResourcesUidAuditsRetrieveByUidApiResponse,
      LabsResourcesUidAuditsRetrieveByUidApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/resources/uid/${queryArg.uid}/audits`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsResourcesUidAuditsCreateByUid: build.mutation<
      LabsResourcesUidAuditsCreateByUidApiResponse,
      LabsResourcesUidAuditsCreateByUidApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/resources/uid/${queryArg.uid}/audits`,
        method: "POST",
        body: queryArg.recordResourceAuditRequest,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    labsRoomsRetrieve: build.query<
      LabsRoomsRetrieveApiResponse,
      LabsRoomsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms`,
        params: {
          access_policy: queryArg.accessPolicy,
          activity_status: queryArg.activityStatus,
          building_id: queryArg.buildingId,
          city_id: queryArg.cityId,
          condition: queryArg.condition,
          country_id: queryArg.countryId,
          created_at_gte: queryArg.createdAtGte,
          created_at_lt: queryArg.createdAtLt,
          group_id: queryArg.groupId,
          id: queryArg.id,
          lifecycle_status: queryArg.lifecycleStatus,
          ordering: queryArg.ordering,
          owner_id: queryArg.ownerId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
        },
      }),
    }),
    labsRoomsCreate: build.mutation<
      LabsRoomsCreateApiResponse,
      LabsRoomsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms`,
        method: "POST",
        body: queryArg.roomCreate,
      }),
    }),
    labsRoomsMappingRetrieveByResourceId: build.query<
      LabsRoomsMappingRetrieveByResourceIdApiResponse,
      LabsRoomsMappingRetrieveByResourceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.resourceId}/mapping`,
        params: {
          benches_cursor: queryArg.benchesCursor,
          equipment_cursor: queryArg.equipmentCursor,
          license_assignments_cursor: queryArg.licenseAssignmentsCursor,
          licenses_cursor: queryArg.licensesCursor,
          page_size: queryArg.pageSize,
          room_slots_cursor: queryArg.roomSlotsCursor,
          rooms_cursor: queryArg.roomsCursor,
          station_slots_cursor: queryArg.stationSlotsCursor,
          stations_cursor: queryArg.stationsCursor,
        },
      }),
    }),
    labsRoomsRetrieveByRoomId: build.query<
      LabsRoomsRetrieveByRoomIdApiResponse,
      LabsRoomsRetrieveByRoomIdApiArg
    >({
      query: (queryArg) => ({ url: `/api/labs/rooms/${queryArg.roomId}` }),
    }),
    labsRoomsUpdateByRoomId: build.mutation<
      LabsRoomsUpdateByRoomIdApiResponse,
      LabsRoomsUpdateByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}`,
        method: "PUT",
        body: queryArg.roomUpdate,
      }),
    }),
    labsRoomsPartialUpdateByRoomId: build.mutation<
      LabsRoomsPartialUpdateByRoomIdApiResponse,
      LabsRoomsPartialUpdateByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}`,
        method: "PATCH",
        body: queryArg.patchedRoomUpdate,
      }),
    }),
    labsRoomsDestroyByRoomId: build.mutation<
      LabsRoomsDestroyByRoomIdApiResponse,
      LabsRoomsDestroyByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}`,
        method: "DELETE",
      }),
    }),
    labsRoomsActionsChangeLifecycleCreateByRoomId: build.mutation<
      LabsRoomsActionsChangeLifecycleCreateByRoomIdApiResponse,
      LabsRoomsActionsChangeLifecycleCreateByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/actions/change-lifecycle`,
        method: "POST",
        body: queryArg.roomLifecycleWrite,
      }),
    }),
    labsRoomsActionsForceDeleteCreateByRoomId: build.mutation<
      LabsRoomsActionsForceDeleteCreateByRoomIdApiResponse,
      LabsRoomsActionsForceDeleteCreateByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/actions/force-delete`,
        method: "POST",
        body: queryArg.roomForceDelete,
      }),
    }),
    labsRoomsActionsGenerateSlotsCreateByRoomId: build.mutation<
      LabsRoomsActionsGenerateSlotsCreateByRoomIdApiResponse,
      LabsRoomsActionsGenerateSlotsCreateByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/actions/generate-slots`,
        method: "POST",
      }),
    }),
    labsRoomsActionsPlaceSlotsCreateByRoomId: build.mutation<
      LabsRoomsActionsPlaceSlotsCreateByRoomIdApiResponse,
      LabsRoomsActionsPlaceSlotsCreateByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/actions/place-slots`,
        method: "POST",
        body: queryArg.roomSlotPlace,
      }),
    }),
    labsRoomsDcimContainmentZonesCreateByRoomId: build.mutation<
      LabsRoomsDcimContainmentZonesCreateByRoomIdApiResponse,
      LabsRoomsDcimContainmentZonesCreateByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/dcim-containment-zones`,
        method: "POST",
        body: queryArg.dcimContainmentZoneCreate,
      }),
    }),
    labsRoomsDcimLinksCreateByRoomId: build.mutation<
      LabsRoomsDcimLinksCreateByRoomIdApiResponse,
      LabsRoomsDcimLinksCreateByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/dcim-links`,
        method: "POST",
        body: queryArg.dcimLinkCreate,
      }),
    }),
    labsRoomsDcimNodesCreateByRoomId: build.mutation<
      LabsRoomsDcimNodesCreateByRoomIdApiResponse,
      LabsRoomsDcimNodesCreateByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/dcim-nodes`,
        method: "POST",
        body: queryArg.dcimNodeCreate,
      }),
    }),
    labsRoomsDcimTopologyRetrieveByRoomId: build.query<
      LabsRoomsDcimTopologyRetrieveByRoomIdApiResponse,
      LabsRoomsDcimTopologyRetrieveByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/dcim-topology`,
      }),
    }),
    labsRoomsDcimTopologyActionsBootstrapCreateByRoomId: build.mutation<
      LabsRoomsDcimTopologyActionsBootstrapCreateByRoomIdApiResponse,
      LabsRoomsDcimTopologyActionsBootstrapCreateByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/dcim-topology/actions/bootstrap`,
        method: "POST",
        body: queryArg.bootstrapRoomTopology,
      }),
    }),
    labsRoomsExpensesRetrieveByRoomId: build.query<
      LabsRoomsExpensesRetrieveByRoomIdApiResponse,
      LabsRoomsExpensesRetrieveByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/expenses`,
        params: {
          billing_period: queryArg.billingPeriod,
          expense_type: queryArg.expenseType,
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsRoomsExpensesCreateByRoomId: build.mutation<
      LabsRoomsExpensesCreateByRoomIdApiResponse,
      LabsRoomsExpensesCreateByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/expenses`,
        method: "POST",
        body: queryArg.expenseWrite,
      }),
    }),
    labsRoomsExpensesReportRetrieveByRoomId: build.query<
      LabsRoomsExpensesReportRetrieveByRoomIdApiResponse,
      LabsRoomsExpensesReportRetrieveByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.pathRoomId}/expenses/report`,
        params: {
          billing_period: queryArg.billingPeriod,
          currency: queryArg.currency,
          expense_type: queryArg.expenseType,
          resource_id: queryArg.resourceId,
          resource_kind: queryArg.resourceKind,
          room_id: queryArg.queryRoomId,
          start_date_gte: queryArg.startDateGte,
          start_date_lt: queryArg.startDateLt,
          status: queryArg.status,
        },
      }),
    }),
    labsRoomsHistoryRetrieveByRoomId: build.query<
      LabsRoomsHistoryRetrieveByRoomIdApiResponse,
      LabsRoomsHistoryRetrieveByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/history`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsRoomsImageRetrieveByRoomId: build.query<
      LabsRoomsImageRetrieveByRoomIdApiResponse,
      LabsRoomsImageRetrieveByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/image`,
      }),
    }),
    labsRoomsImageUpdateByRoomId: build.mutation<
      LabsRoomsImageUpdateByRoomIdApiResponse,
      LabsRoomsImageUpdateByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/image`,
        method: "PUT",
        body: queryArg.resourceImageUpload,
      }),
    }),
    labsRoomsImageDestroyByRoomId: build.mutation<
      LabsRoomsImageDestroyByRoomIdApiResponse,
      LabsRoomsImageDestroyByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/image`,
        method: "DELETE",
      }),
    }),
    labsRoomsObservationsRetrieveByRoomId: build.query<
      LabsRoomsObservationsRetrieveByRoomIdApiResponse,
      LabsRoomsObservationsRetrieveByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/observations`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsRoomsObservationsCreateByRoomId: build.mutation<
      LabsRoomsObservationsCreateByRoomIdApiResponse,
      LabsRoomsObservationsCreateByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/observations`,
        method: "POST",
        body: queryArg.roomObservationWrite,
      }),
    }),
    labsRoomsPlacementReviewRetrieveByRoomId: build.query<
      LabsRoomsPlacementReviewRetrieveByRoomIdApiResponse,
      LabsRoomsPlacementReviewRetrieveByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/placement-review`,
        params: {
          orientation_degrees: queryArg.orientationDegrees,
          slot_id: queryArg.slotId,
          station_id: queryArg.stationId,
        },
      }),
    }),
    labsRoomsSlotsRetrieveByRoomId: build.query<
      LabsRoomsSlotsRetrieveByRoomIdApiResponse,
      LabsRoomsSlotsRetrieveByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/slots`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsRoomsSlotsActionsReleaseCreateByRoomIdSlotId: build.mutation<
      LabsRoomsSlotsActionsReleaseCreateByRoomIdSlotIdApiResponse,
      LabsRoomsSlotsActionsReleaseCreateByRoomIdSlotIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/slots/${queryArg.slotId}/actions/release`,
        method: "POST",
      }),
    }),
    labsRoomsSlotsActionsReserveCreateByRoomIdSlotId: build.mutation<
      LabsRoomsSlotsActionsReserveCreateByRoomIdSlotIdApiResponse,
      LabsRoomsSlotsActionsReserveCreateByRoomIdSlotIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/${queryArg.roomId}/slots/${queryArg.slotId}/actions/reserve`,
        method: "POST",
        body: queryArg.roomSlotReserve,
      }),
    }),
    labsRoomsFiltersRetrieve: build.query<
      LabsRoomsFiltersRetrieveApiResponse,
      LabsRoomsFiltersRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/filters`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsRoomsOptionsRetrieve: build.query<
      LabsRoomsOptionsRetrieveApiResponse,
      LabsRoomsOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/rooms/options`,
        params: {
          building_id: queryArg.buildingId,
          city_id: queryArg.cityId,
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsRoomsStatusSummaryRetrieve: build.query<
      LabsRoomsStatusSummaryRetrieveApiResponse,
      LabsRoomsStatusSummaryRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/rooms/status-summary` }),
    }),
    labsServiceRecordsRetrieve: build.query<
      LabsServiceRecordsRetrieveApiResponse,
      LabsServiceRecordsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/service-records`,
        params: {
          kind: queryArg.kind,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          resource_id: queryArg.resourceId,
          resource_type: queryArg.resourceType,
          result: queryArg.result,
        },
      }),
    }),
    labsServiceRecordsCreate: build.mutation<
      LabsServiceRecordsCreateApiResponse,
      LabsServiceRecordsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/service-records`,
        method: "POST",
        body: queryArg.serviceRecordCreate,
      }),
    }),
    labsServiceRecordsRetrieveByServiceRecordId: build.query<
      LabsServiceRecordsRetrieveByServiceRecordIdApiResponse,
      LabsServiceRecordsRetrieveByServiceRecordIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/service-records/${queryArg.serviceRecordId}`,
      }),
    }),
    labsServiceRecordsActionsAttachCertificateCreateByServiceRecordId:
      build.mutation<
        LabsServiceRecordsActionsAttachCertificateCreateByServiceRecordIdApiResponse,
        LabsServiceRecordsActionsAttachCertificateCreateByServiceRecordIdApiArg
      >({
        query: (queryArg) => ({
          url: `/api/labs/service-records/${queryArg.serviceRecordId}/actions/attach-certificate`,
          method: "POST",
          body: queryArg.serviceRecordCertificateUpload,
        }),
      }),
    serviceRecordCertificateDownload: build.query<
      ServiceRecordCertificateDownloadApiResponse,
      ServiceRecordCertificateDownloadApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/service-records/${queryArg.serviceRecordId}/certificate`,
      }),
    }),
    labsServiceRecordsDueRetrieve: build.query<
      LabsServiceRecordsDueRetrieveApiResponse,
      LabsServiceRecordsDueRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/service-records/due`,
        params: {
          due_state: queryArg.dueState,
          kind: queryArg.kind,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
          resource_type: queryArg.resourceType,
          within_days: queryArg.withinDays,
        },
      }),
    }),
    labsStationTypesRetrieve: build.query<
      LabsStationTypesRetrieveApiResponse,
      LabsStationTypesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/station-types`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsStationTypesCreate: build.mutation<
      LabsStationTypesCreateApiResponse,
      LabsStationTypesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/station-types`,
        method: "POST",
        body: queryArg.stationTypeWrite,
      }),
    }),
    labsStationTypesVisualModelRetrieveById: build.query<
      LabsStationTypesVisualModelRetrieveByIdApiResponse,
      LabsStationTypesVisualModelRetrieveByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/station-types/${queryArg.id}/visual-model`,
      }),
    }),
    labsStationTypesVisualModelUpdateById: build.mutation<
      LabsStationTypesVisualModelUpdateByIdApiResponse,
      LabsStationTypesVisualModelUpdateByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/station-types/${queryArg.id}/visual-model`,
        method: "PUT",
        body: queryArg.selectionWrite,
      }),
    }),
    labsStationTypesRetrieveByTypeId: build.query<
      LabsStationTypesRetrieveByTypeIdApiResponse,
      LabsStationTypesRetrieveByTypeIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/station-types/${queryArg.typeId}`,
      }),
    }),
    labsStationTypesPartialUpdateByTypeId: build.mutation<
      LabsStationTypesPartialUpdateByTypeIdApiResponse,
      LabsStationTypesPartialUpdateByTypeIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/station-types/${queryArg.typeId}`,
        method: "PATCH",
        body: queryArg.patchedStationTypeWrite,
      }),
    }),
    labsStationTypesDestroyByTypeId: build.mutation<
      LabsStationTypesDestroyByTypeIdApiResponse,
      LabsStationTypesDestroyByTypeIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/station-types/${queryArg.typeId}`,
        method: "DELETE",
      }),
    }),
    labsStationTypesOptionsRetrieve: build.query<
      LabsStationTypesOptionsRetrieveApiResponse,
      LabsStationTypesOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/station-types/options`,
        params: {
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    labsStationsRetrieve: build.query<
      LabsStationsRetrieveApiResponse,
      LabsStationsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations`,
        params: {
          access_policy: queryArg.accessPolicy,
          activity_status: queryArg.activityStatus,
          condition: queryArg.condition,
          created_at_gte: queryArg.createdAtGte,
          created_at_lt: queryArg.createdAtLt,
          group_id: queryArg.groupId,
          id: queryArg.id,
          lifecycle_status: queryArg.lifecycleStatus,
          ordering: queryArg.ordering,
          owner_id: queryArg.ownerId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
          room_id: queryArg.roomId,
          type_id: queryArg.typeId,
        },
      }),
    }),
    labsStationsCreate: build.mutation<
      LabsStationsCreateApiResponse,
      LabsStationsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations`,
        method: "POST",
        body: queryArg.stationCreate,
      }),
    }),
    labsStationsVisualModelRetrieveById: build.query<
      LabsStationsVisualModelRetrieveByIdApiResponse,
      LabsStationsVisualModelRetrieveByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.id}/visual-model`,
      }),
    }),
    labsStationsVisualModelUpdateById: build.mutation<
      LabsStationsVisualModelUpdateByIdApiResponse,
      LabsStationsVisualModelUpdateByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.id}/visual-model`,
        method: "PUT",
        body: queryArg.selectionWrite,
      }),
    }),
    labsStationsMappingRetrieveByResourceId: build.query<
      LabsStationsMappingRetrieveByResourceIdApiResponse,
      LabsStationsMappingRetrieveByResourceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.resourceId}/mapping`,
        params: {
          benches_cursor: queryArg.benchesCursor,
          equipment_cursor: queryArg.equipmentCursor,
          license_assignments_cursor: queryArg.licenseAssignmentsCursor,
          licenses_cursor: queryArg.licensesCursor,
          page_size: queryArg.pageSize,
          room_slots_cursor: queryArg.roomSlotsCursor,
          rooms_cursor: queryArg.roomsCursor,
          station_slots_cursor: queryArg.stationSlotsCursor,
          stations_cursor: queryArg.stationsCursor,
        },
      }),
    }),
    labsStationsRetrieveByStationId: build.query<
      LabsStationsRetrieveByStationIdApiResponse,
      LabsStationsRetrieveByStationIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}`,
      }),
    }),
    labsStationsUpdateByStationId: build.mutation<
      LabsStationsUpdateByStationIdApiResponse,
      LabsStationsUpdateByStationIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}`,
        method: "PUT",
        body: queryArg.stationUpdate,
      }),
    }),
    labsStationsPartialUpdateByStationId: build.mutation<
      LabsStationsPartialUpdateByStationIdApiResponse,
      LabsStationsPartialUpdateByStationIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}`,
        method: "PATCH",
        body: queryArg.patchedStationUpdate,
      }),
    }),
    labsStationsDestroyByStationId: build.mutation<
      LabsStationsDestroyByStationIdApiResponse,
      LabsStationsDestroyByStationIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}`,
        method: "DELETE",
      }),
    }),
    labsStationsActionsChangeLifecycleCreateByStationId: build.mutation<
      LabsStationsActionsChangeLifecycleCreateByStationIdApiResponse,
      LabsStationsActionsChangeLifecycleCreateByStationIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}/actions/change-lifecycle`,
        method: "POST",
        body: queryArg.stationLifecycleWrite,
      }),
    }),
    labsStationsActionsForceDeleteCreateByStationId: build.mutation<
      LabsStationsActionsForceDeleteCreateByStationIdApiResponse,
      LabsStationsActionsForceDeleteCreateByStationIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}/actions/force-delete`,
        method: "POST",
        body: queryArg.stationForceDelete,
      }),
    }),
    labsStationsActionsPlaceCreateByStationId: build.mutation<
      LabsStationsActionsPlaceCreateByStationIdApiResponse,
      LabsStationsActionsPlaceCreateByStationIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}/actions/place`,
        method: "POST",
        body: queryArg.stationPlacement,
      }),
    }),
    labsStationsActionsPlacePartialUpdateByStationId: build.mutation<
      LabsStationsActionsPlacePartialUpdateByStationIdApiResponse,
      LabsStationsActionsPlacePartialUpdateByStationIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}/actions/place`,
        method: "PATCH",
        body: queryArg.patchedStationPlacement,
      }),
    }),
    labsStationsHistoryRetrieveByStationId: build.query<
      LabsStationsHistoryRetrieveByStationIdApiResponse,
      LabsStationsHistoryRetrieveByStationIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}/history`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsStationsImageRetrieveByStationId: build.query<
      LabsStationsImageRetrieveByStationIdApiResponse,
      LabsStationsImageRetrieveByStationIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}/image`,
      }),
    }),
    labsStationsImageUpdateByStationId: build.mutation<
      LabsStationsImageUpdateByStationIdApiResponse,
      LabsStationsImageUpdateByStationIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}/image`,
        method: "PUT",
        body: queryArg.resourceImageUpload,
      }),
    }),
    labsStationsImageDestroyByStationId: build.mutation<
      LabsStationsImageDestroyByStationIdApiResponse,
      LabsStationsImageDestroyByStationIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}/image`,
        method: "DELETE",
      }),
    }),
    labsStationsSlotsRetrieveByStationId: build.query<
      LabsStationsSlotsRetrieveByStationIdApiResponse,
      LabsStationsSlotsRetrieveByStationIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}/slots`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsStationsSlotsCreateByStationId: build.mutation<
      LabsStationsSlotsCreateByStationIdApiResponse,
      LabsStationsSlotsCreateByStationIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}/slots`,
        method: "POST",
        body: queryArg.stationSlotCreate,
      }),
    }),
    labsStationsSlotsRetrieveByStationIdSlotId: build.query<
      LabsStationsSlotsRetrieveByStationIdSlotIdApiResponse,
      LabsStationsSlotsRetrieveByStationIdSlotIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}/slots/${queryArg.slotId}`,
      }),
    }),
    labsStationsSlotsUpdateByStationIdSlotId: build.mutation<
      LabsStationsSlotsUpdateByStationIdSlotIdApiResponse,
      LabsStationsSlotsUpdateByStationIdSlotIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}/slots/${queryArg.slotId}`,
        method: "PUT",
        body: queryArg.stationSlotUpdate,
      }),
    }),
    labsStationsSlotsPartialUpdateByStationIdSlotId: build.mutation<
      LabsStationsSlotsPartialUpdateByStationIdSlotIdApiResponse,
      LabsStationsSlotsPartialUpdateByStationIdSlotIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}/slots/${queryArg.slotId}`,
        method: "PATCH",
        body: queryArg.patchedStationSlotUpdate,
      }),
    }),
    labsStationsSlotsDestroyByStationIdSlotId: build.mutation<
      LabsStationsSlotsDestroyByStationIdSlotIdApiResponse,
      LabsStationsSlotsDestroyByStationIdSlotIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}/slots/${queryArg.slotId}`,
        method: "DELETE",
      }),
    }),
    labsStationsStorageLayoutRetrieveByStationId: build.query<
      LabsStationsStorageLayoutRetrieveByStationIdApiResponse,
      LabsStationsStorageLayoutRetrieveByStationIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}/storage-layout`,
      }),
    }),
    labsStationsStorageLayoutUpdateByStationId: build.mutation<
      LabsStationsStorageLayoutUpdateByStationIdApiResponse,
      LabsStationsStorageLayoutUpdateByStationIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/${queryArg.stationId}/storage-layout`,
        method: "PUT",
        body: queryArg.storageLayoutWrite,
      }),
    }),
    labsStationsFiltersRetrieve: build.query<
      LabsStationsFiltersRetrieveApiResponse,
      LabsStationsFiltersRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/filters`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsStationsOptionsRetrieve: build.query<
      LabsStationsOptionsRetrieveApiResponse,
      LabsStationsOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/stations/options`,
        params: {
          include_ids: queryArg.includeIds,
          q: queryArg.q,
          room_id: queryArg.roomId,
          station_type_id: queryArg.stationTypeId,
        },
      }),
    }),
    labsStationsReferenceDataRetrieve: build.query<
      LabsStationsReferenceDataRetrieveApiResponse,
      LabsStationsReferenceDataRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/stations/reference-data` }),
    }),
    labsStationsStatusSummaryRetrieve: build.query<
      LabsStationsStatusSummaryRetrieveApiResponse,
      LabsStationsStatusSummaryRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/stations/status-summary` }),
    }),
    labsTelemetryChannelsRetrieveByChannelId: build.query<
      LabsTelemetryChannelsRetrieveByChannelIdApiResponse,
      LabsTelemetryChannelsRetrieveByChannelIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/channels/${queryArg.channelId}`,
      }),
    }),
    labsTelemetryChannelsPartialUpdateByChannelId: build.mutation<
      LabsTelemetryChannelsPartialUpdateByChannelIdApiResponse,
      LabsTelemetryChannelsPartialUpdateByChannelIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/channels/${queryArg.channelId}`,
        method: "PATCH",
        body: queryArg.patchedChannelUpdate,
      }),
    }),
    labsTelemetryChannelsActionsBindTargetCreateByChannelId: build.mutation<
      LabsTelemetryChannelsActionsBindTargetCreateByChannelIdApiResponse,
      LabsTelemetryChannelsActionsBindTargetCreateByChannelIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/channels/${queryArg.channelId}/actions/bind-target`,
        method: "POST",
        body: queryArg.bindTarget,
      }),
    }),
    labsTelemetryChannelsActionsUnbindCreateByChannelId: build.mutation<
      LabsTelemetryChannelsActionsUnbindCreateByChannelIdApiResponse,
      LabsTelemetryChannelsActionsUnbindCreateByChannelIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/channels/${queryArg.channelId}/actions/unbind`,
        method: "POST",
      }),
    }),
    labsTelemetryDeviceProfilesRetrieve: build.query<
      LabsTelemetryDeviceProfilesRetrieveApiResponse,
      LabsTelemetryDeviceProfilesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/device-profiles`,
        params: {
          key: queryArg.key,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          protocol: queryArg.protocol,
          q: queryArg.q,
          status: queryArg.status,
        },
      }),
    }),
    labsTelemetryDeviceProfilesCreate: build.mutation<
      LabsTelemetryDeviceProfilesCreateApiResponse,
      LabsTelemetryDeviceProfilesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/device-profiles`,
        method: "POST",
        body: queryArg.deviceProfileCreate,
      }),
    }),
    labsTelemetryDeviceProfilesRetrieveByProfileId: build.query<
      LabsTelemetryDeviceProfilesRetrieveByProfileIdApiResponse,
      LabsTelemetryDeviceProfilesRetrieveByProfileIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/device-profiles/${queryArg.profileId}`,
      }),
    }),
    labsTelemetryDeviceProfilesActionsApproveCreateByProfileId: build.mutation<
      LabsTelemetryDeviceProfilesActionsApproveCreateByProfileIdApiResponse,
      LabsTelemetryDeviceProfilesActionsApproveCreateByProfileIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/device-profiles/${queryArg.profileId}/actions/approve`,
        method: "POST",
      }),
    }),
    labsTelemetryDevicesRetrieve: build.query<
      LabsTelemetryDevicesRetrieveApiResponse,
      LabsTelemetryDevicesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/devices`,
        params: {
          kind: queryArg.kind,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          q: queryArg.q,
          role: queryArg.role,
          room_id: queryArg.roomId,
          state: queryArg.state,
        },
      }),
    }),
    labsTelemetryDevicesRetrieveByDeviceId: build.query<
      LabsTelemetryDevicesRetrieveByDeviceIdApiResponse,
      LabsTelemetryDevicesRetrieveByDeviceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/devices/${queryArg.deviceId}`,
      }),
    }),
    labsTelemetryDevicesActionsClaimCreateByDeviceId: build.mutation<
      LabsTelemetryDevicesActionsClaimCreateByDeviceIdApiResponse,
      LabsTelemetryDevicesActionsClaimCreateByDeviceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/devices/${queryArg.deviceId}/actions/claim`,
        method: "POST",
        body: queryArg.sourceClaim,
      }),
    }),
    labsTelemetryDevicesActionsRetireCreateByDeviceId: build.mutation<
      LabsTelemetryDevicesActionsRetireCreateByDeviceIdApiResponse,
      LabsTelemetryDevicesActionsRetireCreateByDeviceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/devices/${queryArg.deviceId}/actions/retire`,
        method: "POST",
      }),
    }),
    labsTelemetryGatewaysCreate: build.mutation<
      LabsTelemetryGatewaysCreateApiResponse,
      LabsTelemetryGatewaysCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/gateways`,
        method: "POST",
        body: queryArg.gatewayCreate,
      }),
    }),
    labsTelemetryGatewaysPartialUpdateByDeviceId: build.mutation<
      LabsTelemetryGatewaysPartialUpdateByDeviceIdApiResponse,
      LabsTelemetryGatewaysPartialUpdateByDeviceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/gateways/${queryArg.deviceId}`,
        method: "PATCH",
        body: queryArg.patchedGatewayUpdate,
      }),
    }),
    labsTelemetryGatewaysActionsBindScopeCreateByDeviceId: build.mutation<
      LabsTelemetryGatewaysActionsBindScopeCreateByDeviceIdApiResponse,
      LabsTelemetryGatewaysActionsBindScopeCreateByDeviceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/gateways/${queryArg.deviceId}/actions/bind-scope`,
        method: "POST",
        body: queryArg.bindTarget,
      }),
    }),
    labsTelemetryMetricsRetrieve: build.query<
      LabsTelemetryMetricsRetrieveApiResponse,
      LabsTelemetryMetricsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/metrics`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsTelemetryRoomsSceneRetrieveByRoomId: build.query<
      LabsTelemetryRoomsSceneRetrieveByRoomIdApiResponse,
      LabsTelemetryRoomsSceneRetrieveByRoomIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/rooms/${queryArg.roomId}/scene`,
      }),
    }),
    labsTelemetrySourcesCreate: build.mutation<
      LabsTelemetrySourcesCreateApiResponse,
      LabsTelemetrySourcesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/sources`,
        method: "POST",
        body: queryArg.sourceCreate,
      }),
    }),
    labsTelemetrySourcesPartialUpdateByDeviceId: build.mutation<
      LabsTelemetrySourcesPartialUpdateByDeviceIdApiResponse,
      LabsTelemetrySourcesPartialUpdateByDeviceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/sources/${queryArg.deviceId}`,
        method: "PATCH",
        body: queryArg.patchedSourceUpdate,
      }),
    }),
    labsTelemetrySourcesActionsBindTargetCreateByDeviceId: build.mutation<
      LabsTelemetrySourcesActionsBindTargetCreateByDeviceIdApiResponse,
      LabsTelemetrySourcesActionsBindTargetCreateByDeviceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/sources/${queryArg.deviceId}/actions/bind-target`,
        method: "POST",
        body: queryArg.bindTarget,
      }),
    }),
    labsTelemetrySourcesActionsRequestScanCreateByDeviceId: build.mutation<
      LabsTelemetrySourcesActionsRequestScanCreateByDeviceIdApiResponse,
      LabsTelemetrySourcesActionsRequestScanCreateByDeviceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/sources/${queryArg.deviceId}/actions/request-scan`,
        method: "POST",
      }),
    }),
    labsTelemetrySourcesChannelsRetrieveByDeviceId: build.query<
      LabsTelemetrySourcesChannelsRetrieveByDeviceIdApiResponse,
      LabsTelemetrySourcesChannelsRetrieveByDeviceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/sources/${queryArg.deviceId}/channels`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsTelemetrySourcesChannelsCreateByDeviceId: build.mutation<
      LabsTelemetrySourcesChannelsCreateByDeviceIdApiResponse,
      LabsTelemetrySourcesChannelsCreateByDeviceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/sources/${queryArg.deviceId}/channels`,
        method: "POST",
        body: queryArg.channelsFromProfile,
      }),
    }),
    labsTelemetryTargetsRetrieveByTargetTypeResourceId: build.query<
      LabsTelemetryTargetsRetrieveByTargetTypeResourceIdApiResponse,
      LabsTelemetryTargetsRetrieveByTargetTypeResourceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/targets/${queryArg.targetType}/${queryArg.resourceId}`,
      }),
    }),
    labsTelemetryTargetsEnergyRetrieveByTargetTypeResourceId: build.query<
      LabsTelemetryTargetsEnergyRetrieveByTargetTypeResourceIdApiResponse,
      LabsTelemetryTargetsEnergyRetrieveByTargetTypeResourceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/targets/${queryArg.targetType}/${queryArg.resourceId}/energy`,
        params: {
          include_descendants: queryArg.includeDescendants,
          interval: queryArg.interval,
          metric: queryArg.metric,
          starts_at_gte: queryArg.startsAtGte,
          starts_at_lt: queryArg.startsAtLt,
        },
      }),
    }),
    labsTelemetryTargetsHistoryRetrieveByTargetTypeResourceId: build.query<
      LabsTelemetryTargetsHistoryRetrieveByTargetTypeResourceIdApiResponse,
      LabsTelemetryTargetsHistoryRetrieveByTargetTypeResourceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/targets/${queryArg.targetType}/${queryArg.resourceId}/history`,
        params: {
          include_descendants: queryArg.includeDescendants,
          metrics: queryArg.metrics,
          observed_at_gte: queryArg.observedAtGte,
          observed_at_lt: queryArg.observedAtLt,
          resolution: queryArg.resolution,
        },
      }),
    }),
    labsTelemetryTargetsLatestRetrieveByTargetTypeResourceId: build.query<
      LabsTelemetryTargetsLatestRetrieveByTargetTypeResourceIdApiResponse,
      LabsTelemetryTargetsLatestRetrieveByTargetTypeResourceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/targets/${queryArg.targetType}/${queryArg.resourceId}/latest`,
        params: {
          include_descendants: queryArg.includeDescendants,
          metrics: queryArg.metrics,
        },
      }),
    }),
    labsTelemetryThresholdsRetrieve: build.query<
      LabsTelemetryThresholdsRetrieveApiResponse,
      LabsTelemetryThresholdsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/thresholds`,
        params: {
          metric_id: queryArg.metricId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsTelemetryThresholdsCreate: build.mutation<
      LabsTelemetryThresholdsCreateApiResponse,
      LabsTelemetryThresholdsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/thresholds`,
        method: "POST",
        body: queryArg.thresholdCreate,
      }),
    }),
    labsTelemetryThresholdsPartialUpdateByThresholdId: build.mutation<
      LabsTelemetryThresholdsPartialUpdateByThresholdIdApiResponse,
      LabsTelemetryThresholdsPartialUpdateByThresholdIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/thresholds/${queryArg.thresholdId}`,
        method: "PATCH",
        body: queryArg.patchedThresholdUpdate,
      }),
    }),
    labsTelemetryThresholdsDestroyByThresholdId: build.mutation<
      LabsTelemetryThresholdsDestroyByThresholdIdApiResponse,
      LabsTelemetryThresholdsDestroyByThresholdIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/telemetry/thresholds/${queryArg.thresholdId}`,
        method: "DELETE",
      }),
    }),
    labsVisualModelAssetsRetrieve: build.query<
      LabsVisualModelAssetsRetrieveApiResponse,
      LabsVisualModelAssetsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/visual-model-assets`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsVisualModelAssetsCreate: build.mutation<
      LabsVisualModelAssetsCreateApiResponse,
      LabsVisualModelAssetsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/visual-model-assets`,
        method: "POST",
        body: queryArg.assetUpload,
      }),
    }),
    labsVisualModelAssetsUpdateByAssetId: build.mutation<
      LabsVisualModelAssetsUpdateByAssetIdApiResponse,
      LabsVisualModelAssetsUpdateByAssetIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/visual-model-assets/${queryArg.assetId}`,
        method: "PUT",
        body: queryArg.assetDetails,
        headers: {
          "If-Match": queryArg["If-Match"],
        },
      }),
    }),
    labsVisualModelAssetsDestroyByAssetId: build.mutation<
      LabsVisualModelAssetsDestroyByAssetIdApiResponse,
      LabsVisualModelAssetsDestroyByAssetIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/visual-model-assets/${queryArg.assetId}`,
        method: "DELETE",
        headers: {
          "If-Match": queryArg["If-Match"],
        },
      }),
    }),
    labsVisualModelSelectionsBenchesRetrieve: build.query<
      LabsVisualModelSelectionsBenchesRetrieveApiResponse,
      LabsVisualModelSelectionsBenchesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/visual-model-selections/benches`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsVisualModelSelectionsEquipmentRetrieve: build.query<
      LabsVisualModelSelectionsEquipmentRetrieveApiResponse,
      LabsVisualModelSelectionsEquipmentRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/visual-model-selections/equipment`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsVisualModelSelectionsEquipmentCategoriesRetrieve: build.query<
      LabsVisualModelSelectionsEquipmentCategoriesRetrieveApiResponse,
      LabsVisualModelSelectionsEquipmentCategoriesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/visual-model-selections/equipment-categories`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsVisualModelSelectionsEquipmentProductModelsRetrieve: build.query<
      LabsVisualModelSelectionsEquipmentProductModelsRetrieveApiResponse,
      LabsVisualModelSelectionsEquipmentProductModelsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/visual-model-selections/equipment-product-models`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsVisualModelSelectionsStationTypesRetrieve: build.query<
      LabsVisualModelSelectionsStationTypesRetrieveApiResponse,
      LabsVisualModelSelectionsStationTypesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/visual-model-selections/station-types`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsVisualModelSelectionsStationsRetrieve: build.query<
      LabsVisualModelSelectionsStationsRetrieveApiResponse,
      LabsVisualModelSelectionsStationsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/visual-model-selections/stations`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    labsWorkbookImportsActionsApplyCreate: build.mutation<
      LabsWorkbookImportsActionsApplyCreateApiResponse,
      LabsWorkbookImportsActionsApplyCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/workbook-imports/actions/apply`,
        method: "POST",
        body: queryArg.workbookUpload,
      }),
    }),
    labsWorkbookImportsActionsCheckCreate: build.mutation<
      LabsWorkbookImportsActionsCheckCreateApiResponse,
      LabsWorkbookImportsActionsCheckCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/workbook-imports/actions/check`,
        method: "POST",
        body: queryArg.workbookUpload,
      }),
    }),
    labsWorkbookImportsExportRetrieve: build.query<
      LabsWorkbookImportsExportRetrieveApiResponse,
      LabsWorkbookImportsExportRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/workbook-imports/export` }),
    }),
    labsWorkbookImportsProgressRetrieveByProgressKey: build.query<
      LabsWorkbookImportsProgressRetrieveByProgressKeyApiResponse,
      LabsWorkbookImportsProgressRetrieveByProgressKeyApiArg
    >({
      query: (queryArg) => ({
        url: `/api/labs/workbook-imports/progress/${queryArg.progressKey}`,
      }),
    }),
    labsWorkbookImportsTemplateRetrieve: build.query<
      LabsWorkbookImportsTemplateRetrieveApiResponse,
      LabsWorkbookImportsTemplateRetrieveApiArg
    >({
      query: () => ({ url: `/api/labs/workbook-imports/template` }),
    }),
    loginCreate: build.mutation<LoginCreateApiResponse, LoginCreateApiArg>({
      query: (queryArg) => ({
        url: `/api/login`,
        method: "POST",
        body: queryArg.login,
      }),
    }),
    logoutCreate: build.mutation<LogoutCreateApiResponse, LogoutCreateApiArg>({
      query: () => ({ url: `/api/logout`, method: "POST" }),
    }),
    notificationsList: build.query<
      NotificationsListApiResponse,
      NotificationsListApiArg
    >({
      query: (queryArg) => ({
        url: `/api/notifications`,
        params: {
          display_mode: queryArg.displayMode,
          id_min: queryArg.idMin,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          unread: queryArg.unread,
          user_id: queryArg.userId,
        },
      }),
    }),
    notificationsCreate: build.mutation<
      NotificationsCreateApiResponse,
      NotificationsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/notifications`,
        method: "POST",
        body: queryArg.notificationWrite,
      }),
    }),
    notificationsActionsMarkReadCreateByNotificationId: build.mutation<
      NotificationsActionsMarkReadCreateByNotificationIdApiResponse,
      NotificationsActionsMarkReadCreateByNotificationIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/notifications/${queryArg.notificationId}/actions/mark-read`,
        method: "POST",
      }),
    }),
    notificationsActionsMarkAllReadCreate: build.mutation<
      NotificationsActionsMarkAllReadCreateApiResponse,
      NotificationsActionsMarkAllReadCreateApiArg
    >({
      query: () => ({
        url: `/api/notifications/actions/mark-all-read`,
        method: "POST",
      }),
    }),
    notificationsUnreadCountRetrieve: build.query<
      NotificationsUnreadCountRetrieveApiResponse,
      NotificationsUnreadCountRetrieveApiArg
    >({
      query: () => ({ url: `/api/notifications/unread-count` }),
    }),
    refreshTokenCreate: build.mutation<
      RefreshTokenCreateApiResponse,
      RefreshTokenCreateApiArg
    >({
      query: () => ({ url: `/api/refresh-token`, method: "POST" }),
    }),
    schemaRetrieve: build.query<
      SchemaRetrieveApiResponse,
      SchemaRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/schema/`,
        params: {
          format: queryArg.format,
          lang: queryArg.lang,
        },
      }),
    }),
    sendOtpCreate: build.mutation<
      SendOtpCreateApiResponse,
      SendOtpCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/send-otp`,
        method: "POST",
        body: queryArg.sendOtp,
      }),
    }),
    serviceDeskAdminCannedResponsesRetrieve: build.query<
      ServiceDeskAdminCannedResponsesRetrieveApiResponse,
      ServiceDeskAdminCannedResponsesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/admin/canned-responses`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskAdminCannedResponsesCreate: build.mutation<
      ServiceDeskAdminCannedResponsesCreateApiResponse,
      ServiceDeskAdminCannedResponsesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/admin/canned-responses`,
        method: "POST",
        body: queryArg.adminCannedResponseCreate,
      }),
    }),
    serviceDeskAdminCannedResponsesRetrieveByResponseId: build.query<
      ServiceDeskAdminCannedResponsesRetrieveByResponseIdApiResponse,
      ServiceDeskAdminCannedResponsesRetrieveByResponseIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/admin/canned-responses/${queryArg.responseId}`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskAdminCannedResponsesPartialUpdateByResponseId: build.mutation<
      ServiceDeskAdminCannedResponsesPartialUpdateByResponseIdApiResponse,
      ServiceDeskAdminCannedResponsesPartialUpdateByResponseIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/admin/canned-responses/${queryArg.responseId}`,
        method: "PATCH",
        body: queryArg.patchedAdminCannedResponseUpdate,
      }),
    }),
    serviceDeskAdminCannedResponsesDestroyByResponseId: build.mutation<
      ServiceDeskAdminCannedResponsesDestroyByResponseIdApiResponse,
      ServiceDeskAdminCannedResponsesDestroyByResponseIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/admin/canned-responses/${queryArg.responseId}`,
        method: "DELETE",
      }),
    }),
    serviceDeskAdminSettingsRetrieve: build.query<
      ServiceDeskAdminSettingsRetrieveApiResponse,
      ServiceDeskAdminSettingsRetrieveApiArg
    >({
      query: () => ({ url: `/api/service-desk/admin/settings` }),
    }),
    serviceDeskAdminSettingsPartialUpdate: build.mutation<
      ServiceDeskAdminSettingsPartialUpdateApiResponse,
      ServiceDeskAdminSettingsPartialUpdateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/admin/settings`,
        method: "PATCH",
        body: queryArg.patchedAdminSettingsUpdate,
      }),
    }),
    serviceDeskAdminTransitionsRetrieve: build.query<
      ServiceDeskAdminTransitionsRetrieveApiResponse,
      ServiceDeskAdminTransitionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/admin/transitions`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskAdminTransitionsCreate: build.mutation<
      ServiceDeskAdminTransitionsCreateApiResponse,
      ServiceDeskAdminTransitionsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/admin/transitions`,
        method: "POST",
        body: queryArg.adminTransitionCreate,
      }),
    }),
    serviceDeskAdminTransitionsRetrieveByTransitionId: build.query<
      ServiceDeskAdminTransitionsRetrieveByTransitionIdApiResponse,
      ServiceDeskAdminTransitionsRetrieveByTransitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/admin/transitions/${queryArg.transitionId}`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskAdminTransitionsPartialUpdateByTransitionId: build.mutation<
      ServiceDeskAdminTransitionsPartialUpdateByTransitionIdApiResponse,
      ServiceDeskAdminTransitionsPartialUpdateByTransitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/admin/transitions/${queryArg.transitionId}`,
        method: "PATCH",
        body: queryArg.patchedAdminTransitionUpdate,
      }),
    }),
    serviceDeskAdminTransitionsDestroyByTransitionId: build.mutation<
      ServiceDeskAdminTransitionsDestroyByTransitionIdApiResponse,
      ServiceDeskAdminTransitionsDestroyByTransitionIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/admin/transitions/${queryArg.transitionId}`,
        method: "DELETE",
      }),
    }),
    serviceDeskAttachmentsDownloadRetrieveByAttachmentId: build.query<
      ServiceDeskAttachmentsDownloadRetrieveByAttachmentIdApiResponse,
      ServiceDeskAttachmentsDownloadRetrieveByAttachmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/attachments/${queryArg.attachmentId}/download`,
      }),
    }),
    serviceDeskCannedResponsesRetrieve: build.query<
      ServiceDeskCannedResponsesRetrieveApiResponse,
      ServiceDeskCannedResponsesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/canned-responses`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          ticket: queryArg.ticket,
        },
      }),
    }),
    serviceDeskCategoriesRetrieve: build.query<
      ServiceDeskCategoriesRetrieveApiResponse,
      ServiceDeskCategoriesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/categories`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskCategoriesCreate: build.mutation<
      ServiceDeskCategoriesCreateApiResponse,
      ServiceDeskCategoriesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/categories`,
        method: "POST",
        body: queryArg.adminCategoryCreate,
      }),
    }),
    serviceDeskCategoriesRetrieveByCategoryId: build.query<
      ServiceDeskCategoriesRetrieveByCategoryIdApiResponse,
      ServiceDeskCategoriesRetrieveByCategoryIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/categories/${queryArg.categoryId}`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskCategoriesPartialUpdateByCategoryId: build.mutation<
      ServiceDeskCategoriesPartialUpdateByCategoryIdApiResponse,
      ServiceDeskCategoriesPartialUpdateByCategoryIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/categories/${queryArg.categoryId}`,
        method: "PATCH",
        body: queryArg.patchedAdminCategoryUpdate,
      }),
    }),
    serviceDeskCategoriesDestroyByCategoryId: build.mutation<
      ServiceDeskCategoriesDestroyByCategoryIdApiResponse,
      ServiceDeskCategoriesDestroyByCategoryIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/categories/${queryArg.categoryId}`,
        method: "DELETE",
      }),
    }),
    serviceDeskCategoriesOptionsRetrieve: build.query<
      ServiceDeskCategoriesOptionsRetrieveApiResponse,
      ServiceDeskCategoriesOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/categories/options`,
        params: {
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    serviceDeskLabelsRetrieve: build.query<
      ServiceDeskLabelsRetrieveApiResponse,
      ServiceDeskLabelsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/labels`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskLabelsCreate: build.mutation<
      ServiceDeskLabelsCreateApiResponse,
      ServiceDeskLabelsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/labels`,
        method: "POST",
        body: queryArg.adminLabelCreate,
      }),
    }),
    serviceDeskLabelsRetrieveByLabelId: build.query<
      ServiceDeskLabelsRetrieveByLabelIdApiResponse,
      ServiceDeskLabelsRetrieveByLabelIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/labels/${queryArg.labelId}`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskLabelsPartialUpdateByLabelId: build.mutation<
      ServiceDeskLabelsPartialUpdateByLabelIdApiResponse,
      ServiceDeskLabelsPartialUpdateByLabelIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/labels/${queryArg.labelId}`,
        method: "PATCH",
        body: queryArg.patchedAdminLabelUpdate,
      }),
    }),
    serviceDeskLabelsDestroyByLabelId: build.mutation<
      ServiceDeskLabelsDestroyByLabelIdApiResponse,
      ServiceDeskLabelsDestroyByLabelIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/labels/${queryArg.labelId}`,
        method: "DELETE",
      }),
    }),
    serviceDeskLabelsOptionsRetrieve: build.query<
      ServiceDeskLabelsOptionsRetrieveApiResponse,
      ServiceDeskLabelsOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/labels/options`,
        params: {
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    serviceDeskPeopleOptionsRetrieve: build.query<
      ServiceDeskPeopleOptionsRetrieveApiResponse,
      ServiceDeskPeopleOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/people/options`,
        params: {
          include_ids: queryArg.includeIds,
          is_assignee: queryArg.isAssignee,
          q: queryArg.q,
        },
      }),
    }),
    serviceDeskPrioritiesRetrieve: build.query<
      ServiceDeskPrioritiesRetrieveApiResponse,
      ServiceDeskPrioritiesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/priorities`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskPrioritiesCreate: build.mutation<
      ServiceDeskPrioritiesCreateApiResponse,
      ServiceDeskPrioritiesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/priorities`,
        method: "POST",
        body: queryArg.adminPriorityCreate,
      }),
    }),
    serviceDeskPrioritiesRetrieveByPriorityId: build.query<
      ServiceDeskPrioritiesRetrieveByPriorityIdApiResponse,
      ServiceDeskPrioritiesRetrieveByPriorityIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/priorities/${queryArg.priorityId}`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskPrioritiesPartialUpdateByPriorityId: build.mutation<
      ServiceDeskPrioritiesPartialUpdateByPriorityIdApiResponse,
      ServiceDeskPrioritiesPartialUpdateByPriorityIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/priorities/${queryArg.priorityId}`,
        method: "PATCH",
        body: queryArg.patchedAdminPriorityUpdate,
      }),
    }),
    serviceDeskPrioritiesDestroyByPriorityId: build.mutation<
      ServiceDeskPrioritiesDestroyByPriorityIdApiResponse,
      ServiceDeskPrioritiesDestroyByPriorityIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/priorities/${queryArg.priorityId}`,
        method: "DELETE",
      }),
    }),
    serviceDeskPrioritiesOptionsRetrieve: build.query<
      ServiceDeskPrioritiesOptionsRetrieveApiResponse,
      ServiceDeskPrioritiesOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/priorities/options`,
        params: {
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    serviceDeskResourcesTicketsRetrieveByResourceTypeResourceId: build.query<
      ServiceDeskResourcesTicketsRetrieveByResourceTypeResourceIdApiResponse,
      ServiceDeskResourcesTicketsRetrieveByResourceTypeResourceIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/resources/${queryArg.resourceType}/${queryArg.resourceId}/tickets`,
      }),
    }),
    serviceDeskStatusesRetrieve: build.query<
      ServiceDeskStatusesRetrieveApiResponse,
      ServiceDeskStatusesRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/statuses`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskStatusesCreate: build.mutation<
      ServiceDeskStatusesCreateApiResponse,
      ServiceDeskStatusesCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/statuses`,
        method: "POST",
        body: queryArg.adminStatusCreate,
      }),
    }),
    serviceDeskStatusesRetrieveByStatusId: build.query<
      ServiceDeskStatusesRetrieveByStatusIdApiResponse,
      ServiceDeskStatusesRetrieveByStatusIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/statuses/${queryArg.statusId}`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskStatusesPartialUpdateByStatusId: build.mutation<
      ServiceDeskStatusesPartialUpdateByStatusIdApiResponse,
      ServiceDeskStatusesPartialUpdateByStatusIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/statuses/${queryArg.statusId}`,
        method: "PATCH",
        body: queryArg.patchedAdminStatusUpdate,
      }),
    }),
    serviceDeskStatusesOptionsRetrieve: build.query<
      ServiceDeskStatusesOptionsRetrieveApiResponse,
      ServiceDeskStatusesOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/statuses/options`,
        params: {
          include_ids: queryArg.includeIds,
          q: queryArg.q,
          system_state: queryArg.systemState,
        },
      }),
    }),
    serviceDeskTeamsRetrieve: build.query<
      ServiceDeskTeamsRetrieveApiResponse,
      ServiceDeskTeamsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/teams`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskTeamsCreate: build.mutation<
      ServiceDeskTeamsCreateApiResponse,
      ServiceDeskTeamsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/teams`,
        method: "POST",
        body: queryArg.adminTeamCreate,
      }),
    }),
    serviceDeskTeamsRetrieveByTeamId: build.query<
      ServiceDeskTeamsRetrieveByTeamIdApiResponse,
      ServiceDeskTeamsRetrieveByTeamIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/teams/${queryArg.teamId}`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskTeamsPartialUpdateByTeamId: build.mutation<
      ServiceDeskTeamsPartialUpdateByTeamIdApiResponse,
      ServiceDeskTeamsPartialUpdateByTeamIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/teams/${queryArg.teamId}`,
        method: "PATCH",
        body: queryArg.patchedAdminTeamUpdate,
      }),
    }),
    serviceDeskTeamsDestroyByTeamId: build.mutation<
      ServiceDeskTeamsDestroyByTeamIdApiResponse,
      ServiceDeskTeamsDestroyByTeamIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/teams/${queryArg.teamId}`,
        method: "DELETE",
      }),
    }),
    serviceDeskTeamsOptionsRetrieve: build.query<
      ServiceDeskTeamsOptionsRetrieveApiResponse,
      ServiceDeskTeamsOptionsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/teams/options`,
        params: {
          include_ids: queryArg.includeIds,
          q: queryArg.q,
        },
      }),
    }),
    serviceDeskTicketsRetrieve: build.query<
      ServiceDeskTicketsRetrieveApiResponse,
      ServiceDeskTicketsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets`,
        params: {
          assignee_id: queryArg.assigneeId,
          category_id: queryArg.categoryId,
          created_at_gte: queryArg.createdAtGte,
          created_at_lt: queryArg.createdAtLt,
          external_reference: queryArg.externalReference,
          impact: queryArg.impact,
          key: queryArg.key,
          label: queryArg.label,
          no_team: queryArg.noTeam,
          ordering: queryArg.ordering,
          overdue: queryArg.overdue,
          page: queryArg.page,
          page_path: queryArg.pagePath,
          page_size: queryArg.pageSize,
          parent_key: queryArg.parentKey,
          priority_id: queryArg.priorityId,
          q: queryArg.q,
          requester_id: queryArg.requesterId,
          resolution_code: queryArg.resolutionCode,
          resolution_due_at_gte: queryArg.resolutionDueAtGte,
          resolution_due_at_lt: queryArg.resolutionDueAtLt,
          resource_id: queryArg.resourceId,
          resource_type: queryArg.resourceType,
          source: queryArg.source,
          status: queryArg.status,
          status_id: queryArg.statusId,
          system_state: queryArg.systemState,
          team_id: queryArg.teamId,
          ticket_type: queryArg.ticketType,
          unassigned: queryArg.unassigned,
          updated_at_gte: queryArg.updatedAtGte,
          updated_at_lt: queryArg.updatedAtLt,
          urgency: queryArg.urgency,
          watcher_id: queryArg.watcherId,
        },
      }),
    }),
    serviceDeskTicketsCreate: build.mutation<
      ServiceDeskTicketsCreateApiResponse,
      ServiceDeskTicketsCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets`,
        method: "POST",
        body: queryArg.ticketCreateRequest,
      }),
    }),
    serviceDeskTicketsRetrieveByKey: build.query<
      ServiceDeskTicketsRetrieveByKeyApiResponse,
      ServiceDeskTicketsRetrieveByKeyApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}`,
      }),
    }),
    serviceDeskTicketsPartialUpdateByKey: build.mutation<
      ServiceDeskTicketsPartialUpdateByKeyApiResponse,
      ServiceDeskTicketsPartialUpdateByKeyApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}`,
        method: "PATCH",
        body: queryArg.patchedTicketUpdateRequest,
      }),
    }),
    serviceDeskTicketsActionsAssignCreateByKey: build.mutation<
      ServiceDeskTicketsActionsAssignCreateByKeyApiResponse,
      ServiceDeskTicketsActionsAssignCreateByKeyApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/actions/assign`,
        method: "POST",
        body: queryArg.ticketAssignRequest,
      }),
    }),
    serviceDeskTicketsActionsSubmitCsatCreateByKey: build.mutation<
      ServiceDeskTicketsActionsSubmitCsatCreateByKeyApiResponse,
      ServiceDeskTicketsActionsSubmitCsatCreateByKeyApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/actions/submit-csat`,
        method: "POST",
        body: queryArg.csatRequest,
      }),
    }),
    serviceDeskTicketsActionsTransitionCreateByKey: build.mutation<
      ServiceDeskTicketsActionsTransitionCreateByKeyApiResponse,
      ServiceDeskTicketsActionsTransitionCreateByKeyApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/actions/transition`,
        method: "POST",
        body: queryArg.ticketTransitionRequest,
      }),
    }),
    serviceDeskTicketsActivityRetrieveByKey: build.query<
      ServiceDeskTicketsActivityRetrieveByKeyApiResponse,
      ServiceDeskTicketsActivityRetrieveByKeyApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/activity`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskTicketsAttachmentsCreateByKey: build.mutation<
      ServiceDeskTicketsAttachmentsCreateByKeyApiResponse,
      ServiceDeskTicketsAttachmentsCreateByKeyApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/attachments`,
        method: "POST",
        body: queryArg.attachmentUploadRequest,
      }),
    }),
    serviceDeskTicketsAttachmentsRetrieveByKeyAttachmentId: build.query<
      ServiceDeskTicketsAttachmentsRetrieveByKeyAttachmentIdApiResponse,
      ServiceDeskTicketsAttachmentsRetrieveByKeyAttachmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/attachments/${queryArg.attachmentId}`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskTicketsAttachmentsDestroyByKeyAttachmentId: build.mutation<
      ServiceDeskTicketsAttachmentsDestroyByKeyAttachmentIdApiResponse,
      ServiceDeskTicketsAttachmentsDestroyByKeyAttachmentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/attachments/${queryArg.attachmentId}`,
        method: "DELETE",
      }),
    }),
    serviceDeskTicketsCommentsRetrieveByKey: build.query<
      ServiceDeskTicketsCommentsRetrieveByKeyApiResponse,
      ServiceDeskTicketsCommentsRetrieveByKeyApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/comments`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskTicketsCommentsCreateByKey: build.mutation<
      ServiceDeskTicketsCommentsCreateByKeyApiResponse,
      ServiceDeskTicketsCommentsCreateByKeyApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/comments`,
        method: "POST",
        body: queryArg.commentCreateRequest,
      }),
    }),
    serviceDeskTicketsCommentsRetrieveByKeyCommentId: build.query<
      ServiceDeskTicketsCommentsRetrieveByKeyCommentIdApiResponse,
      ServiceDeskTicketsCommentsRetrieveByKeyCommentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/comments/${queryArg.commentId}`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskTicketsCommentsPartialUpdateByKeyCommentId: build.mutation<
      ServiceDeskTicketsCommentsPartialUpdateByKeyCommentIdApiResponse,
      ServiceDeskTicketsCommentsPartialUpdateByKeyCommentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/comments/${queryArg.commentId}`,
        method: "PATCH",
        body: queryArg.patchedCommentUpdateRequest,
      }),
    }),
    serviceDeskTicketsCommentsDestroyByKeyCommentId: build.mutation<
      ServiceDeskTicketsCommentsDestroyByKeyCommentIdApiResponse,
      ServiceDeskTicketsCommentsDestroyByKeyCommentIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/comments/${queryArg.commentId}`,
        method: "DELETE",
      }),
    }),
    serviceDeskTicketsLinksRetrieveByKey: build.query<
      ServiceDeskTicketsLinksRetrieveByKeyApiResponse,
      ServiceDeskTicketsLinksRetrieveByKeyApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/links`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskTicketsLinksCreateByKey: build.mutation<
      ServiceDeskTicketsLinksCreateByKeyApiResponse,
      ServiceDeskTicketsLinksCreateByKeyApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/links`,
        method: "POST",
        body: queryArg.ticketLinkRequest,
      }),
    }),
    serviceDeskTicketsLinksRetrieveByKeyLinkId: build.query<
      ServiceDeskTicketsLinksRetrieveByKeyLinkIdApiResponse,
      ServiceDeskTicketsLinksRetrieveByKeyLinkIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/links/${queryArg.linkId}`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskTicketsLinksDestroyByKeyLinkId: build.mutation<
      ServiceDeskTicketsLinksDestroyByKeyLinkIdApiResponse,
      ServiceDeskTicketsLinksDestroyByKeyLinkIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/links/${queryArg.linkId}`,
        method: "DELETE",
      }),
    }),
    serviceDeskTicketsResourcesCreateByKey: build.mutation<
      ServiceDeskTicketsResourcesCreateByKeyApiResponse,
      ServiceDeskTicketsResourcesCreateByKeyApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/resources`,
        method: "POST",
        body: queryArg.linkResourceRequest,
      }),
    }),
    serviceDeskTicketsResourcesDestroyByKeyResourceTypeResourceId:
      build.mutation<
        ServiceDeskTicketsResourcesDestroyByKeyResourceTypeResourceIdApiResponse,
        ServiceDeskTicketsResourcesDestroyByKeyResourceTypeResourceIdApiArg
      >({
        query: (queryArg) => ({
          url: `/api/service-desk/tickets/${queryArg.key}/resources/${queryArg.resourceType}/${queryArg.resourceId}`,
          method: "DELETE",
          params: {
            page: queryArg.page,
            page_size: queryArg.pageSize,
          },
        }),
      }),
    serviceDeskTicketsWatchersCreateByKey: build.mutation<
      ServiceDeskTicketsWatchersCreateByKeyApiResponse,
      ServiceDeskTicketsWatchersCreateByKeyApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/watchers`,
        method: "POST",
        body: queryArg.watcherRequest,
      }),
    }),
    serviceDeskTicketsWatchersDestroyByKeyUserId: build.mutation<
      ServiceDeskTicketsWatchersDestroyByKeyUserIdApiResponse,
      ServiceDeskTicketsWatchersDestroyByKeyUserIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/watchers/${queryArg.userId}`,
        method: "DELETE",
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskTicketsWorkLogsRetrieveByKey: build.query<
      ServiceDeskTicketsWorkLogsRetrieveByKeyApiResponse,
      ServiceDeskTicketsWorkLogsRetrieveByKeyApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/work-logs`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    serviceDeskTicketsWorkLogsCreateByKey: build.mutation<
      ServiceDeskTicketsWorkLogsCreateByKeyApiResponse,
      ServiceDeskTicketsWorkLogsCreateByKeyApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/work-logs`,
        method: "POST",
        body: queryArg.workLogRequest,
        headers: {
          "Idempotency-Key": queryArg["Idempotency-Key"],
        },
      }),
    }),
    serviceDeskTicketsWorkLogsRetrieveByKeyWorkLogId: build.query<
      ServiceDeskTicketsWorkLogsRetrieveByKeyWorkLogIdApiResponse,
      ServiceDeskTicketsWorkLogsRetrieveByKeyWorkLogIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/work-logs/${queryArg.workLogId}`,
      }),
    }),
    serviceDeskTicketsWorkLogsPartialUpdateByKeyWorkLogId: build.mutation<
      ServiceDeskTicketsWorkLogsPartialUpdateByKeyWorkLogIdApiResponse,
      ServiceDeskTicketsWorkLogsPartialUpdateByKeyWorkLogIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/work-logs/${queryArg.workLogId}`,
        method: "PATCH",
        body: queryArg.patchedWorkLogRequest,
        headers: {
          "If-Match": queryArg["If-Match"],
        },
      }),
    }),
    serviceDeskTicketsWorkLogsDestroyByKeyWorkLogId: build.mutation<
      ServiceDeskTicketsWorkLogsDestroyByKeyWorkLogIdApiResponse,
      ServiceDeskTicketsWorkLogsDestroyByKeyWorkLogIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/${queryArg.key}/work-logs/${queryArg.workLogId}`,
        method: "DELETE",
        headers: {
          "If-Match": queryArg["If-Match"],
        },
      }),
    }),
    serviceDeskTicketsStatsRetrieve: build.query<
      ServiceDeskTicketsStatsRetrieveApiResponse,
      ServiceDeskTicketsStatsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/tickets/stats`,
        params: {
          days: queryArg.days,
        },
      }),
    }),
    serviceDeskWorkLogsRetrieve: build.query<
      ServiceDeskWorkLogsRetrieveApiResponse,
      ServiceDeskWorkLogsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/work-logs`,
        params: {
          author_id: queryArg.authorId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          scope: queryArg.scope,
          started_at_gte: queryArg.startedAtGte,
          started_at_lt: queryArg.startedAtLt,
          team_id: queryArg.teamId,
          ticket_key: queryArg.ticketKey,
        },
      }),
    }),
    serviceDeskWorkLogsContributorsRetrieve: build.query<
      ServiceDeskWorkLogsContributorsRetrieveApiResponse,
      ServiceDeskWorkLogsContributorsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/work-logs/contributors`,
        params: {
          author_id: queryArg.authorId,
          page: queryArg.page,
          page_size: queryArg.pageSize,
          scope: queryArg.scope,
          started_at_gte: queryArg.startedAtGte,
          started_at_lt: queryArg.startedAtLt,
          team_id: queryArg.teamId,
          ticket_key: queryArg.ticketKey,
        },
      }),
    }),
    serviceDeskWorkLogsSummaryRetrieve: build.query<
      ServiceDeskWorkLogsSummaryRetrieveApiResponse,
      ServiceDeskWorkLogsSummaryRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/service-desk/work-logs/summary`,
        params: {
          author_id: queryArg.authorId,
          scope: queryArg.scope,
          started_at_gte: queryArg.startedAtGte,
          started_at_lt: queryArg.startedAtLt,
          team_id: queryArg.teamId,
          ticket_key: queryArg.ticketKey,
        },
      }),
    }),
    userGroupsRetrieve: build.query<
      UserGroupsRetrieveApiResponse,
      UserGroupsRetrieveApiArg
    >({
      query: (queryArg) => ({
        url: `/api/user-groups`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    userGroupsUsersRetrieveByGroupId: build.query<
      UserGroupsUsersRetrieveByGroupIdApiResponse,
      UserGroupsUsersRetrieveByGroupIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/user-groups/${queryArg.groupId}/users`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
        },
      }),
    }),
    usersRetrieve: build.query<UsersRetrieveApiResponse, UsersRetrieveApiArg>({
      query: (queryArg) => ({
        url: `/api/users`,
        params: {
          page: queryArg.page,
          page_size: queryArg.pageSize,
          username: queryArg.username,
        },
      }),
    }),
    usersRetrieveById: build.query<
      UsersRetrieveByIdApiResponse,
      UsersRetrieveByIdApiArg
    >({
      query: (queryArg) => ({ url: `/api/users/${queryArg.id}` }),
    }),
    usersPartialUpdateById: build.mutation<
      UsersPartialUpdateByIdApiResponse,
      UsersPartialUpdateByIdApiArg
    >({
      query: (queryArg) => ({
        url: `/api/users/${queryArg.id}`,
        method: "PATCH",
        body: queryArg.patchedUpdateUser,
      }),
    }),
    usersAvatarRetrieve: build.query<
      UsersAvatarRetrieveApiResponse,
      UsersAvatarRetrieveApiArg
    >({
      query: () => ({ url: `/api/users/avatar` }),
    }),
    usersAvatarCreate: build.mutation<
      UsersAvatarCreateApiResponse,
      UsersAvatarCreateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/users/avatar`,
        method: "POST",
        body: queryArg.userAvatarUpload,
      }),
    }),
    usersAvatarDestroy: build.mutation<
      UsersAvatarDestroyApiResponse,
      UsersAvatarDestroyApiArg
    >({
      query: () => ({ url: `/api/users/avatar`, method: "DELETE" }),
    }),
    usersMeRetrieve: build.query<
      UsersMeRetrieveApiResponse,
      UsersMeRetrieveApiArg
    >({
      query: () => ({ url: `/api/users/me` }),
    }),
    getInternalChanges: build.query<
      GetInternalChangesApiResponse,
      GetInternalChangesApiArg
    >({
      query: (queryArg) => ({
        url: `/internal/changes/${queryArg.entity}`,
        params: {
          epoch: queryArg.epoch,
          limit: queryArg.limit,
          version_min: queryArg.versionMin,
          wait: queryArg.wait,
        },
      }),
    }),
    getInternalDigest: build.query<
      GetInternalDigestApiResponse,
      GetInternalDigestApiArg
    >({
      query: (queryArg) => ({ url: `/internal/digest/${queryArg.entity}` }),
    }),
    getInternalInfo: build.query<
      GetInternalInfoApiResponse,
      GetInternalInfoApiArg
    >({
      query: () => ({ url: `/internal/info` }),
    }),
    getInternalSnapshot: build.query<
      GetInternalSnapshotApiResponse,
      GetInternalSnapshotApiArg
    >({
      query: (queryArg) => ({
        url: `/internal/snapshot/${queryArg.entity}`,
        params: {
          after: queryArg.after,
          limit: queryArg.limit,
        },
      }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as generatedApi };
export type AgentCheckInBookingApiResponse =
  /** status 200 Check-in result */ AgentBookingCheckInResponse;
export type AgentCheckInBookingApiArg = {
  agentBookingValidationRequest: AgentBookingValidationRequest;
};
export type AgentCompleteBookingApiResponse =
  /** status 200 End result */ AgentBookingCompleteResponse;
export type AgentCompleteBookingApiArg = {
  agentBookingValidationRequest: AgentBookingValidationRequest;
};
export type AgentExtendBookingApiResponse =
  /** status 200 Extension result */ AgentBookingExtendResponse;
export type AgentExtendBookingApiArg = {
  agentBookingExtendRequest: AgentBookingExtendRequest;
};
export type AgentValidateBookingApiResponse =
  /** status 200 Eligibility */ AgentBookingValidationResponse;
export type AgentValidateBookingApiArg = {
  agentBookingValidationRequest: AgentBookingValidationRequest;
};
export type AgentDeviceObservationsActionsReportCreateApiResponse =
  /** status 200  */ AgentDeviceObservationsObservationSerializersObservationAcknowledgmentDetailResponseRead;
export type AgentDeviceObservationsActionsReportCreateApiArg = {
  /** Durable UUID batch key; reuse on retry with the same content. */
  "Idempotency-Key": string;
  deviceObservationReport: DeviceObservationReport;
};
export type EnrollAgentApiResponse =
  /** status 201 Agent successfully enrolled */ AgentDetailResponseRead;
export type EnrollAgentApiArg = {
  enrollAgentRequest: EnrollAgentRequest;
};
export type AgentReportActivityApiResponse =
  /** status 200 Activity recorded */ AgentActivityResponseRead;
export type AgentReportActivityApiArg = {
  patchedAgentActivityReport: PatchedAgentActivityReport;
};
export type AgentReportComputingProfileApiResponse =
  /** status 200 Computing profile recorded */ AgentComputingProfileResponse;
export type AgentReportComputingProfileApiArg = {
  patchedAgentComputingProfileReport: PatchedAgentComputingProfileReport;
};
export type AgentHeartbeatApiResponse =
  /** status 200 Heartbeat acknowledged */ AgentHeartbeatResponse;
export type AgentHeartbeatApiArg = {
  agentHeartbeatRequest: AgentHeartbeatRequest;
};
export type GetAgentInfoApiResponse =
  /** status 200 Server agent metadata */ AgentInfoResponse;
export type GetAgentInfoApiArg = void;
export type AgentLicenseChecksRetrieveApiResponse =
  /** status 200  */ AgentLicenseChecksLicenseCheckSerializersAgentLicenseChecksDetailResponse;
export type AgentLicenseChecksRetrieveApiArg = void;
export type AgentLicenseChecksActionsReportCreateByCheckKeyApiResponse =
  /** status 200  */ AgentLicenseCheckReportLicenseCheckSerializersLicenseCheckRunAcknowledgmentDetailResponseRead;
export type AgentLicenseChecksActionsReportCreateByCheckKeyApiArg = {
  /** Durable UUID run key; reuse on retry with the same content. */
  "Idempotency-Key": string;
  checkKey: string;
  licenseCheckRunReport: LicenseCheckRunReport;
};
export type AgentMonitoringPolicyRetrieveApiResponse =
  /** status 200  */ AgentMonitoringPolicyObservationSerializersMonitoringPolicyDetailResponse;
export type AgentMonitoringPolicyRetrieveApiArg = void;
export type AgentRecordSessionLogApiResponse =
  | /** status 200 Same event already stored; no change */ AgentSessionLogResponseRead
  | /** status 201 Session stored */ AgentSessionLogResponseRead;
export type AgentRecordSessionLogApiArg = {
  agentSessionLogReport: AgentSessionLogReport;
};
export type AgentReportStorageQuotasApiResponse =
  /** status 200 Storage quotas processed */ AgentStorageQuotaResponse;
export type AgentReportStorageQuotasApiArg = {
  agentStorageQuotaReport: AgentStorageQuotaReport;
};
export type AgentTelemetryConfigRetrieveApiResponse =
  /** status 200  */ AgentTelemetryConfigTelemetryGatewayConfigDetailResponse;
export type AgentTelemetryConfigRetrieveApiArg = void;
export type AgentTelemetryDiscoveriesCreateApiResponse =
  /** status 200  */ AgentTelemetryDiscoveriesTelemetryDiscoveryReportResultDetailResponse;
export type AgentTelemetryDiscoveriesCreateApiArg = {
  discoveryReport: DiscoveryReport;
};
export type AgentTelemetrySamplesBulkCreateApiResponse =
  /** status 200  */ AgentTelemetryIngestTelemetryTelemetryIngestResultDetailResponse;
export type AgentTelemetrySamplesBulkCreateApiArg = {
  /** UUID per batch; reuse it on retry with the same body to get the first response. */
  "Idempotency-Key"?: string;
  telemetryBulk: TelemetryBulk;
};
export type AgentCheckUserAccessApiResponse =
  /** status 200 Access summary */ AgentUserAccessResponse;
export type AgentCheckUserAccessApiArg = {
  agentUserAccessRequest: AgentUserAccessRequest;
};
export type AadLoginCreateApiResponse =
  /** status 200  */ AadLoginSerializerAadLoginResponseDetailResponse;
export type AadLoginCreateApiArg = {
  aadLogin: AadLoginWrite;
};
export type ListAgentsApiResponse =
  /** status 200 Page of agents */ AgentListResponseRead;
export type ListAgentsApiArg = {
  /** Comma-separated computing equipment ids (1..100); returns only their agents. */
  equipment?: string;
  /** Computing equipment UID; returns only its agents. */
  equipmentUid?: string;
  /** Page number (>= 1) */
  page?: number;
  /** Page size (1..100, default 25) */
  pageSize?: number;
  /** Comma-separated agent states: pending, active, revoked, decommissioned. */
  state?: string;
};
export type CreateAgentGrantApiResponse =
  /** status 201 Enrollment grant issued */ EnrollmentGrantIssuedResponse;
export type CreateAgentGrantApiArg = {
  createAgentGrantRequest: CreateAgentGrantRequest;
};
export type GetAgentDetailApiResponse =
  /** status 200 Agent detail */ AgentDetailResponseRead;
export type GetAgentDetailApiArg = {
  id: number;
};
export type DecommissionAgentApiResponse =
  /** status 200 Agent decommissioned */ AgentDetailResponseRead;
export type DecommissionAgentApiArg = {
  id: number;
};
export type RevokeAgentApiResponse =
  /** status 200 Agent revoked */ AgentDetailResponseRead;
export type RevokeAgentApiArg = {
  id: number;
};
export type ListAgentGrantsApiResponse =
  /** status 200 Page of grants */ EnrollmentGrantListResponseRead;
export type ListAgentGrantsApiArg = {
  id: number;
  /** Page number (>= 1) */
  page?: number;
  /** Page size (1..100, default 25) */
  pageSize?: number;
};
export type CreateAgentRecoveryGrantApiResponse =
  /** status 201 Grant issued */ EnrollmentGrantIssuedResponse;
export type CreateAgentRecoveryGrantApiArg = {
  id: number;
  createGrantForAgentRequest: CreateGrantForAgentRequest;
};
export type RevokeAgentGrantApiResponse =
  /** status 200 Grant revoked */ EnrollmentGrantResponseRead;
export type RevokeAgentGrantApiArg = {
  grantId: number;
  id: number;
};
export type BenchBookingCalendarFeedIcsApiResponse =
  /** status 200 text/calendar */ Blob;
export type BenchBookingCalendarFeedIcsApiArg = {
  token: string;
};
export type CsrfTokenRetrieveApiResponse =
  /** status 200  */ CsrfTokenSerializerCsrfTokenResponseDetailResponse;
export type CsrfTokenRetrieveApiArg = void;
export type LabsAnalyticsBenchGroupRetrieveApiResponse =
  /** status 200  */ BenchGroupSummarySerializersBenchGroupSummaryListResponse;
export type LabsAnalyticsBenchGroupRetrieveApiArg = void;
export type LabsAnalyticsBookedVsUsedRetrieveApiResponse =
  /** status 200  */ BookedVsUsedAnalyticsSerializersBookedVsUsedDetailResponseRead;
export type LabsAnalyticsBookedVsUsedRetrieveApiArg = {
  /** Window start (included): counts bookings, sessions and equipment states whose end is at or after this instant (ends_at >= value). Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime (YYYY-MM-DDTHH:MM:SS[.fraction](Z|+HH:MM)). */
  endsAtGte: string;
  /** Window end (excluded): counts bookings, sessions and equipment states whose start is before this instant (starts_at < value). Must be later than ends_at_gte. Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime (YYYY-MM-DDTHH:MM:SS[.fraction](Z|+HH:MM)). */
  startsAtLt: string;
};
export type LabsAnalyticsBookingRetrieveApiResponse =
  /** status 200  */ BookingCountAnalyticsResponse;
export type LabsAnalyticsBookingRetrieveApiArg = {
  /** Buckets whose local day is on or after this day (date >= value, included; YYYY-MM-DD). Requires `unit`. For `unit=day` the default is 30 days before `date_lt`. */
  dateGte?: string;
  /** Buckets whose local day is before this day (date < value, excluded; YYYY-MM-DD). Requires `unit`. For `unit=day` the default is tomorrow, so today is included; a range covers at most 366 days. For November 2-8, send date_gte=2026-11-02 and date_lt=2026-11-09. */
  dateLt?: string;
  /** * `day` - day
   * `week` - week
   * `month` - month
   * `quarter` - quarter
   * `year` - year */
  unit?: "day" | "week" | "month" | "quarter" | "year";
};
export type LabsAnalyticsEquipmentAvailabilityRetrieveApiResponse =
  /** status 200  */ EquipmentAvailabilityAnalyticsSerializersEquipmentAvailabilityDetailResponseRead;
export type LabsAnalyticsEquipmentAvailabilityRetrieveApiArg = {
  /** Window start (included): counts bookings, sessions and equipment states whose end is at or after this instant (ends_at >= value). Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime (YYYY-MM-DDTHH:MM:SS[.fraction](Z|+HH:MM)). */
  endsAtGte: string;
  /** Window end (excluded): counts bookings, sessions and equipment states whose start is before this instant (starts_at < value). Must be later than ends_at_gte. Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime (YYYY-MM-DDTHH:MM:SS[.fraction](Z|+HH:MM)). */
  startsAtLt: string;
};
export type LabsAnalyticsFinanceExpenseTypeBreakdownRetrieveApiResponse =
  /** status 200  */ FinanceBreakdownAnalyticsSerializersFinanceBreakdownDetailResponseRead;
export type LabsAnalyticsFinanceExpenseTypeBreakdownRetrieveApiArg = {
  /** Explicit three-letter currency; no FX conversion. */
  currency: string;
  /** First calendar month of the window (YYYY-MM, included). */
  monthGte: string;
  /** Calendar month the window stops before (YYYY-MM, excluded); 1 to 24 months after month_gte. For January to March 2026, send month_gte=2026-01 and month_lt=2026-04. */
  monthLt: string;
  /** IANA zone for procurement timestamps and midnight boundaries. Expense paid_at dates are not shifted. */
  timezone?: string;
};
export type LabsAnalyticsFinanceMonthlyTrendsRetrieveApiResponse =
  /** status 200  */ FinanceMonthlyTrendsAnalyticsSerializersFinanceMonthlyTrendsDetailResponse;
export type LabsAnalyticsFinanceMonthlyTrendsRetrieveApiArg = {
  /** Explicit three-letter currency; no FX conversion. */
  currency: string;
  /** First calendar month of the window (YYYY-MM, included). */
  monthGte: string;
  /** Calendar month the window stops before (YYYY-MM, excluded); 1 to 24 months after month_gte. For January to March 2026, send month_gte=2026-01 and month_lt=2026-04. */
  monthLt: string;
  /** IANA zone for procurement timestamps and midnight boundaries. Expense paid_at dates are not shifted. */
  timezone?: string;
};
export type LabsAnalyticsFinanceSummaryRetrieveApiResponse =
  /** status 200  */ FinanceSummaryAnalyticsSerializersFinanceSummaryDetailResponse;
export type LabsAnalyticsFinanceSummaryRetrieveApiArg = {
  /** Explicit three-letter currency; no FX conversion. */
  currency: string;
  /** First calendar month of the window (YYYY-MM, included). */
  monthGte: string;
  /** Calendar month the window stops before (YYYY-MM, excluded); 1 to 24 months after month_gte. For January to March 2026, send month_gte=2026-01 and month_lt=2026-04. */
  monthLt: string;
  /** IANA zone for procurement timestamps and midnight boundaries. Expense paid_at dates are not shifted. */
  timezone?: string;
};
export type LabsAnalyticsLabCountRetrieveApiResponse =
  /** status 200  */ LabCountAnalyticsResponse;
export type LabsAnalyticsLabCountRetrieveApiArg = {
  /** Buckets whose local day is on or after this day (date >= value, included; YYYY-MM-DD). Requires `unit`. For `unit=day` the default is 30 days before `date_lt`. */
  dateGte?: string;
  /** Buckets whose local day is before this day (date < value, excluded; YYYY-MM-DD). Requires `unit`. For `unit=day` the default is tomorrow, so today is included; a range covers at most 366 days. For November 2-8, send date_gte=2026-11-02 and date_lt=2026-11-09. */
  dateLt?: string;
  /** * `day` - day
   * `week` - week
   * `month` - month
   * `quarter` - quarter
   * `year` - year */
  unit?: "day" | "week" | "month" | "quarter" | "year";
};
export type LabsAnalyticsLabEfficiencyRetrieveApiResponse =
  /** status 200  */ LabEfficiencySerializersLabEfficiencyListResponse;
export type LabsAnalyticsLabEfficiencyRetrieveApiArg = {
  /** Window start (included): counts sessions, bookings and usage records whose end is at or after this instant (ends_at >= value); only their time inside the window counts, and one that only touches this bound has none and is left out. Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime (YYYY-MM-DDTHH:MM:SS[.fraction](Z|+HH:MM)). */
  endsAtGte: string;
  /** * `asc` - asc
   * `desc` - desc */
  order?: "asc" | "desc";
  /** Window end (excluded): counts sessions, bookings and usage records whose start is before this instant (starts_at < value). Must be later than ends_at_gte. Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime (YYYY-MM-DDTHH:MM:SS[.fraction](Z|+HH:MM)). */
  startsAtLt: string;
  top?: number;
};
export type LabsAnalyticsLabEquipmentStatusRetrieveApiResponse =
  /** status 200  */ EquipmentStatusSummarySerializersEquipmentStatusSummaryListResponse;
export type LabsAnalyticsLabEquipmentStatusRetrieveApiArg = void;
export type LabsAnalyticsLabUsageByTimeframeRetrieveApiResponse =
  /** status 200  */ LabUsageTimeframeSerializersLabUsageTimeframeListResponse;
export type LabsAnalyticsLabUsageByTimeframeRetrieveApiArg = {
  /** Window start (included): counts sessions, bookings and usage records whose end is at or after this instant (ends_at >= value); only their time inside the window counts, and one that only touches this bound has none and is left out. Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime (YYYY-MM-DDTHH:MM:SS[.fraction](Z|+HH:MM)). */
  endsAtGte: string;
  /** Window end (excluded): counts sessions, bookings and usage records whose start is before this instant (starts_at < value). Must be later than ends_at_gte. Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime (YYYY-MM-DDTHH:MM:SS[.fraction](Z|+HH:MM)). */
  startsAtLt: string;
};
export type LabsAnalyticsLabVisitsRetrieveApiResponse =
  /** status 200  */ LabVisitAnalyticsResponse;
export type LabsAnalyticsLabVisitsRetrieveApiArg = {
  /** Buckets whose local day is on or after this day (date >= value, included; YYYY-MM-DD). Requires `unit`. For `unit=day` the default is 30 days before `date_lt`. */
  dateGte?: string;
  /** Buckets whose local day is before this day (date < value, excluded; YYYY-MM-DD). Requires `unit`. For `unit=day` the default is tomorrow, so today is included; a range covers at most 366 days. For November 2-8, send date_gte=2026-11-02 and date_lt=2026-11-09. */
  dateLt?: string;
  /** * `day` - day
   * `week` - week
   * `month` - month
   * `quarter` - quarter
   * `year` - year */
  unit?: "day" | "week" | "month" | "quarter" | "year";
};
export type LabsAnalyticsLabVisitsCreateApiResponse =
  /** status 200  */ LabVisitCreatedSerializersLabVisitLogResponseDetailResponse;
export type LabsAnalyticsLabVisitsCreateApiArg = {
  labVisitLogCreate: LabVisitLogCreate;
};
export type LabsAnalyticsNoShowsRetrieveApiResponse =
  /** status 200  */ NoShowReportSerializersNoShowReportDetailResponseRead;
export type LabsAnalyticsNoShowsRetrieveApiArg = {
  /** * `user` - Person
   * `bench` - Bench */
  groupBy?: "user" | "bench";
  limit?: number;
  /** Bookings that start at or after this instant (starts_at >= value, included). Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime. */
  startsAtGte: string;
  /** Bookings that start before this instant (starts_at < value, excluded). Must be later than starts_at_gte; the window is at most 366 days. Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime. */
  startsAtLt: string;
};
export type LabsAnalyticsProjectUsageRetrieveApiResponse =
  /** status 200  */ ProjectUsageSerializersProjectUsageListResponse;
export type LabsAnalyticsProjectUsageRetrieveApiArg = {
  /** Window start (included): counts sessions, bookings and usage records whose end is at or after this instant (ends_at >= value); only their time inside the window counts, and one that only touches this bound has none and is left out. Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime (YYYY-MM-DDTHH:MM:SS[.fraction](Z|+HH:MM)). */
  endsAtGte: string;
  /** * `asc` - asc
   * `desc` - desc */
  order?: "asc" | "desc";
  /** Window end (excluded): counts sessions, bookings and usage records whose start is before this instant (starts_at < value). Must be later than ends_at_gte. Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime (YYYY-MM-DDTHH:MM:SS[.fraction](Z|+HH:MM)). */
  startsAtLt: string;
  top?: number;
};
export type LabsAnalyticsStorageQuotaRetrieveApiResponse =
  /** status 200  */ StorageQuotaListSerializersStorageQuotaListListResponse;
export type LabsAnalyticsStorageQuotaRetrieveApiArg = {
  logDate: string;
  top?: number;
};
export type LabsAnalyticsStorageQuotaCreateApiResponse =
  /** status 200  */ StorageQuotaCreatedSerializersStorageQuotaListDetailResponse;
export type LabsAnalyticsStorageQuotaCreateApiArg = {
  storageQuotaCreate: StorageQuotaCreate;
};
export type LabsAnalyticsUserBookingEfficiencyRetrieveApiResponse =
  /** status 200  */ UserBookingEfficiencySerializersUserBookingEfficiencyListResponse;
export type LabsAnalyticsUserBookingEfficiencyRetrieveApiArg = {
  /** Window start (included): counts sessions, bookings and usage records whose end is at or after this instant (ends_at >= value); only their time inside the window counts, and one that only touches this bound has none and is left out. Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime (YYYY-MM-DDTHH:MM:SS[.fraction](Z|+HH:MM)). */
  endsAtGte: string;
  /** * `asc` - asc
   * `desc` - desc */
  order?: "asc" | "desc";
  /** Window end (excluded): counts sessions, bookings and usage records whose start is before this instant (starts_at < value). Must be later than ends_at_gte. Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime (YYYY-MM-DDTHH:MM:SS[.fraction](Z|+HH:MM)). */
  startsAtLt: string;
  top?: number;
};
export type LabsAnalyticsUserCountRetrieveApiResponse =
  /** status 200  */ UserCountAnalyticsResponse;
export type LabsAnalyticsUserCountRetrieveApiArg = {
  /** Buckets whose local day is on or after this day (date >= value, included; YYYY-MM-DD). Requires `unit`. For `unit=day` the default is 30 days before `date_lt`. */
  dateGte?: string;
  /** Buckets whose local day is before this day (date < value, excluded; YYYY-MM-DD). Requires `unit`. For `unit=day` the default is tomorrow, so today is included; a range covers at most 366 days. For November 2-8, send date_gte=2026-11-02 and date_lt=2026-11-09. */
  dateLt?: string;
  /** * `day` - day
   * `week` - week
   * `month` - month
   * `quarter` - quarter
   * `year` - year */
  unit?: "day" | "week" | "month" | "quarter" | "year";
};
export type LabsAnalyticsUserLabUsageRetrieveApiResponse =
  /** status 200  */ UserLabUsageSerializersUserLabUsageListResponse;
export type LabsAnalyticsUserLabUsageRetrieveApiArg = {
  /** Window start (included): counts sessions, bookings and usage records whose end is at or after this instant (ends_at >= value); only their time inside the window counts, and one that only touches this bound has none and is left out. Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime (YYYY-MM-DDTHH:MM:SS[.fraction](Z|+HH:MM)). */
  endsAtGte: string;
  /** * `asc` - asc
   * `desc` - desc */
  order?: "asc" | "desc";
  /** Window end (excluded): counts sessions, bookings and usage records whose start is before this instant (starts_at < value). Must be later than ends_at_gte. Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime (YYYY-MM-DDTHH:MM:SS[.fraction](Z|+HH:MM)). */
  startsAtLt: string;
  top?: number;
};
export type LabsAuditCatalogRetrieveApiResponse =
  /** status 200  */ AuditCatalogResponseRead;
export type LabsAuditCatalogRetrieveApiArg = {
  /** Inclusive lower bound: return only rows created, changed, audited, or deleted at or after this time (change time >= value). Send the previous sync's meta server_time. YYYY-MM-DD (midnight in the server time zone) or an offset-aware RFC 3339 datetime. */
  changedAtGte?: string;
  /** Opaque next_cursor from the previous page. Send it alone; it carries the filter and page size. */
  cursor?: string;
  pageSize?: number;
};
export type LabsAuditSessionsRetrieveApiResponse =
  /** status 200  */ AuditSessionListSerializersAuditSessionPaginatedResponseRead;
export type LabsAuditSessionsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
  /** * `container` - Space / setup
   * `filter` - Category / group
   * `custom` - Selected resources
   * `all` - All inventory */
  scopeKind?: "container" | "filter" | "custom" | "all";
  startedById?: number;
  /** * `in_progress` - In progress
   * `completed` - Completed
   * `cancelled` - Cancelled */
  status?: "in_progress" | "completed" | "cancelled";
};
export type LabsAuditSessionsCreateApiResponse =
  /** status 201  */ AuditSessionCreateSerializersAuditSessionDetailResponseRead;
export type LabsAuditSessionsCreateApiArg = {
  /** Optional replay key, 1 to 128 characters (UUID recommended), scoped to the actor. Same key and body returns the stored record with Idempotency-Replayed: true; same key with a different body returns 422 idempotency_key_reuse. */
  "Idempotency-Key"?: string;
  createAuditSessionRequest: CreateAuditSessionRequest;
};
export type LabsAuditSessionsRetrieveBySessionIdApiResponse =
  /** status 200  */ AuditSessionDetailSerializersAuditSessionDetailResponseRead;
export type LabsAuditSessionsRetrieveBySessionIdApiArg = {
  sessionId: number;
};
export type LabsAuditSessionsPartialUpdateBySessionIdApiResponse =
  /** status 200  */ AuditSessionDetailSerializersAuditSessionDetailResponseRead;
export type LabsAuditSessionsPartialUpdateBySessionIdApiArg = {
  sessionId: number;
  patchedUpdateAuditSessionRequest: PatchedUpdateAuditSessionRequest;
};
export type LabsAuditSessionsActionsCancelCreateBySessionIdApiResponse =
  /** status 200  */ AuditSessionCancelActionSerializersAuditSessionDetailResponseRead;
export type LabsAuditSessionsActionsCancelCreateBySessionIdApiArg = {
  sessionId: number;
  auditSessionActionRequest: AuditSessionActionRequest;
};
export type LabsAuditSessionsActionsCompleteCreateBySessionIdApiResponse =
  /** status 200  */ AuditSessionCompleteActionSerializersAuditSessionDetailResponseRead;
export type LabsAuditSessionsActionsCompleteCreateBySessionIdApiArg = {
  sessionId: number;
  auditSessionActionRequest: AuditSessionActionRequest;
};
export type LabsAuditSessionsItemsRetrieveBySessionIdApiResponse =
  /** status 200  */ AuditSessionItemListSerializersAuditSessionItemPaginatedResponseRead;
export type LabsAuditSessionsItemsRetrieveBySessionIdApiArg = {
  /** * `expected` - Expected
   * `unexpected` - Unexpected */
  membership?: "expected" | "unexpected";
  page?: number;
  pageSize?: number;
  parentUid?: string;
  /** Free-text search term. */
  q?: string;
  /** * `equipment` - Equipment
   * `bench` - Bench
   * `station` - Station
   * `room` - Room
   * `license` - License */
  resourceType?: "equipment" | "bench" | "station" | "room" | "license";
  sessionId: number;
  /** * `pending` - Pending
   * `pass` - Pass
   * `fail` - Fail
   * `missing` - Missing
   * `not_assessed` - Not assessed */
  status?: "pending" | "pass" | "fail" | "missing" | "not_assessed";
};
export type LabsAuditSessionsScansCreateBySessionIdApiResponse =
  /** status 201  */ AuditSessionScanCreateSerializersAuditSessionScanResponseDetailResponseRead;
export type LabsAuditSessionsScansCreateBySessionIdApiArg = {
  /** Optional replay key, 1 to 128 characters (UUID recommended), scoped to the actor. Same key and body returns the stored record with Idempotency-Replayed: true; same key with a different body returns 422 idempotency_key_reuse. */
  "Idempotency-Key"?: string;
  sessionId: number;
  recordSessionScanRequest: RecordSessionScanRequest;
};
export type LabsAuditSessionsSummaryRetrieveBySessionIdApiResponse =
  /** status 200  */ AuditSessionSummaryDetailSerializersAuditSessionSummaryDetailResponseRead;
export type LabsAuditSessionsSummaryRetrieveBySessionIdApiArg = {
  sessionId: number;
};
export type LabsAuditSessionsPreviewRetrieveApiResponse =
  /** status 200  */ AuditScopePreviewDetailSerializersAuditScopePreviewDetailResponseRead;
export type LabsAuditSessionsPreviewRetrieveApiArg = {
  benchGroupId?: number;
  departmentId?: number;
  equipmentCategoryId?: number;
  equipmentKindId?: number;
  groupId?: number;
  includeDescendants?: boolean;
  includeInactive?: boolean;
  includeLicenses?: boolean;
  licenseCategoryId?: number;
  ownerId?: number;
  /** Optional comma-separated subset of: equipment, bench, station, room, license. */
  resourceTypes?: string;
  /** Optional comma-separated UUIDs for scope_kind=custom. */
  resourceUids?: string;
  rootBenchId?: number;
  rootBuildingId?: number;
  rootRoomId?: number;
  rootStationId?: number;
  /** * `container` - Space / setup
   * `filter` - Category / group
   * `custom` - Selected resources
   * `all` - All inventory */
  scopeKind: "container" | "filter" | "custom" | "all";
  sourceSessionId?: number;
};
export type LabsAuditsRetrieveApiResponse =
  /** status 200  */ AllResourceAuditListSerializersResourceAuditItemPaginatedResponseRead;
export type LabsAuditsRetrieveApiArg = {
  /** Inclusive lower bound: only audits with audited_at at or after this instant. YYYY-MM-DD (midnight in the server time zone) or an offset-aware RFC 3339 datetime. */
  auditedAtGte?: string;
  /** Exclusive upper bound: only audits with audited_at before this instant. YYYY-MM-DD (midnight in the server time zone) or an offset-aware RFC 3339 datetime. For 2-8 Dec, send audited_at_gte=2026-12-02 and audited_at_lt=2026-12-09. */
  auditedAtLt?: string;
  auditorId?: number;
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
  /** * `equipment` - Equipment
   * `bench` - Bench
   * `station` - Station
   * `room` - Room
   * `license` - License */
  resourceType?: "equipment" | "bench" | "station" | "room" | "license";
  /** * `PASS` - Pass
   * `FAIL` - Fail
   * `MISSING` - Missing
   * `NOT_ASSESSED` - Not assessed */
  result?: "PASS" | "FAIL" | "MISSING" | "NOT_ASSESSED";
  sessionId?: number;
};
export type LabsAuditsRetrieveByAuditIdApiResponse =
  /** status 200  */ ResourceAuditDetailSerializersResourceAuditItemDetailResponseRead;
export type LabsAuditsRetrieveByAuditIdApiArg = {
  auditId: number;
};
export type LabsAuditsPartialUpdateByAuditIdApiResponse =
  /** status 200  */ ResourceAuditDetailSerializersResourceAuditItemDetailResponseRead;
export type LabsAuditsPartialUpdateByAuditIdApiArg = {
  auditId: number;
  patchedUpdateResourceAuditRequest: PatchedUpdateResourceAuditRequest;
};
export type LabsAuditsDestroyByAuditIdApiResponse = unknown;
export type LabsAuditsDestroyByAuditIdApiArg = {
  auditId: number;
};
export type LabsBenchBookingSeriesCreateApiResponse =
  /** status 201  */ BenchBookingSeriesCreateSerializersBenchBookingSeriesDetailResponseRead;
export type LabsBenchBookingSeriesCreateApiArg = {
  /** Optional UUID. A repeat with the same key and body replays the first successful response for 24 hours (Idempotency-Replayed: true); the same key with another body or booking returns 422. */
  "Idempotency-Key"?: string;
  benchBookingSeriesCreate: BenchBookingSeriesCreate;
};
export type LabsBenchBookingSeriesRetrieveBySeriesIdApiResponse =
  /** status 200  */ BenchBookingSeriesDetailSerializersBenchBookingSeriesDetailResponseRead;
export type LabsBenchBookingSeriesRetrieveBySeriesIdApiArg = {
  seriesId: number;
};
export type LabsBenchBookingSeriesActionsCancelCreateBySeriesIdApiResponse =
  /** status 200  */ BenchBookingSeriesCancelActionSerializersBenchBookingSeriesCancelResultDetailResponseRead;
export type LabsBenchBookingSeriesActionsCancelCreateBySeriesIdApiArg = {
  seriesId: number;
  benchBookingSeriesCancel: BenchBookingSeriesCancel;
};
export type LabsBenchBookingSeriesActionsCheckCreateApiResponse =
  /** status 200  */ BenchBookingSeriesCheckActionSerializersBenchBookingSeriesCheckDetailResponseRead;
export type LabsBenchBookingSeriesActionsCheckCreateApiArg = {
  benchBookingSeriesRule: BenchBookingSeriesRule;
};
export type LabsBenchBookingsRetrieveApiResponse =
  /** status 200  */ BenchBookingListSerializersBenchBookingPaginatedResponseRead;
export type LabsBenchBookingsRetrieveApiArg = {
  approvalStatus?: string;
  benchId?: number;
  bookingCode?: string;
  creatorId?: number;
  /** Bookings whose end is at or after this instant (ends_at >= value, included). Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime (YYYY-MM-DDTHH:MM:SS[.fraction](Z|±HH:MM)). */
  endsAtGte?: string;
  /** Comma-separated ordering fields: starts_at, ends_at, created_at, id; prefix with '-' for descending. Defaults to -starts_at,-id. An id tie-breaker is added when omitted. */
  ordering?: string;
  page?: number;
  pageSize?: number;
  projectId?: number;
  q?: string;
  /** Bookings whose start is before this instant (starts_at < value, excluded). Accepts strict YYYY-MM-DD (midnight in Django TIME_ZONE) or an offset-aware RFC3339 datetime (YYYY-MM-DDTHH:MM:SS[.fraction](Z|±HH:MM)). Together with ends_at_gte this lists the bookings overlapping a window: for November 2–8, use ends_at_gte=2026-11-02 and starts_at_lt=2026-11-09. */
  startsAtLt?: string;
  status?: string;
  /** * `my_booking` - my_booking
   * `booking_calendar` - booking_calendar */
  viewSide?: "my_booking" | "booking_calendar";
};
export type LabsBenchBookingsCreateApiResponse =
  /** status 201  */ BenchBookingCreateSerializersBenchBookingDetailResponseRead;
export type LabsBenchBookingsCreateApiArg = {
  /** Optional UUID. A repeat with the same key and body replays the first successful response for 24 hours (Idempotency-Replayed: true); the same key with another body or booking returns 422. */
  "Idempotency-Key"?: string;
  benchBookingCreate: BenchBookingCreate;
};
export type LabsBenchBookingsRetrieveByBookingIdApiResponse =
  /** status 200  */ BenchBookingDetailSerializersBenchBookingDetailResponseRead;
export type LabsBenchBookingsRetrieveByBookingIdApiArg = {
  bookingId: number;
};
export type LabsBenchBookingsPartialUpdateByBookingIdApiResponse =
  /** status 200  */ BenchBookingUpdateSerializersBenchBookingDetailResponseRead;
export type LabsBenchBookingsPartialUpdateByBookingIdApiArg = {
  /** Optional UUID. A repeat with the same key and body replays the first successful response for 24 hours (Idempotency-Replayed: true); the same key with another body or booking returns 422. */
  "Idempotency-Key"?: string;
  bookingId: number;
  patchedBenchBookingUpdate: PatchedBenchBookingUpdate;
};
export type LabsBenchBookingsActionsApproveCreateByBookingIdApiResponse =
  /** status 200  */ BenchBookingApproveActionSerializersBenchBookingDetailResponseRead;
export type LabsBenchBookingsActionsApproveCreateByBookingIdApiArg = {
  /** Required UUID. A matching completed request replays its original response for 24 hours; reuse with a different request returns 422. */
  "Idempotency-Key": string;
  bookingId: number;
};
export type LabsBenchBookingsActionsCancelCreateByBookingIdApiResponse =
  /** status 200  */ BenchBookingCancelActionSerializersBenchBookingDetailResponseRead;
export type LabsBenchBookingsActionsCancelCreateByBookingIdApiArg = {
  /** Optional UUID. A repeat with the same key and body replays the first successful response for 24 hours (Idempotency-Replayed: true); the same key with another body or booking returns 422. */
  "Idempotency-Key"?: string;
  bookingId: number;
  benchBookingCancelAction: BenchBookingCancelAction;
};
export type LabsBenchBookingsActionsCompleteCreateByBookingIdApiResponse =
  /** status 200  */ BenchBookingCompleteActionSerializersBenchBookingDetailResponseRead;
export type LabsBenchBookingsActionsCompleteCreateByBookingIdApiArg = {
  bookingId: number;
};
export type LabsBenchBookingsActionsFollowCreateByBookingIdApiResponse =
  /** status 200  */ BenchBookingFollowActionSerializersBenchSlotWatchDetailResponseRead;
export type LabsBenchBookingsActionsFollowCreateByBookingIdApiArg = {
  bookingId: number;
};
export type LabsBenchBookingsActionsRejectCreateByBookingIdApiResponse =
  /** status 200  */ BenchBookingRejectActionSerializersBenchBookingDetailResponseRead;
export type LabsBenchBookingsActionsRejectCreateByBookingIdApiArg = {
  /** Required UUID. A matching completed request replays its original response for 24 hours; reuse with a different request returns 422. */
  "Idempotency-Key": string;
  bookingId: number;
  benchBookingRejectAction: BenchBookingRejectAction;
};
export type LabsBenchBookingsActionsCheckCreateApiResponse =
  /** status 200  */ BenchBookingCheckActionSerializersBenchBookingCheckDetailResponseRead;
export type LabsBenchBookingsActionsCheckCreateApiArg = {
  benchBookingCheckRequest: BenchBookingCheckRequest;
};
export type LabsBenchBookingsCalendarFeedRetrieveApiResponse =
  /** status 200  */ BenchBookingCalendarFeedSerializersBenchBookingCalendarFeedDetailResponseRead;
export type LabsBenchBookingsCalendarFeedRetrieveApiArg = void;
export type LabsBenchBookingsCalendarFeedActionsDisableCreateApiResponse =
  /** status 200  */ BenchBookingCalendarFeedDisableSerializersBenchBookingCalendarFeedDetailResponseRead;
export type LabsBenchBookingsCalendarFeedActionsDisableCreateApiArg = void;
export type LabsBenchBookingsCalendarFeedActionsResetCreateApiResponse =
  /** status 200  */ BenchBookingCalendarFeedResetSerializersBenchBookingCalendarFeedDetailResponseRead;
export type LabsBenchBookingsCalendarFeedActionsResetCreateApiArg = void;
export type LabsBenchBookingsCodeRetrieveByBookingCodeApiResponse =
  /** status 200  */ BenchBookingDetailByCodeSerializersBenchBookingDetailResponseRead;
export type LabsBenchBookingsCodeRetrieveByBookingCodeApiArg = {
  bookingCode: string;
};
export type LabsBenchBookingsCodePartialUpdateByBookingCodeApiResponse =
  /** status 200  */ BenchBookingUpdateByCodeSerializersBenchBookingDetailResponseRead;
export type LabsBenchBookingsCodePartialUpdateByBookingCodeApiArg = {
  /** Optional UUID. A repeat with the same key and body replays the first successful response for 24 hours (Idempotency-Replayed: true); the same key with another body or booking returns 422. */
  "Idempotency-Key"?: string;
  bookingCode: string;
  patchedBenchBookingUpdate: PatchedBenchBookingUpdate;
};
export type LabsBenchBookingsCodeActionsCancelCreateByBookingCodeApiResponse =
  /** status 200  */ BenchBookingCancelByCodeActionSerializersBenchBookingDetailResponseRead;
export type LabsBenchBookingsCodeActionsCancelCreateByBookingCodeApiArg = {
  /** Optional UUID. A repeat with the same key and body replays the first successful response for 24 hours (Idempotency-Replayed: true); the same key with another body or booking returns 422. */
  "Idempotency-Key"?: string;
  bookingCode: string;
  benchBookingCancelAction: BenchBookingCancelAction;
};
export type LabsBenchBookingsPolicyRetrieveApiResponse =
  /** status 200  */ BenchBookingPolicySerializersBenchBookingPolicyDetailResponseRead;
export type LabsBenchBookingsPolicyRetrieveApiArg = void;
export type LabsBenchBookingsReferenceDataProjectsRetrieveApiResponse =
  /** status 200  */ LabProjectReferenceListSerializersLabProjectCatalogRecordPaginatedResponseRead;
export type LabsBenchBookingsReferenceDataProjectsRetrieveApiArg = {
  isActive?: boolean | null;
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsBenchBookingsReferenceDataProjectsCreateApiResponse =
  /** status 201  */ LabProjectReferenceCreateSerializersLabProjectCatalogRecordDetailResponseRead;
export type LabsBenchBookingsReferenceDataProjectsCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  labProjectCatalogCreate: LabProjectCatalogCreate;
};
export type LabsBenchBookingsReferenceDataProjectsRetrieveByReferenceIdApiResponse =
  /** status 200  */ LabProjectReferenceDetailSerializersLabProjectCatalogRecordDetailResponseRead;
export type LabsBenchBookingsReferenceDataProjectsRetrieveByReferenceIdApiArg =
  {
    referenceId: number;
  };
export type LabsBenchGroupsRetrieveApiResponse =
  /** status 200  */ BenchReferenceListSerializersBenchReferenceDataPaginatedResponseRead;
export type LabsBenchGroupsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsBenchGroupsCreateApiResponse =
  /** status 201  */ BenchGroupCreateSerializersBenchGroupDetailResponseRead;
export type LabsBenchGroupsCreateApiArg = {
  benchReferenceWrite: BenchReferenceWrite;
};
export type LabsBenchGroupsRetrieveByReferenceIdApiResponse =
  /** status 200  */ BenchGroupDetailSerializersBenchGroupDetailResponseRead;
export type LabsBenchGroupsRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsBenchGroupsPartialUpdateByReferenceIdApiResponse =
  /** status 200  */ BenchGroupUpdateSerializersBenchGroupDetailResponseRead;
export type LabsBenchGroupsPartialUpdateByReferenceIdApiArg = {
  referenceId: number;
  patchedBenchReferenceWrite: PatchedBenchReferenceWrite;
};
export type LabsBenchGroupsDestroyByReferenceIdApiResponse = unknown;
export type LabsBenchGroupsDestroyByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsBenchGroupsOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsBenchGroupsOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsBenchSetupTemplatesRetrieveApiResponse =
  /** status 200  */ BenchSetupTemplateListSetupTemplatesBenchSetupTemplatePaginatedResponseRead;
export type LabsBenchSetupTemplatesRetrieveApiArg = {
  benchType?: number;
  isActive?: boolean | null;
  page?: number;
  pageSize?: number;
  /** Part of the name. */
  q?: string;
};
export type LabsBenchSetupTemplatesCreateApiResponse =
  /** status 201  */ BenchSetupTemplateCreateSetupTemplatesBenchSetupTemplateDetailResponseRead;
export type LabsBenchSetupTemplatesCreateApiArg = {
  benchSetupTemplateWrite: BenchSetupTemplateWrite;
};
export type LabsBenchSetupTemplatesRetrieveByTemplateIdApiResponse =
  /** status 200  */ BenchSetupTemplateDetailSetupTemplatesBenchSetupTemplateDetailResponseRead;
export type LabsBenchSetupTemplatesRetrieveByTemplateIdApiArg = {
  templateId: number;
};
export type LabsBenchSetupTemplatesUpdateByTemplateIdApiResponse =
  /** status 200  */ BenchSetupTemplateReplaceSetupTemplatesBenchSetupTemplateDetailResponseRead;
export type LabsBenchSetupTemplatesUpdateByTemplateIdApiArg = {
  templateId: number;
  benchSetupTemplateWrite: BenchSetupTemplateWrite;
};
export type LabsBenchSetupTemplatesDestroyByTemplateIdApiResponse = unknown;
export type LabsBenchSetupTemplatesDestroyByTemplateIdApiArg = {
  templateId: number;
};
export type LabsBenchSetupTemplatesCheckRetrieveByTemplateIdApiResponse =
  /** status 200  */ BenchSetupTemplateCheckSetupTemplatesBenchSetupCheckDetailResponseRead;
export type LabsBenchSetupTemplatesCheckRetrieveByTemplateIdApiArg = {
  /** Count the units already on this bench and rank the others by nearness to it. */
  benchId?: number;
  templateId: number;
};
export type LabsBenchSlotWatchesRetrieveApiResponse =
  /** status 200  */ BenchSlotWatchListSerializersBenchSlotWatchPaginatedResponseRead;
export type LabsBenchSlotWatchesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** * `active` - Active
   * `cancelled` - Cancelled
   * `expired` - Expired
   * `fulfilled` - Notified */
  status?: "active" | "cancelled" | "expired" | "fulfilled";
  /** Only alerts changed at or after this time (updated_at >= value, included), e.g. recently notified follows (status=fulfilled). */
  updatedAtGte?: string;
};
export type LabsBenchSlotWatchesCreateApiResponse =
  /** status 201  */ BenchSlotWatchCreateSerializersBenchSlotWatchDetailResponseRead;
export type LabsBenchSlotWatchesCreateApiArg = {
  benchSlotWatchCreate: BenchSlotWatchCreate;
};
export type LabsBenchSlotWatchesRetrieveByWatchIdApiResponse =
  /** status 200  */ BenchSlotWatchDetailSerializersBenchSlotWatchDetailResponseRead;
export type LabsBenchSlotWatchesRetrieveByWatchIdApiArg = {
  watchId: number;
};
export type LabsBenchSlotWatchesActionsCancelCreateByWatchIdApiResponse =
  /** status 200  */ BenchSlotWatchCancelActionSerializersBenchSlotWatchDetailResponseRead;
export type LabsBenchSlotWatchesActionsCancelCreateByWatchIdApiArg = {
  watchId: number;
};
export type LabsBenchTypesRetrieveApiResponse =
  /** status 200  */ BenchReferenceListSerializersBenchReferenceDataPaginatedResponseRead;
export type LabsBenchTypesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsBenchTypesCreateApiResponse =
  /** status 201  */ BenchTypeCreateSerializersBenchTypeDetailResponseRead;
export type LabsBenchTypesCreateApiArg = {
  benchReferenceWrite: BenchReferenceWrite;
};
export type LabsBenchTypesRetrieveByReferenceIdApiResponse =
  /** status 200  */ BenchTypeDetailSerializersBenchTypeDetailResponseRead;
export type LabsBenchTypesRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsBenchTypesPartialUpdateByReferenceIdApiResponse =
  /** status 200  */ BenchTypeUpdateSerializersBenchTypeDetailResponseRead;
export type LabsBenchTypesPartialUpdateByReferenceIdApiArg = {
  referenceId: number;
  patchedBenchReferenceWrite: PatchedBenchReferenceWrite;
};
export type LabsBenchTypesDestroyByReferenceIdApiResponse = unknown;
export type LabsBenchTypesDestroyByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsBenchTypesOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsBenchTypesOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsBenchesRetrieveApiResponse =
  /** status 200  */ BenchListSerializersBenchPaginatedResponseRead;
export type LabsBenchesRetrieveApiArg = {
  /** Comma-separated values; OR within this filter. */
  activityStatus?: string;
  /** Comma-separated values; OR within this filter. */
  benchGroupId?: string;
  /** Comma-separated values; OR within this filter. */
  condition?: string;
  /** Created at or after this instant (included). */
  createdAtGte?: string;
  /** Created before this instant (excluded). */
  createdAtLt?: string;
  favorite?: boolean;
  /** Comma-separated values; OR within this filter. */
  groupId?: string;
  /** Comma-separated values; OR within this filter. */
  id?: string;
  /** Comma-separated values; OR within this filter. */
  lifecycleStatus?: string;
  ordering?: string;
  /** Comma-separated values; OR within this filter. */
  ownerId?: string;
  page?: number;
  pageSize?: number;
  q?: string;
  /** Comma-separated values; OR within this filter. */
  setupLocationId?: string;
  /** Comma-separated values; OR within this filter. */
  typeId?: string;
};
export type LabsBenchesCreateApiResponse =
  /** status 201  */ BenchCreateSerializersBenchDetailResponseRead;
export type LabsBenchesCreateApiArg = {
  benchCreate: BenchCreate;
};
export type LabsBenchesRetrieveByBenchIdApiResponse =
  /** status 200  */ BenchDetailSerializersBenchResourceDetailDetailResponseRead;
export type LabsBenchesRetrieveByBenchIdApiArg = {
  benchId: number;
};
export type LabsBenchesUpdateByBenchIdApiResponse =
  /** status 200  */ BenchReplaceSerializersBenchDetailResponseRead;
export type LabsBenchesUpdateByBenchIdApiArg = {
  benchId: number;
  benchUpdate: BenchUpdate;
};
export type LabsBenchesPartialUpdateByBenchIdApiResponse =
  /** status 200  */ BenchUpdateSerializersBenchDetailResponseRead;
export type LabsBenchesPartialUpdateByBenchIdApiArg = {
  benchId: number;
  patchedBenchUpdate: PatchedBenchUpdate;
};
export type LabsBenchesDestroyByBenchIdApiResponse = unknown;
export type LabsBenchesDestroyByBenchIdApiArg = {
  benchId: number;
};
export type LabsBenchesActionsChangeLifecycleCreateByBenchIdApiResponse =
  /** status 200  */ BenchLifecycleChangeSerializersBenchDetailResponseRead;
export type LabsBenchesActionsChangeLifecycleCreateByBenchIdApiArg = {
  benchId: number;
  benchLifecycleWrite: BenchLifecycleWrite;
};
export type LabsBenchesActionsFavoriteCreateByBenchIdApiResponse =
  /** status 200  */ BenchFavoriteSerializersBenchFavoriteDetailResponseRead;
export type LabsBenchesActionsFavoriteCreateByBenchIdApiArg = {
  benchId: number;
};
export type LabsBenchesActionsFavoriteDestroyByBenchIdApiResponse = unknown;
export type LabsBenchesActionsFavoriteDestroyByBenchIdApiArg = {
  benchId: number;
};
export type LabsBenchesActionsForceDeleteCreateByBenchIdApiResponse =
  /** status 200  */ BenchForceDeletedSerializersBenchForceDeleteResultDetailResponseRead;
export type LabsBenchesActionsForceDeleteCreateByBenchIdApiArg = {
  benchId: number;
  benchForceDelete: BenchForceDelete;
};
export type LabsBenchesActionsPlaceCreateByBenchIdApiResponse =
  /** status 200  */ BenchPlaceActionSerializersBenchDetailResponseRead;
export type LabsBenchesActionsPlaceCreateByBenchIdApiArg = {
  benchId: number;
  benchPlacement: BenchPlacement;
};
export type LabsBenchesActionsPlacePartialUpdateByBenchIdApiResponse =
  /** status 200  */ BenchPlacementSerializersBenchDetailResponseRead;
export type LabsBenchesActionsPlacePartialUpdateByBenchIdApiArg = {
  benchId: number;
  patchedBenchPlacement: PatchedBenchPlacement;
};
export type LabsBenchesEquipmentRetrieveByBenchIdApiResponse =
  /** status 200  */ BenchEquipmentListSerializersBenchSetupEquipmentPaginatedResponseRead;
export type LabsBenchesEquipmentRetrieveByBenchIdApiArg = {
  benchId: number;
  page?: number;
  pageSize?: number;
};
export type LabsBenchesEquipmentCandidatesRetrieveByBenchIdApiResponse =
  /** status 200  */ BenchEquipmentCandidateListSerializersBenchEquipmentCandidatePaginatedResponseRead;
export type LabsBenchesEquipmentCandidatesRetrieveByBenchIdApiArg = {
  benchId: number;
  /** Category ids, comma-separated. */
  category?: string;
  /** Kind ids, comma-separated. */
  kind?: string;
  /** Manufacturer ids, comma-separated. */
  manufacturer?: string;
  /** Only units resting at the bench's station (station) or in its room, station included (room).
    
    * `station` - Same station
    * `room` - Same room */
  near?: "station" | "room";
  page?: number;
  pageSize?: number;
  /** Product model ids, comma-separated. */
  productModelId?: string;
  /** Name, SKU, serial number, old label, kind, manufacturer or product model. */
  q?: string;
  /** ready (default): only units with no problem. all: also broken, in maintenance, calibration overdue and reserved units, each with warnings.
    
    * `ready` - Ready
    * `all` - All */
  readiness?: "ready" | "all";
  /** Type ids, comma-separated. */
  type?: string;
};
export type LabsBenchesImageRetrieveByBenchIdApiResponse =
  /** status 200  */ ResourceImageResourceImagesResourceImageDetailResponseRead;
export type LabsBenchesImageRetrieveByBenchIdApiArg = {
  benchId: number;
};
export type LabsBenchesImageUpdateByBenchIdApiResponse =
  /** status 200  */ ResourceImageResourceImagesResourceImageDetailResponseRead;
export type LabsBenchesImageUpdateByBenchIdApiArg = {
  benchId: number;
  resourceImageUpload: ResourceImageUpload;
};
export type LabsBenchesImageDestroyByBenchIdApiResponse = unknown;
export type LabsBenchesImageDestroyByBenchIdApiArg = {
  benchId: number;
};
export type LabsBenchesLayoutRetrieveByBenchIdApiResponse =
  /** status 200  */ BenchLayoutReadLayoutBenchLayoutDetailResponseRead;
export type LabsBenchesLayoutRetrieveByBenchIdApiArg = {
  benchId: number;
};
export type LabsBenchesLayoutUpdateByBenchIdApiResponse =
  /** status 200  */ BenchLayoutSaveLayoutBenchLayoutDetailResponseRead;
export type LabsBenchesLayoutUpdateByBenchIdApiArg = {
  benchId: number;
  benchLayoutWrite: BenchLayoutWrite;
};
export type LabsBenchesAssessmentRetrieveByIdApiResponse =
  /** status 200  */ BenchAssessmentSerializersAssessmentDetailResponseRead;
export type LabsBenchesAssessmentRetrieveByIdApiArg = {
  /** Window start: midnight at the start of this day (included; YYYY-MM-DD, server time zone). */
  dateGte?: string;
  /** Window end: midnight at the start of this day (excluded; YYYY-MM-DD, server time zone). For April 6-10, send date_gte=2026-04-06&date_lt=2026-04-11. */
  dateLt?: string;
  id: number;
};
export type LabsBenchesProfileRetrieveByIdApiResponse =
  /** status 200  */ LabProfileSerializersLabProfileDetailResponse;
export type LabsBenchesProfileRetrieveByIdApiArg = {
  /** Window start: midnight at the start of this day (included; YYYY-MM-DD, server time zone). */
  dateGte?: string;
  /** Window end: midnight at the start of this day (excluded; YYYY-MM-DD, server time zone). For April 6-10, send date_gte=2026-04-06&date_lt=2026-04-11. */
  dateLt?: string;
  id: number;
};
export type LabsBenchesVisualModelRetrieveByIdApiResponse =
  /** status 200  */ VisualModelSelectionSerializersSelectionDetailResponse;
export type LabsBenchesVisualModelRetrieveByIdApiArg = {
  id: number;
};
export type LabsBenchesVisualModelUpdateByIdApiResponse =
  /** status 200  */ VisualModelSelectionSerializersSelectionDetailResponse;
export type LabsBenchesVisualModelUpdateByIdApiArg = {
  id: number;
  selectionWrite: SelectionWrite;
};
export type LabsBenchesWeeklyUsageRetrieveByIdApiResponse =
  /** status 200  */ LabWeeklyUsageSerializersWeeklyUsageSlotListResponse;
export type LabsBenchesWeeklyUsageRetrieveByIdApiArg = {
  id: number;
};
export type LabsBenchesMappingRetrieveByResourceIdApiResponse =
  /** status 200  */ ResourceMappingResponseRead;
export type LabsBenchesMappingRetrieveByResourceIdApiArg = {
  benchesCursor?: string;
  equipmentCursor?: string;
  licenseAssignmentsCursor?: string;
  licensesCursor?: string;
  pageSize?: number;
  resourceId: number;
  roomSlotsCursor?: string;
  roomsCursor?: string;
  stationSlotsCursor?: string;
  stationsCursor?: string;
};
export type LabsBenchesAvailabilityRetrieveApiResponse =
  /** status 200  */ BenchAvailabilitySerializersBenchAvailabilityResultDetailResponseRead;
export type LabsBenchesAvailabilityRetrieveApiArg = {
  benchGroupId?: string;
  /** Only these benches. */
  benchId?: string;
  /** Window end (exclusive). The window is at most 14 days. */
  endsAt: string;
  /** With mode=any_free: the shortest useful free period in minutes (included). */
  freeMinutesMin?: number;
  hasComputing?: boolean;
  limit?: number;
  /** * `fully_free` - Free for the whole window
   * `any_free` - Some free time in the window */
  mode?: "fully_free" | "any_free";
  /** Bench name or SKU. */
  q?: string;
  /** Station ids. */
  setupLocationId?: string;
  /** Window start, RFC 3339 with offset. */
  startsAt: string;
  typeId?: string;
};
export type LabsBenchesBookingChoicesRetrieveApiResponse =
  /** status 200  */ BookingBenchChoicesRead;
export type LabsBenchesBookingChoicesRetrieveApiArg = {
  /** When true, only benches with a computer (monitored equipment) placed on them. Benches named in include_ids are still returned. */
  hasComputing?: boolean | null;
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsBenchesFiltersRetrieveApiResponse =
  /** status 200  */ BenchFiltersFilteringFilterMetadataDetailResponse;
export type LabsBenchesFiltersRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsBenchesOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsBenchesOptionsRetrieveApiArg = {
  benchGroupId?: number;
  favorite?: boolean;
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** * `planned` - Planned
   * `in_service` - In service
   * `retired` - Retired */
  lifecycleStatus?: "planned" | "in_service" | "retired";
  /** Search text (1 to 100 characters). */
  q?: string;
  setupLocationId?: number;
  typeId?: number;
};
export type LabsBenchesReferenceDataRetrieveApiResponse =
  /** status 200  */ BenchReferenceDataSerializersBenchReferenceDataDetailResponseRead;
export type LabsBenchesReferenceDataRetrieveApiArg = void;
export type LabsBenchesReferenceDataGroupsRetrieveApiResponse =
  /** status 200  */ BenchGroupReferenceListSerializersBenchGroupCatalogRecordPaginatedResponseRead;
export type LabsBenchesReferenceDataGroupsRetrieveApiArg = {
  isActive?: boolean | null;
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsBenchesReferenceDataGroupsCreateApiResponse =
  /** status 201  */ BenchGroupReferenceCreateSerializersBenchGroupCatalogRecordDetailResponseRead;
export type LabsBenchesReferenceDataGroupsCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  benchGroupCatalogCreate: BenchGroupCatalogCreate;
};
export type LabsBenchesReferenceDataGroupsRetrieveByReferenceIdApiResponse =
  /** status 200  */ BenchGroupReferenceDetailSerializersBenchGroupCatalogRecordDetailResponseRead;
export type LabsBenchesReferenceDataGroupsRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsBenchesReferenceDataTypesRetrieveApiResponse =
  /** status 200  */ BenchTypeReferenceListSerializersBenchTypeCatalogRecordPaginatedResponseRead;
export type LabsBenchesReferenceDataTypesRetrieveApiArg = {
  isActive?: boolean | null;
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsBenchesReferenceDataTypesCreateApiResponse =
  /** status 201  */ BenchTypeReferenceCreateSerializersBenchTypeCatalogRecordDetailResponseRead;
export type LabsBenchesReferenceDataTypesCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  benchTypeCatalogCreate: BenchTypeCatalogCreate;
};
export type LabsBenchesReferenceDataTypesRetrieveByReferenceIdApiResponse =
  /** status 200  */ BenchTypeReferenceDetailSerializersBenchTypeCatalogRecordDetailResponseRead;
export type LabsBenchesReferenceDataTypesRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsBenchesStatusSummaryRetrieveApiResponse =
  /** status 200  */ BenchStatusSummaryDataSerializersBenchStatusSummaryDetailResponse;
export type LabsBenchesStatusSummaryRetrieveApiArg = void;
export type LabsBuildingsRetrieveApiResponse =
  /** status 200  */ BuildingCatalogListGeoSerializersBuildingPaginatedResponseRead;
export type LabsBuildingsRetrieveApiArg = {
  cityId?: number;
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  page?: number;
  pageSize?: number;
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsBuildingsRetrieveByBuildingIdApiResponse =
  /** status 200  */ BuildingCatalogDetailGeoSerializersBuildingDetailResponseRead;
export type LabsBuildingsRetrieveByBuildingIdApiArg = {
  buildingId: number;
};
export type LabsBuildingsOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsBuildingsOptionsRetrieveApiArg = {
  cityId?: number;
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsCitiesRetrieveApiResponse =
  /** status 200  */ CityCatalogListGeoSerializersCityPaginatedResponseRead;
export type LabsCitiesRetrieveApiArg = {
  countryId?: number;
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  page?: number;
  pageSize?: number;
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsCitiesRetrieveByCityIdApiResponse =
  /** status 200  */ CityCatalogDetailGeoSerializersCityDetailResponseRead;
export type LabsCitiesRetrieveByCityIdApiArg = {
  cityId: number;
};
export type LabsCitiesOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsCitiesOptionsRetrieveApiArg = {
  countryId?: number;
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsCountriesRetrieveApiResponse =
  /** status 200  */ CountryCatalogListGeoSerializersCountryPaginatedResponseRead;
export type LabsCountriesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsCountriesRetrieveByCountryIdApiResponse =
  /** status 200  */ CountryCatalogDetailGeoSerializersCountryDetailResponseRead;
export type LabsCountriesRetrieveByCountryIdApiArg = {
  countryId: number;
};
export type LabsCountriesOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsCountriesOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsCurrenciesRetrieveApiResponse =
  /** status 200  */ CurrencyOptionsSerializersCurrencyOptionListResponseRead;
export type LabsCurrenciesRetrieveApiArg = {
  /** * `true` - true
   * `false` - false */
  includeInactive?: "true" | "false";
};
export type LabsDashboardRetrieveApiResponse =
  /** status 200  */ DashboardBenchListSerializersDashboardBenchPaginatedResponseRead;
export type LabsDashboardRetrieveApiArg = {
  /** Filter by computing activity status (free, active, inactive, offline, maintaining). maintaining follows a current in_maintenance Downtime of the computer or its bench.
    
    * `offline` - Offline
    * `free` - Free
    * `active` - Active
    * `inactive` - Inactive
    * `maintaining` - Maintaining */
  activityStatus?: "offline" | "free" | "active" | "inactive" | "maintaining";
  /** Filter benches by bench group identifier. */
  benchGroup?: number;
  /** * `operational` - Operational
   * `in_maintenance` - In maintenance
   * `out_of_service` - Out of service */
  condition?: "operational" | "in_maintenance" | "out_of_service";
  /** Filter by whether the bench has active computing equipment assigned. */
  hasComputing?: boolean | null;
  /** Filter by whether the bench has an ongoing active booking. */
  isBooked?: boolean | null;
  /** Filter by whether the authenticated user has bookmarked this bench. */
  isFavorite?: boolean | null;
  /** Filter by whether the bench has a physical location or station mapping. */
  isMapped?: boolean | null;
  /** Filter by bench lifecycle status.
    
    * `planned` - Planned
    * `in_service` - In service
    * `retired` - Retired */
  lifecycleStatus?: "planned" | "in_service" | "retired";
  /** Filter by physical station or room identifier. */
  location?: number;
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsDashboardBenchesRetrieveByBenchIdApiResponse =
  /** status 200  */ DashboardBenchDetailDataSerializersDashboardBenchDetailDetailResponseRead;
export type LabsDashboardBenchesRetrieveByBenchIdApiArg = {
  benchId: number;
};
export type LabsDashboardRoomsRetrieveApiResponse =
  /** status 200  */ DashboardRoomListSerializersNamedReferencePaginatedResponseRead;
export type LabsDashboardRoomsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsDashboardRoomsLayoutRetrieveByResourceIdApiResponse =
  /** status 200  */ FloorplanResponseRead;
export type LabsDashboardRoomsLayoutRetrieveByResourceIdApiArg = {
  benchesCursor?: string;
  equipmentCursor?: string;
  pageSize?: number;
  resourceId: number;
  roomSlotsCursor?: string;
  roomsCursor?: string;
  stationSlotsCursor?: string;
  stationsCursor?: string;
};
export type LabsDashboardSummaryRetrieveApiResponse =
  /** status 200  */ DashboardOperationalSummaryDataSerializersDashboardOperationalSummaryDetailResponse;
export type LabsDashboardSummaryRetrieveApiArg = void;
export type LabsDcimContainmentZonesPartialUpdateByZoneIdApiResponse =
  /** status 200  */ DcimContainmentZoneUpdateSerializersDcimContainmentZoneDetailResponseRead;
export type LabsDcimContainmentZonesPartialUpdateByZoneIdApiArg = {
  zoneId: number;
  patchedDcimContainmentZoneUpdate: PatchedDcimContainmentZoneUpdate;
};
export type LabsDcimContainmentZonesDestroyByZoneIdApiResponse = unknown;
export type LabsDcimContainmentZonesDestroyByZoneIdApiArg = {
  zoneId: number;
};
export type LabsDcimLinksPartialUpdateByLinkIdApiResponse =
  /** status 200  */ DcimLinkUpdateSerializersDcimLinkDetailResponseRead;
export type LabsDcimLinksPartialUpdateByLinkIdApiArg = {
  linkId: number;
  patchedDcimLinkUpdate: PatchedDcimLinkUpdate;
};
export type LabsDcimLinksDestroyByLinkIdApiResponse = unknown;
export type LabsDcimLinksDestroyByLinkIdApiArg = {
  linkId: number;
};
export type LabsDcimNodesPartialUpdateByNodeIdApiResponse =
  /** status 200  */ DcimNodeUpdateSerializersDcimNodeDetailResponseRead;
export type LabsDcimNodesPartialUpdateByNodeIdApiArg = {
  nodeId: number;
  patchedDcimNodeUpdate: PatchedDcimNodeUpdate;
};
export type LabsDcimNodesDestroyByNodeIdApiResponse = unknown;
export type LabsDcimNodesDestroyByNodeIdApiArg = {
  nodeId: number;
};
export type LabsDepartmentsRetrieveApiResponse =
  /** status 200  */ DepartmentCatalogListSerializersDepartmentPaginatedResponseRead;
export type LabsDepartmentsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsDepartmentsRetrieveByDepartmentIdApiResponse =
  /** status 200  */ DepartmentCatalogDetailSerializersDepartmentDetailResponseRead;
export type LabsDepartmentsRetrieveByDepartmentIdApiArg = {
  departmentId: number;
};
export type LabsDepartmentsOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsDepartmentsOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsDeviceConnectionsRetrieveApiResponse =
  /** status 200  */ DeviceConnectionListConnectionsDeviceConnectionPaginatedResponseRead;
export type LabsDeviceConnectionsRetrieveApiArg = {
  benchId?: number;
  computingId?: number;
  isAttentionRequired?: boolean | null;
  page?: number;
  pageSize?: number;
  q?: string;
  /** * `connected` - Connected
   * `disconnected` - Disconnected */
  state?: "connected" | "disconnected";
};
export type LabsDeviceConnectionsRetrieveByConnectionIdApiResponse =
  /** status 200  */ DeviceConnectionDetailConnectionsDeviceConnectionDetailDetailResponseRead;
export type LabsDeviceConnectionsRetrieveByConnectionIdApiArg = {
  connectionId: number;
};
export type LabsDeviceConnectionsActionsLinkCreateByConnectionIdApiResponse =
  /** status 200  */ DeviceConnectionLinkActionConnectionsDeviceConnectionDetailResponseRead;
export type LabsDeviceConnectionsActionsLinkCreateByConnectionIdApiArg = {
  connectionId: number;
  linkDeviceConnectionRequest: LinkDeviceConnectionRequest;
};
export type LabsDeviceConnectionsSummaryRetrieveApiResponse =
  /** status 200  */ DeviceConnectionSummaryConnectionsDeviceConnectionSummaryDetailResponse;
export type LabsDeviceConnectionsSummaryRetrieveApiArg = {
  benchId?: number;
};
export type LabsDowntimesRetrieveApiResponse =
  /** status 200  */ DowntimeListSerializersDowntimePaginatedResponseRead;
export type LabsDowntimesRetrieveApiArg = {
  /** * `closed` - Closed to all bookings
   * `lab_operators` - Lab operators only */
  bookingAccess?: "closed" | "lab_operators";
  page?: number;
  pageSize?: number;
  resourceId?: number;
  /** * `room` - room
   * `station` - station
   * `bench` - bench
   * `equipment` - equipment */
  resourceType?: "room" | "station" | "bench" | "equipment";
  /** * `scheduled` - scheduled
   * `current` - current
   * `ended` - ended
   * `cancelled` - cancelled */
  state?: "scheduled" | "current" | "ended" | "cancelled";
};
export type LabsDowntimesCreateApiResponse =
  /** status 201  */ DowntimeCreateSerializersDowntimeDetailResponseRead;
export type LabsDowntimesCreateApiArg = {
  downtimeCreate: DowntimeCreate;
};
export type LabsDowntimesRetrieveByDowntimeIdApiResponse =
  /** status 200  */ DowntimeDetailSerializersDowntimeDetailResponseRead;
export type LabsDowntimesRetrieveByDowntimeIdApiArg = {
  downtimeId: number;
};
export type LabsDowntimesActionsCancelCreateByDowntimeIdApiResponse =
  /** status 200  */ DowntimeCancelSerializersDowntimeDetailResponseRead;
export type LabsDowntimesActionsCancelCreateByDowntimeIdApiArg = {
  downtimeId: number;
};
export type LabsDowntimesActionsChangeBookingAccessCreateByDowntimeIdApiResponse =
  /** status 200  */ DowntimeChangeBookingAccessSerializersDowntimeDetailResponseRead;
export type LabsDowntimesActionsChangeBookingAccessCreateByDowntimeIdApiArg = {
  downtimeId: number;
  downtimeChangeBookingAccess: DowntimeChangeBookingAccess;
};
export type LabsDowntimesActionsEndCreateByDowntimeIdApiResponse =
  /** status 200  */ DowntimeEndSerializersDowntimeDetailResponseRead;
export type LabsDowntimesActionsEndCreateByDowntimeIdApiArg = {
  downtimeId: number;
};
export type LabsEquipmentRetrieveApiResponse =
  /** status 200  */ EquipmentCollectionApiViewCollectionEquipmentItemPaginatedResponseRead;
export type LabsEquipmentRetrieveApiArg = {
  assigned?: boolean;
  /** Comma-separated values; OR within this filter. */
  calibrationStatus?: string;
  /** Comma-separated values; OR within this filter. */
  categoryId?: string;
  /** Comma-separated values; OR within this filter. */
  condition?: string;
  /** Created at or after this instant (included). */
  createdAtGte?: string;
  /** Created before this instant (excluded). */
  createdAtLt?: string;
  customerId?: number;
  /** Comma-separated values; OR within this filter. */
  departmentId?: string;
  /** Comma-separated values; OR within this filter. */
  groupId?: string;
  /** Comma-separated values; OR within this filter. */
  id?: string;
  /** Comma-separated values; OR within this filter. */
  kindId?: string;
  /** Comma-separated values; OR within this filter. */
  lifecycleState?: string;
  loanOverdue?: boolean;
  /** Comma-separated values; OR within this filter. */
  manufacturerId?: string;
  materialId?: number;
  onLoan?: boolean;
  ordering?: string;
  /** Comma-separated values; OR within this filter. */
  ownerId?: string;
  page?: number;
  pageSize?: number;
  /** Comma-separated values; OR within this filter. */
  productModelId?: string;
  protocolId?: number;
  q?: string;
  resolutionId?: number;
  sizeId?: number;
  /** Comma-separated values; OR within this filter. */
  status?: string;
  technicalUserId?: number;
  /** Comma-separated values; OR within this filter. */
  typeId?: string;
};
export type LabsEquipmentCreateApiResponse =
  /** status 201  */ EquipmentCollectionApiViewCollectionEquipmentDetailDetailResponseRead;
export type LabsEquipmentCreateApiArg = {
  equipmentCreate: EquipmentCreate;
};
export type LabsEquipmentCategoriesRetrieveApiResponse =
  /** status 200  */ EquipmentCategoriesCatalogListSerializersEquipmentCategoryPaginatedResponseRead;
export type LabsEquipmentCategoriesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsEquipmentCategoriesRetrieveByCategoryIdApiResponse =
  /** status 200  */ EquipmentCategoriesCatalogDetailSerializersEquipmentCategoryDetailResponseRead;
export type LabsEquipmentCategoriesRetrieveByCategoryIdApiArg = {
  categoryId: number;
};
export type LabsEquipmentCategoriesVisualModelRetrieveByIdApiResponse =
  /** status 200  */ VisualModelSelectionSerializersSelectionDetailResponse;
export type LabsEquipmentCategoriesVisualModelRetrieveByIdApiArg = {
  id: number;
};
export type LabsEquipmentCategoriesVisualModelUpdateByIdApiResponse =
  /** status 200  */ VisualModelSelectionSerializersSelectionDetailResponse;
export type LabsEquipmentCategoriesVisualModelUpdateByIdApiArg = {
  id: number;
  selectionWrite: SelectionWrite;
};
export type LabsEquipmentCategoriesOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsEquipmentCategoriesOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsEquipmentKindsRetrieveApiResponse =
  /** status 200  */ EquipmentKindCatalogListSerializersEquipmentKindPaginatedResponseRead;
export type LabsEquipmentKindsRetrieveApiArg = {
  categoryId?: number;
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  page?: number;
  pageSize?: number;
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsEquipmentKindsRetrieveByKindIdApiResponse =
  /** status 200  */ EquipmentKindCatalogDetailSerializersEquipmentKindDetailResponseRead;
export type LabsEquipmentKindsRetrieveByKindIdApiArg = {
  kindId: number;
};
export type LabsEquipmentKindsOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsEquipmentKindsOptionsRetrieveApiArg = {
  categoryId?: number;
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsEquipmentLoanBatchesRetrieveByBatchIdApiResponse =
  /** status 200  */ EquipmentLoanBatchDetailSerializersEquipmentLoanBatchDetailResponseRead;
export type LabsEquipmentLoanBatchesRetrieveByBatchIdApiArg = {
  batchId: number;
};
export type LabsEquipmentLoansRetrieveApiResponse =
  /** status 200  */ EquipmentLoanListSerializersEquipmentLoanPaginatedResponseRead;
export type LabsEquipmentLoansRetrieveApiArg = {
  batchId?: number;
  borrowerId?: number;
  borrowerName?: string;
  equipmentId?: number;
  open?: boolean | null;
  overdue?: boolean | null;
  page?: number;
  pageSize?: number;
};
export type LabsEquipmentLoansCreateApiResponse =
  /** status 201  */ EquipmentLoanBatchCreatedSerializersEquipmentLoanBatchDetailResponseRead;
export type LabsEquipmentLoansCreateApiArg = {
  /** Required UUID (request standard WRT-8). A repeat with the same key and body returns the slip with the original status and Idempotency-Replayed: true; the same key with another body returns 422 idempotency_key_reuse. */
  "Idempotency-Key": string;
  equipmentLendBatch: EquipmentLendBatch;
};
export type LabsEquipmentLoansActionsExtendCreateApiResponse =
  /** status 200  */ EquipmentLoansExtendedSerializersEquipmentLoanListResponseRead;
export type LabsEquipmentLoansActionsExtendCreateApiArg = {
  equipmentExtendLoans: EquipmentExtendLoans;
};
export type LabsEquipmentLoansActionsReturnCreateApiResponse =
  /** status 200  */ EquipmentLoansReturnedSerializersEquipmentLoanListResponseRead;
export type LabsEquipmentLoansActionsReturnCreateApiArg = {
  equipmentReturnBatch: EquipmentReturnBatch;
};
export type LabsEquipmentManufacturersRetrieveApiResponse =
  /** status 200  */ EquipmentManufacturerCatalogListSerializersEquipmentManufacturerPaginatedResponseRead;
export type LabsEquipmentManufacturersRetrieveApiArg = {
  categoryId?: number;
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  page?: number;
  pageSize?: number;
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsEquipmentManufacturersRetrieveByManufacturerIdApiResponse =
  /** status 200  */ EquipmentManufacturerCatalogDetailSerializersEquipmentManufacturerDetailResponseRead;
export type LabsEquipmentManufacturersRetrieveByManufacturerIdApiArg = {
  manufacturerId: number;
};
export type LabsEquipmentManufacturersOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsEquipmentManufacturersOptionsRetrieveApiArg = {
  categoryId?: number;
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsEquipmentProductModelsRetrieveApiResponse =
  /** status 200  */ EquipmentProductModelCatalogListSerializersEquipmentProductModelPaginatedResponseRead;
export type LabsEquipmentProductModelsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  manufacturerId?: number;
  page?: number;
  pageSize?: number;
  /** Search text (1 to 100 characters). */
  q?: string;
  typeId?: number;
};
export type LabsEquipmentProductModelsRetrieveByModelIdApiResponse =
  /** status 200  */ EquipmentProductModelCatalogDetailSerializersEquipmentProductModelDetailResponseRead;
export type LabsEquipmentProductModelsRetrieveByModelIdApiArg = {
  modelId: number;
};
export type LabsEquipmentProductModelsVisualModelRetrieveByIdApiResponse =
  /** status 200  */ VisualModelSelectionSerializersSelectionDetailResponse;
export type LabsEquipmentProductModelsVisualModelRetrieveByIdApiArg = {
  id: number;
};
export type LabsEquipmentProductModelsVisualModelUpdateByIdApiResponse =
  /** status 200  */ VisualModelSelectionSerializersSelectionDetailResponse;
export type LabsEquipmentProductModelsVisualModelUpdateByIdApiArg = {
  id: number;
  selectionWrite: SelectionWrite;
};
export type LabsEquipmentProductModelsOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsEquipmentProductModelsOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  manufacturerId?: number;
  /** Search text (1 to 100 characters). */
  q?: string;
  typeId?: number;
};
export type LabsEquipmentReservationsRetrieveApiResponse =
  /** status 200  */ EquipmentReservationListSerializersEquipmentLoanBatchPaginatedResponseRead;
export type LabsEquipmentReservationsRetrieveApiArg = {
  batchId?: number;
  borrowerName?: string;
  /** Only lines ending at or after this instant (included). RFC 3339 datetime with offset. */
  endsAtGte?: string;
  equipmentId?: number;
  page?: number;
  pageSize?: number;
  /** Only lines starting before this instant (excluded). RFC 3339 datetime with offset. */
  startsAtLt?: string;
  /** Defaults to reserved (the calendar of what is still to come).
    
    * `reserved` - reserved
    * `in_progress` - in_progress
    * `completed` - completed
    * `cancelled` - cancelled
    * `expired` - expired */
  status?: "reserved" | "in_progress" | "completed" | "cancelled" | "expired";
};
export type LabsEquipmentReservationsCreateApiResponse =
  /** status 201  */ EquipmentReservationCreatedSerializersEquipmentLoanBatchDetailResponseRead;
export type LabsEquipmentReservationsCreateApiArg = {
  /** Required UUID (request standard WRT-8). A repeat with the same key and body returns the slip with the original status and Idempotency-Replayed: true; the same key with another body returns 422 idempotency_key_reuse. */
  "Idempotency-Key": string;
  equipmentReserve: EquipmentReserve;
};
export type LabsEquipmentReservationsRetrieveByBatchIdApiResponse =
  /** status 200  */ EquipmentReservationDetailSerializersEquipmentLoanBatchDetailResponseRead;
export type LabsEquipmentReservationsRetrieveByBatchIdApiArg = {
  batchId: number;
};
export type LabsEquipmentReservationsPartialUpdateByBatchIdApiResponse =
  /** status 200  */ EquipmentReservationUpdatedSerializersEquipmentLoanBatchDetailResponseRead;
export type LabsEquipmentReservationsPartialUpdateByBatchIdApiArg = {
  batchId: number;
  patchedEquipmentReservationUpdate: PatchedEquipmentReservationUpdate;
};
export type LabsEquipmentReservationsActionsCancelCreateByBatchIdApiResponse =
  /** status 200  */ EquipmentReservationCancelledSerializersEquipmentLoanBatchDetailResponseRead;
export type LabsEquipmentReservationsActionsCancelCreateByBatchIdApiArg = {
  batchId: number;
  equipmentReservationCancel: EquipmentReservationCancel;
};
export type LabsEquipmentReservationsActionsHandOverCreateByBatchIdApiResponse =
  /** status 200  */ EquipmentReservationHandedOverSerializersEquipmentLoanBatchDetailResponseRead;
export type LabsEquipmentReservationsActionsHandOverCreateByBatchIdApiArg = {
  batchId: number;
  equipmentReservationHandOver: EquipmentReservationHandOver;
};
export type LabsEquipmentTypesRetrieveApiResponse =
  /** status 200  */ EquipmentTypeCatalogListSerializersEquipmentTypePaginatedResponseRead;
export type LabsEquipmentTypesRetrieveApiArg = {
  categoryId?: number;
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  kindId?: number;
  page?: number;
  pageSize?: number;
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsEquipmentTypesRetrieveByTypeIdApiResponse =
  /** status 200  */ EquipmentTypeCatalogDetailSerializersEquipmentTypeDetailResponseRead;
export type LabsEquipmentTypesRetrieveByTypeIdApiArg = {
  typeId: number;
};
export type LabsEquipmentTypesOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsEquipmentTypesOptionsRetrieveApiArg = {
  categoryId?: number;
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  kindId?: number;
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsEquipmentActionsChangeConditionCreateByEquipmentIdApiResponse =
  /** status 200  */ EquipmentDetailAfterConditionChangeCollectionEquipmentDetailDetailResponseRead;
export type LabsEquipmentActionsChangeConditionCreateByEquipmentIdApiArg = {
  equipmentId: number;
  equipmentChangeCondition: EquipmentChangeCondition;
};
export type LabsEquipmentActionsChangeLifecycleCreateByEquipmentIdApiResponse =
  /** status 200  */ EquipmentDetailAfterLifecycleChangeCollectionEquipmentDetailDetailResponseRead;
export type LabsEquipmentActionsChangeLifecycleCreateByEquipmentIdApiArg = {
  equipmentId: number;
  equipmentChangeLifecycle: EquipmentChangeLifecycle;
};
export type LabsEquipmentActionsExtendLoanCreateByEquipmentIdApiResponse =
  /** status 200  */ EquipmentLoanExtendedSerializersEquipmentLoanDetailResponseRead;
export type LabsEquipmentActionsExtendLoanCreateByEquipmentIdApiArg = {
  equipmentId: number;
  equipmentExtendLoan: EquipmentExtendLoan;
};
export type LabsEquipmentActionsForceDeleteCreateByEquipmentIdApiResponse =
  /** status 200  */ EquipmentForceDeletedSerializersEquipmentForceDeleteResultDetailResponseRead;
export type LabsEquipmentActionsForceDeleteCreateByEquipmentIdApiArg = {
  equipmentId: number;
  equipmentForceDelete: EquipmentForceDelete;
};
export type LabsEquipmentActionsHandOverCreateByEquipmentIdApiResponse =
  /** status 200  */ EquipmentLoanOpenedSerializersEquipmentLoanDetailResponseRead;
export type LabsEquipmentActionsHandOverCreateByEquipmentIdApiArg = {
  equipmentId: number;
  equipmentHandOver: EquipmentHandOver;
};
export type LabsEquipmentActionsReturnCreateByEquipmentIdApiResponse =
  /** status 200  */ EquipmentLoanClosedSerializersEquipmentLoanDetailResponseRead;
export type LabsEquipmentActionsReturnCreateByEquipmentIdApiArg = {
  equipmentId: number;
  equipmentReturn: EquipmentReturn;
};
export type LabsEquipmentActivityRetrieveByEquipmentIdApiResponse =
  /** status 200  */ ComputingActivityDetailApiComputingActivityDetailResponseRead;
export type LabsEquipmentActivityRetrieveByEquipmentIdApiArg = {
  equipmentId: number;
};
export type LabsEquipmentHardwareIdsRetrieveByEquipmentIdApiResponse =
  /** status 200  */ EquipmentHardwareIdListHardwareIdsEquipmentHardwareIdPaginatedResponseRead;
export type LabsEquipmentHardwareIdsRetrieveByEquipmentIdApiArg = {
  equipmentId: number;
  page?: number;
  pageSize?: number;
};
export type LabsEquipmentHardwareIdsCreateByEquipmentIdApiResponse =
  /** status 201  */ EquipmentHardwareIdCreatedHardwareIdsEquipmentHardwareIdDetailResponseRead;
export type LabsEquipmentHardwareIdsCreateByEquipmentIdApiArg = {
  equipmentId: number;
  registerHardwareIdRequest: RegisterHardwareIdRequest;
};
export type LabsEquipmentHardwareIdsDestroyByEquipmentIdHardwareIdIdApiResponse =
  unknown;
export type LabsEquipmentHardwareIdsDestroyByEquipmentIdHardwareIdIdApiArg = {
  equipmentId: number;
  hardwareIdId: number;
};
export type LabsEquipmentImageRetrieveByEquipmentIdApiResponse =
  /** status 200  */ ResourceImageResourceImagesResourceImageDetailResponseRead;
export type LabsEquipmentImageRetrieveByEquipmentIdApiArg = {
  equipmentId: number;
};
export type LabsEquipmentImageUpdateByEquipmentIdApiResponse =
  /** status 200  */ ResourceImageResourceImagesResourceImageDetailResponseRead;
export type LabsEquipmentImageUpdateByEquipmentIdApiArg = {
  equipmentId: number;
  resourceImageUpload: ResourceImageUpload;
};
export type LabsEquipmentImageDestroyByEquipmentIdApiResponse = unknown;
export type LabsEquipmentImageDestroyByEquipmentIdApiArg = {
  equipmentId: number;
};
export type LabsEquipmentLoanRetrieveByEquipmentIdApiResponse =
  /** status 200  */ EquipmentLoanDetailSerializersEquipmentLoanDetailResponseRead;
export type LabsEquipmentLoanRetrieveByEquipmentIdApiArg = {
  equipmentId: number;
};
export type LabsEquipmentPlacementRetrieveByEquipmentIdApiResponse =
  /** status 200  */ EquipmentPlacementDetailSerializersEquipmentPlacementDetailResponseRead;
export type LabsEquipmentPlacementRetrieveByEquipmentIdApiArg = {
  equipmentId: number;
};
export type LabsEquipmentPlacementUpdateByEquipmentIdApiResponse =
  /** status 200  */ EquipmentPlacementUpdatedSerializersEquipmentPlacementDetailResponseRead;
export type LabsEquipmentPlacementUpdateByEquipmentIdApiArg = {
  equipmentId: number;
  equipmentPlacementWrite: EquipmentPlacementWrite;
};
export type LabsEquipmentPlacementDestroyByEquipmentIdApiResponse = unknown;
export type LabsEquipmentPlacementDestroyByEquipmentIdApiArg = {
  equipmentId: number;
};
export type LabsEquipmentStatusChangesRetrieveByEquipmentIdApiResponse =
  /** status 200  */ EquipmentStatusChangeListSerializersEquipmentStatusChangePaginatedResponseRead;
export type LabsEquipmentStatusChangesRetrieveByEquipmentIdApiArg = {
  equipmentId: number;
  page?: number;
  pageSize?: number;
};
export type LabsEquipmentRetrieveByIdApiResponse =
  /** status 200  */ EquipmentDetailApiViewResponseCollectionEquipmentDetailDetailResponseRead;
export type LabsEquipmentRetrieveByIdApiArg = {
  id: number;
};
export type LabsEquipmentPartialUpdateByIdApiResponse =
  /** status 200  */ EquipmentDetailApiViewResponseCollectionEquipmentDetailDetailResponseRead;
export type LabsEquipmentPartialUpdateByIdApiArg = {
  id: number;
  patchedEquipmentUpdate: PatchedEquipmentUpdate;
};
export type LabsEquipmentDestroyByIdApiResponse = unknown;
export type LabsEquipmentDestroyByIdApiArg = {
  id: number;
};
export type LabsEquipmentVisualModelRetrieveByIdApiResponse =
  /** status 200  */ VisualModelSelectionSerializersSelectionDetailResponse;
export type LabsEquipmentVisualModelRetrieveByIdApiArg = {
  id: number;
};
export type LabsEquipmentVisualModelUpdateByIdApiResponse =
  /** status 200  */ VisualModelSelectionSerializersSelectionDetailResponse;
export type LabsEquipmentVisualModelUpdateByIdApiArg = {
  id: number;
  selectionWrite: SelectionWrite;
};
export type LabsEquipmentMappingRetrieveByResourceIdApiResponse =
  /** status 200  */ ResourceMappingResponseRead;
export type LabsEquipmentMappingRetrieveByResourceIdApiArg = {
  benchesCursor?: string;
  equipmentCursor?: string;
  licenseAssignmentsCursor?: string;
  licensesCursor?: string;
  pageSize?: number;
  resourceId: number;
  roomSlotsCursor?: string;
  roomsCursor?: string;
  stationSlotsCursor?: string;
  stationsCursor?: string;
};
export type LabsEquipmentActionsMatchCreateApiResponse =
  /** status 200  */ EquipmentMatchActionMatchingEquipmentMatchResultDetailResponseRead;
export type LabsEquipmentActionsMatchCreateApiArg = {
  equipmentMatchRequest: EquipmentMatchRequest;
};
export type LabsEquipmentComputingActivitySummaryRetrieveApiResponse =
  /** status 200  */ ComputingActivitySummaryDataSerializersComputingActivitySummaryDetailResponse;
export type LabsEquipmentComputingActivitySummaryRetrieveApiArg = void;
export type LabsEquipmentFacetsRetrieveApiResponse =
  /** status 200  */ EquipmentFacetsFacetsEquipmentFacetPaginatedResponseRead;
export type LabsEquipmentFacetsRetrieveApiArg = {
  assigned?: boolean;
  /** Comma-separated values; OR within this filter. */
  calibrationStatus?: string;
  /** Comma-separated values; OR within this filter. */
  categoryId?: string;
  /** Comma-separated values; OR within this filter. */
  condition?: string;
  /** Created at or after this instant (included). */
  createdAtGte?: string;
  /** Created before this instant (excluded). */
  createdAtLt?: string;
  customerId?: number;
  /** Comma-separated values; OR within this filter. */
  departmentId?: string;
  /** * `category_id` - category_id
   * `kind_id` - kind_id
   * `type_id` - type_id
   * `manufacturer_id` - manufacturer_id
   * `product_model_id` - product_model_id
   * `department_id` - department_id
   * `group_id` - group_id */
  dimension:
    | "category_id"
    | "kind_id"
    | "type_id"
    | "manufacturer_id"
    | "product_model_id"
    | "department_id"
    | "group_id";
  /** Comma-separated values; OR within this filter. */
  groupId?: string;
  /** Comma-separated values; OR within this filter. */
  id?: string;
  /** Comma-separated values; OR within this filter. */
  kindId?: string;
  /** Comma-separated values; OR within this filter. */
  lifecycleState?: string;
  loanOverdue?: boolean;
  /** Comma-separated values; OR within this filter. */
  manufacturerId?: string;
  materialId?: number;
  onLoan?: boolean;
  /** Comma-separated values; OR within this filter. */
  ownerId?: string;
  page?: number;
  pageSize?: number;
  /** Comma-separated values; OR within this filter. */
  productModelId?: string;
  protocolId?: number;
  q?: string;
  resolutionId?: number;
  sizeId?: number;
  /** Comma-separated values; OR within this filter. */
  status?: string;
  technicalUserId?: number;
  /** Comma-separated values; OR within this filter. */
  typeId?: string;
};
export type LabsEquipmentFiltersRetrieveApiResponse =
  /** status 200  */ EquipmentFiltersFilteringFilterMetadataDetailResponse;
export type LabsEquipmentFiltersRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsEquipmentOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsEquipmentOptionsRetrieveApiArg = {
  assignable?: boolean | null;
  assigned?: boolean | null;
  /** Parent filter. Large Equipment selectors require q or at least one declared parent filter. */
  categoryId?: number;
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Parent filter. Large Equipment selectors require q or at least one declared parent filter. */
  kindId?: number;
  /** * `planned` - Planned
   * `in_service` - In service
   * `transferred_out` - Transferred out
   * `retired` - Retired
   * `lost` - Lost */
  lifecycleState?:
    "planned" | "in_service" | "transferred_out" | "retired" | "lost";
  /** Parent filter. Large Equipment selectors require q or at least one declared parent filter. */
  manufacturerId?: number;
  /** Search text (1 to 100 characters). */
  q?: string;
  /** Filters the computed display_status.
    
    * `available` - Available
    * `in_use` - In use
    * `borrowed` - Borrowed
    * `maintenance` - Maintenance
    * `broken` - Broken
    * `calibration_overdue` - Calibration overdue
    * `on_order` - On order
    * `transferred` - Transferred
    * `retired` - Retired
    * `lost` - Lost */
  status?:
    | "available"
    | "in_use"
    | "borrowed"
    | "maintenance"
    | "broken"
    | "calibration_overdue"
    | "on_order"
    | "transferred"
    | "retired"
    | "lost";
  /** Parent filter. Large Equipment selectors require q or at least one declared parent filter. */
  typeId?: number;
};
export type LabsEquipmentReferenceDataRetrieveApiResponse =
  /** status 200  */ EquipmentReferenceDataCollectionEquipmentReferenceDataDetailResponseRead;
export type LabsEquipmentReferenceDataRetrieveApiArg = {
  /** Narrow kinds, types and makers. */
  categoryId?: number;
};
export type LabsEquipmentReferenceDataCategoriesRetrieveApiResponse =
  /** status 200  */ EquipmentCategoryReferenceListSerializersEquipmentCategoryCatalogRecordPaginatedResponseRead;
export type LabsEquipmentReferenceDataCategoriesRetrieveApiArg = {
  isActive?: boolean | null;
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsEquipmentReferenceDataCategoriesRetrieveByReferenceIdApiResponse =
  /** status 200  */ EquipmentCategoryReferenceDetailSerializersEquipmentCategoryCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataCategoriesRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsEquipmentReferenceDataDepartmentsRetrieveApiResponse =
  /** status 200  */ DepartmentReferenceListSerializersDepartmentCatalogRecordPaginatedResponseRead;
export type LabsEquipmentReferenceDataDepartmentsRetrieveApiArg = {
  isActive?: boolean | null;
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsEquipmentReferenceDataDepartmentsCreateApiResponse =
  /** status 201  */ DepartmentReferenceCreateSerializersDepartmentCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataDepartmentsCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  departmentCatalogCreate: DepartmentCatalogCreate;
};
export type LabsEquipmentReferenceDataDepartmentsRetrieveByReferenceIdApiResponse =
  /** status 200  */ DepartmentReferenceDetailSerializersDepartmentCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataDepartmentsRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsEquipmentReferenceDataDisplayResolutionsRetrieveApiResponse =
  /** status 200  */ DisplayResolutionReferenceListSerializersDisplayResolutionCatalogRecordPaginatedResponseRead;
export type LabsEquipmentReferenceDataDisplayResolutionsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsEquipmentReferenceDataDisplayResolutionsCreateApiResponse =
  /** status 201  */ DisplayResolutionReferenceCreateSerializersDisplayResolutionCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataDisplayResolutionsCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  displayResolutionCatalogCreate: DisplayResolutionCatalogCreate;
};
export type LabsEquipmentReferenceDataDisplayResolutionsRetrieveByReferenceIdApiResponse =
  /** status 200  */ DisplayResolutionReferenceDetailSerializersDisplayResolutionCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataDisplayResolutionsRetrieveByReferenceIdApiArg =
  {
    referenceId: number;
  };
export type LabsEquipmentReferenceDataDisplaySizesRetrieveApiResponse =
  /** status 200  */ DisplaySizeReferenceListSerializersDisplaySizeCatalogRecordPaginatedResponseRead;
export type LabsEquipmentReferenceDataDisplaySizesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsEquipmentReferenceDataDisplaySizesCreateApiResponse =
  /** status 201  */ DisplaySizeReferenceCreateSerializersDisplaySizeCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataDisplaySizesCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  displaySizeCatalogCreate: DisplaySizeCatalogCreate;
};
export type LabsEquipmentReferenceDataDisplaySizesRetrieveByReferenceIdApiResponse =
  /** status 200  */ DisplaySizeReferenceDetailSerializersDisplaySizeCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataDisplaySizesRetrieveByReferenceIdApiArg =
  {
    referenceId: number;
  };
export type LabsEquipmentReferenceDataGroupsRetrieveApiResponse =
  /** status 200  */ GroupReferenceListSerializersGroupCatalogRecordPaginatedResponseRead;
export type LabsEquipmentReferenceDataGroupsRetrieveApiArg = {
  departmentId?: number;
  isActive?: boolean | null;
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsEquipmentReferenceDataGroupsCreateApiResponse =
  /** status 201  */ GroupReferenceCreateSerializersGroupCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataGroupsCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  groupCatalogCreate: GroupCatalogCreate;
};
export type LabsEquipmentReferenceDataGroupsRetrieveByReferenceIdApiResponse =
  /** status 200  */ GroupReferenceDetailSerializersGroupCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataGroupsRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsEquipmentReferenceDataInterfacesRetrieveApiResponse =
  /** status 200  */ EquipmentInterfaceReferenceListSerializersEquipmentInterfaceCatalogRecordPaginatedResponseRead;
export type LabsEquipmentReferenceDataInterfacesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsEquipmentReferenceDataInterfacesCreateApiResponse =
  /** status 201  */ EquipmentInterfaceReferenceCreateSerializersEquipmentInterfaceCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataInterfacesCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  equipmentInterfaceCatalogCreate: EquipmentInterfaceCatalogCreate;
};
export type LabsEquipmentReferenceDataInterfacesRetrieveByReferenceIdApiResponse =
  /** status 200  */ EquipmentInterfaceReferenceDetailSerializersEquipmentInterfaceCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataInterfacesRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsEquipmentReferenceDataKindsRetrieveApiResponse =
  /** status 200  */ EquipmentKindReferenceListSerializersEquipmentKindCatalogRecordPaginatedResponseRead;
export type LabsEquipmentReferenceDataKindsRetrieveApiArg = {
  categoryId?: number;
  isActive?: boolean | null;
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsEquipmentReferenceDataKindsCreateApiResponse =
  /** status 201  */ EquipmentKindReferenceCreateSerializersEquipmentKindCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataKindsCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  equipmentKindCatalogCreate: EquipmentKindCatalogCreate;
};
export type LabsEquipmentReferenceDataKindsRetrieveByReferenceIdApiResponse =
  /** status 200  */ EquipmentKindReferenceDetailSerializersEquipmentKindCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataKindsRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsEquipmentReferenceDataManufacturersRetrieveApiResponse =
  /** status 200  */ EquipmentManufacturerReferenceListSerializersEquipmentManufacturerCatalogRecordPaginatedResponseRead;
export type LabsEquipmentReferenceDataManufacturersRetrieveApiArg = {
  isActive?: boolean | null;
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsEquipmentReferenceDataManufacturersCreateApiResponse =
  /** status 201  */ EquipmentManufacturerReferenceCreateSerializersEquipmentManufacturerCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataManufacturersCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  equipmentManufacturerCatalogCreate: EquipmentManufacturerCatalogCreate;
};
export type LabsEquipmentReferenceDataManufacturersRetrieveByReferenceIdApiResponse =
  /** status 200  */ EquipmentManufacturerReferenceDetailSerializersEquipmentManufacturerCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataManufacturersRetrieveByReferenceIdApiArg =
  {
    referenceId: number;
  };
export type LabsEquipmentReferenceDataMaterialsRetrieveApiResponse =
  /** status 200  */ MaterialReferenceListSerializersMaterialCatalogRecordPaginatedResponseRead;
export type LabsEquipmentReferenceDataMaterialsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsEquipmentReferenceDataMaterialsCreateApiResponse =
  /** status 201  */ MaterialReferenceCreateSerializersMaterialCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataMaterialsCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  materialCatalogCreate: MaterialCatalogCreate;
};
export type LabsEquipmentReferenceDataMaterialsRetrieveByReferenceIdApiResponse =
  /** status 200  */ MaterialReferenceDetailSerializersMaterialCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataMaterialsRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsEquipmentReferenceDataNetworkingProtocolsRetrieveApiResponse =
  /** status 200  */ NetworkingProtocolReferenceListSerializersNetworkingProtocolCatalogRecordPaginatedResponseRead;
export type LabsEquipmentReferenceDataNetworkingProtocolsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsEquipmentReferenceDataNetworkingProtocolsCreateApiResponse =
  /** status 201  */ NetworkingProtocolReferenceCreateSerializersNetworkingProtocolCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataNetworkingProtocolsCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  networkingProtocolCatalogCreate: NetworkingProtocolCatalogCreate;
};
export type LabsEquipmentReferenceDataNetworkingProtocolsRetrieveByReferenceIdApiResponse =
  /** status 200  */ NetworkingProtocolReferenceDetailSerializersNetworkingProtocolCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataNetworkingProtocolsRetrieveByReferenceIdApiArg =
  {
    referenceId: number;
  };
export type LabsEquipmentReferenceDataProductModelSpecificationsRetrieveApiResponse =
  /** status 200  */ ProductModelSpecificationReferenceListSerializersProductModelSpecificationCatalogRecordPaginatedResponseRead;
export type LabsEquipmentReferenceDataProductModelSpecificationsRetrieveApiArg =
  {
    definitionId?: number;
    page?: number;
    pageSize?: number;
    productModelId?: number;
    /** Free-text search term. */
    q?: string;
  };
export type LabsEquipmentReferenceDataProductModelSpecificationsCreateApiResponse =
  /** status 201  */ ProductModelSpecificationReferenceCreateSerializersProductModelSpecificationCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataProductModelSpecificationsCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  productModelSpecificationCatalogCreate: ProductModelSpecificationCatalogCreate;
};
export type LabsEquipmentReferenceDataProductModelSpecificationsRetrieveByReferenceIdApiResponse =
  /** status 200  */ ProductModelSpecificationReferenceDetailSerializersProductModelSpecificationCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataProductModelSpecificationsRetrieveByReferenceIdApiArg =
  {
    referenceId: number;
  };
export type LabsEquipmentReferenceDataProductModelsRetrieveApiResponse =
  /** status 200  */ EquipmentProductModelReferenceListSerializersEquipmentProductModelCatalogRecordPaginatedResponseRead;
export type LabsEquipmentReferenceDataProductModelsRetrieveApiArg = {
  equipmentTypeId?: number;
  isActive?: boolean | null;
  manufacturerId?: number;
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsEquipmentReferenceDataProductModelsCreateApiResponse =
  /** status 201  */ EquipmentProductModelReferenceCreateSerializersEquipmentProductModelCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataProductModelsCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  equipmentProductModelCatalogCreate: EquipmentProductModelCatalogCreate;
};
export type LabsEquipmentReferenceDataProductModelsRetrieveByReferenceIdApiResponse =
  /** status 200  */ EquipmentProductModelReferenceDetailSerializersEquipmentProductModelCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataProductModelsRetrieveByReferenceIdApiArg =
  {
    referenceId: number;
  };
export type LabsEquipmentReferenceDataSampleCharacteristicsRetrieveApiResponse =
  /** status 200  */ SampleCharacteristicReferenceListSerializersSampleCharacteristicCatalogRecordPaginatedResponseRead;
export type LabsEquipmentReferenceDataSampleCharacteristicsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsEquipmentReferenceDataSampleCharacteristicsCreateApiResponse =
  /** status 201  */ SampleCharacteristicReferenceCreateSerializersSampleCharacteristicCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataSampleCharacteristicsCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  sampleCharacteristicCatalogCreate: SampleCharacteristicCatalogCreate;
};
export type LabsEquipmentReferenceDataSampleCharacteristicsRetrieveByReferenceIdApiResponse =
  /** status 200  */ SampleCharacteristicReferenceDetailSerializersSampleCharacteristicCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataSampleCharacteristicsRetrieveByReferenceIdApiArg =
  {
    referenceId: number;
  };
export type LabsEquipmentReferenceDataSampleCustomersRetrieveApiResponse =
  /** status 200  */ SampleCustomerReferenceListSerializersSampleCustomerCatalogRecordPaginatedResponseRead;
export type LabsEquipmentReferenceDataSampleCustomersRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsEquipmentReferenceDataSampleCustomersCreateApiResponse =
  /** status 201  */ SampleCustomerReferenceCreateSerializersSampleCustomerCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataSampleCustomersCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  sampleCustomerCatalogCreate: SampleCustomerCatalogCreate;
};
export type LabsEquipmentReferenceDataSampleCustomersRetrieveByReferenceIdApiResponse =
  /** status 200  */ SampleCustomerReferenceDetailSerializersSampleCustomerCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataSampleCustomersRetrieveByReferenceIdApiArg =
  {
    referenceId: number;
  };
export type LabsEquipmentReferenceDataSpecificationDefinitionsRetrieveApiResponse =
  /** status 200  */ SpecificationDefinitionReferenceListSerializersSpecificationDefinitionCatalogRecordPaginatedResponseRead;
export type LabsEquipmentReferenceDataSpecificationDefinitionsRetrieveApiArg = {
  categoryId?: number;
  isActive?: boolean | null;
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsEquipmentReferenceDataSpecificationDefinitionsCreateApiResponse =
  /** status 201  */ SpecificationDefinitionReferenceCreateSerializersSpecificationDefinitionCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataSpecificationDefinitionsCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  specificationDefinitionCatalogCreate: SpecificationDefinitionCatalogCreate;
};
export type LabsEquipmentReferenceDataSpecificationDefinitionsRetrieveByReferenceIdApiResponse =
  /** status 200  */ SpecificationDefinitionReferenceDetailSerializersSpecificationDefinitionCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataSpecificationDefinitionsRetrieveByReferenceIdApiArg =
  {
    referenceId: number;
  };
export type LabsEquipmentReferenceDataTechnicalUsersRetrieveApiResponse =
  /** status 200  */ TechnicalUserReferenceListSerializersTechnicalUserCatalogRecordPaginatedResponseRead;
export type LabsEquipmentReferenceDataTechnicalUsersRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsEquipmentReferenceDataTechnicalUsersCreateApiResponse =
  /** status 201  */ TechnicalUserReferenceCreateSerializersTechnicalUserCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataTechnicalUsersCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  technicalUserCatalogCreate: TechnicalUserCatalogCreate;
};
export type LabsEquipmentReferenceDataTechnicalUsersRetrieveByReferenceIdApiResponse =
  /** status 200  */ TechnicalUserReferenceDetailSerializersTechnicalUserCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataTechnicalUsersRetrieveByReferenceIdApiArg =
  {
    referenceId: number;
  };
export type LabsEquipmentReferenceDataTypesRetrieveApiResponse =
  /** status 200  */ EquipmentTypeReferenceListSerializersEquipmentTypeCatalogRecordPaginatedResponseRead;
export type LabsEquipmentReferenceDataTypesRetrieveApiArg = {
  isActive?: boolean | null;
  kindId?: number;
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsEquipmentReferenceDataTypesCreateApiResponse =
  /** status 201  */ EquipmentTypeReferenceCreateSerializersEquipmentTypeCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataTypesCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  equipmentTypeCatalogCreate: EquipmentTypeCatalogCreate;
};
export type LabsEquipmentReferenceDataTypesRetrieveByReferenceIdApiResponse =
  /** status 200  */ EquipmentTypeReferenceDetailSerializersEquipmentTypeCatalogRecordDetailResponseRead;
export type LabsEquipmentReferenceDataTypesRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsEquipmentStatusSummaryRetrieveApiResponse =
  /** status 200  */ EquipmentStatusSummaryDataSerializersEquipmentStatusSummaryDetailResponse;
export type LabsEquipmentStatusSummaryRetrieveApiArg = {
  /** Count one category only. */
  categoryId?: number;
};
export type LabsExpectedDevicesRetrieveApiResponse =
  /** status 200  */ ExpectedDeviceListConnectionsExpectedDevicePaginatedResponseRead;
export type LabsExpectedDevicesRetrieveApiArg = {
  benchId?: number;
  computingId?: number;
  page?: number;
  pageSize?: number;
  /** * `present` - Present
   * `missing` - Missing
   * `unconfirmed` - Unconfirmed */
  presence?: "present" | "missing" | "unconfirmed";
};
export type LabsExpectedDevicesCreateApiResponse =
  /** status 201  */ ExpectedDeviceCreateConnectionsExpectedDeviceDetailResponseRead;
export type LabsExpectedDevicesCreateApiArg = {
  createExpectedDeviceRequest: CreateExpectedDeviceRequest;
};
export type LabsExpectedDevicesPartialUpdateByExpectedDeviceIdApiResponse =
  /** status 200  */ ExpectedDeviceUpdateConnectionsExpectedDeviceDetailResponseRead;
export type LabsExpectedDevicesPartialUpdateByExpectedDeviceIdApiArg = {
  expectedDeviceId: number;
  patchedUpdateExpectedDeviceRequest: PatchedUpdateExpectedDeviceRequest;
};
export type LabsExpectedDevicesDestroyByExpectedDeviceIdApiResponse = unknown;
export type LabsExpectedDevicesDestroyByExpectedDeviceIdApiArg = {
  expectedDeviceId: number;
};
export type LabsExpensesRetrieveApiResponse =
  /** status 200  */ ExpenseListSerializersExpensePaginatedResponseRead;
export type LabsExpensesRetrieveApiArg = {
  /** * `one_time` - One-time
   * `monthly` - Monthly
   * `quarterly` - Quarterly
   * `annual` - Annual */
  billingPeriod?: "one_time" | "monthly" | "quarterly" | "annual";
  /** * `rent` - Rent
   * `utilities` - Utilities
   * `maintenance` - Maintenance
   * `calibration` - Calibration
   * `repair` - Repair
   * `service_contract` - Service contract
   * `license_fee` - License fee
   * `insurance` - Insurance
   * `other` - Other */
  expenseType?:
    | "rent"
    | "utilities"
    | "maintenance"
    | "calibration"
    | "repair"
    | "service_contract"
    | "license_fee"
    | "insurance"
    | "other";
  page?: number;
  pageSize?: number;
  resourceId?: number;
  /** * `room` - Room
   * `station` - Station
   * `bench` - Bench
   * `equipment` - Equipment
   * `license` - License */
  resourceKind?: "room" | "station" | "bench" | "equipment" | "license";
};
export type LabsExpensesCreateApiResponse =
  /** status 201  */ ExpenseSerializersExpenseDetailResponseRead;
export type LabsExpensesCreateApiArg = {
  expenseCreate: ExpenseCreate;
};
export type LabsExpensesPaymentsRetrieveByExpenseIdApiResponse =
  /** status 200  */ ExpensePaymentListSerializersExpensePaymentPaginatedResponseRead;
export type LabsExpensesPaymentsRetrieveByExpenseIdApiArg = {
  expenseId: number;
  page?: number;
  pageSize?: number;
};
export type LabsExpensesPaymentsCreateByExpenseIdApiResponse =
  /** status 201  */ ExpensePaymentSerializersExpensePaymentDetailResponseRead;
export type LabsExpensesPaymentsCreateByExpenseIdApiArg = {
  expenseId: number;
  expensePaymentWrite: ExpensePaymentWrite;
};
export type LabsExpensesReportRetrieveApiResponse =
  /** status 200  */ FinancialReportSerializersFinancialReportResponseDetailResponseRead;
export type LabsExpensesReportRetrieveApiArg = {
  billingPeriod?: string;
  /** ISO 4217 code; defaults to the default currency. */
  currency?: string;
  expenseType?: string;
  resourceId?: number;
  /** * `room` - Room
   * `station` - Station
   * `bench` - Bench
   * `equipment` - Equipment
   * `license` - License */
  resourceKind?: "room" | "station" | "bench" | "equipment" | "license";
  roomId?: number;
  /** Inclusive lower bound, YYYY-MM-DD: only expenses whose start_date is on or after this day. */
  startDateGte?: string;
  /** Exclusive upper bound, YYYY-MM-DD: only expenses whose start_date is before this day. For all of 2026, send start_date_gte=2026-01-01 and start_date_lt=2027-01-01. */
  startDateLt?: string;
  status?: string;
};
export type LabsGoodsReceiptsRetrieveApiResponse =
  /** status 200  */ GoodsReceiptRegisterSerializersGoodsReceiptRegisterPaginatedResponseRead;
export type LabsGoodsReceiptsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  q?: string;
  /** `true`: only receipts the caller may receive on.
    
    * `true` - true
    * `false` - false */
  receivable?: "true" | "false";
  /** Inclusive lower bound on the delivery time: YYYY-MM-DD (midnight in the server time zone) or an offset-aware RFC 3339 datetime. */
  receivedAtGte?: string;
  /** Exclusive upper bound on the delivery time: YYYY-MM-DD (midnight in the server time zone) or an offset-aware RFC 3339 datetime. To include 2–8 Dec, send received_at_gte=2026-12-02 and received_at_lt=2026-12-09. */
  receivedAtLt?: string;
  /** * `active` - active
   * `voided` - voided
   * `awaiting_signature` - awaiting_signature */
  state?: "active" | "voided" | "awaiting_signature";
};
export type LabsGoodsReceiptsActionsRecordDeliveryCreateApiResponse =
  /** status 201  */ GoodsDeliveryReceiptsSerializersGoodsReceiptRegisterListResponseRead;
export type LabsGoodsReceiptsActionsRecordDeliveryCreateApiArg = {
  deliveryUpload: DeliveryUpload;
};
export type LabsGroupsRetrieveApiResponse =
  /** status 200  */ GroupCatalogListSerializersGroupCatalogPaginatedResponseRead;
export type LabsGroupsRetrieveApiArg = {
  departmentId?: number;
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  page?: number;
  pageSize?: number;
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsGroupsRetrieveByGroupIdApiResponse =
  /** status 200  */ GroupCatalogDetailSerializersGroupCatalogDetailResponseRead;
export type LabsGroupsRetrieveByGroupIdApiArg = {
  groupId: number;
};
export type LabsGroupsOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsGroupsOptionsRetrieveApiArg = {
  departmentId?: number;
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsKeyBookingsRetrieveApiResponse =
  /** status 200  */ KeyBookingListSerializersKeyBookingPaginatedResponseRead;
export type LabsKeyBookingsRetrieveApiArg = {
  includePast?: boolean;
  page?: number;
  pageSize?: number;
  /** * `mine` - Mine
   * `all` - Everyone (operators) */
  scope?: "mine" | "all";
};
export type LabsKeyBookingsCreateApiResponse =
  /** status 201  */ KeyBookingCreateSerializersKeyBookingDetailResponseRead;
export type LabsKeyBookingsCreateApiArg = {
  /** Optional UUID. A repeat with the same key and body replays the first successful response for 24 hours (Idempotency-Replayed: true); the same key with another body returns 422 idempotency_key_reuse. */
  "Idempotency-Key"?: string;
  keyBookingCreate: KeyBookingCreate;
};
export type LabsKeyBookingsRetrieveByBookingIdApiResponse =
  /** status 200  */ KeyBookingDetailSerializersKeyBookingDetailResponseRead;
export type LabsKeyBookingsRetrieveByBookingIdApiArg = {
  bookingId: number;
};
export type LabsKeyBookingsActionsCancelCreateByBookingIdApiResponse =
  /** status 200  */ KeyBookingCancelActionSerializersKeyBookingDetailResponseRead;
export type LabsKeyBookingsActionsCancelCreateByBookingIdApiArg = {
  /** Optional UUID. A repeat with the same key and body replays the first successful response for 24 hours (Idempotency-Replayed: true); the same key with another body returns 422 idempotency_key_reuse. */
  "Idempotency-Key"?: string;
  bookingId: number;
};
export type LabsKeyBookingsPolicyRetrieveApiResponse =
  /** status 200  */ KeyBookingPolicySerializersKeyBookingPolicyDetailResponse;
export type LabsKeyBookingsPolicyRetrieveApiArg = void;
export type LabsKeyDeviceObservationsRetrieveApiResponse =
  /** status 200  */ KeyDeviceObservationListSerializersKeyDeviceObservationPaginatedResponseRead;
export type LabsKeyDeviceObservationsRetrieveApiArg = {
  deviceId?: number;
  page?: number;
  pageSize?: number;
  /** * `pending` - Pending
   * `applied` - Applied
   * `observed` - Observed only
   * `ignored` - No custody change
   * `needs_review` - Needs review
   * `resolved` - Resolved by an operator */
  status?:
    | "pending"
    | "applied"
    | "observed"
    | "ignored"
    | "needs_review"
    | "resolved";
};
export type LabsKeyDeviceObservationsActionsResolveCreateByObservationIdApiResponse =
  /** status 200  */ KeyDeviceObservationResolveActionSerializersKeyDeviceObservationDetailResponseRead;
export type LabsKeyDeviceObservationsActionsResolveCreateByObservationIdApiArg =
  {
    observationId: number;
    keyDeviceObservationResolve: KeyDeviceObservationResolve;
  };
export type LabsKeyDevicesRetrieveApiResponse =
  /** status 200  */ KeyDeviceListSerializersKeyDevicePaginatedResponseRead;
export type LabsKeyDevicesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsKeyDevicesActionsReportCreateByDeviceIdApiResponse =
  /** status 200  */ KeyDeviceReportActionSerializersKeyDeviceReceiptDetailResponse;
export type LabsKeyDevicesActionsReportCreateByDeviceIdApiArg = {
  deviceId: number;
  keyDeviceEventBatch: KeyDeviceEventBatch;
};
export type LabsKeyEventsRetrieveApiResponse =
  /** status 200  */ KeyEventListSerializersKeyEventPaginatedResponseRead;
export type LabsKeyEventsRetrieveApiArg = {
  lockerId?: number;
  page?: number;
  pageSize?: number;
};
export type LabsKeyLoansRetrieveApiResponse =
  /** status 200  */ KeyLoanListSerializersKeyLoanPaginatedResponseRead;
export type LabsKeyLoansRetrieveApiArg = {
  openOnly?: boolean;
  page?: number;
  pageSize?: number;
};
export type LabsKeyLoansCreateApiResponse =
  /** status 201  */ KeyLoanCreateSerializersKeyLoanDetailResponseRead;
export type LabsKeyLoansCreateApiArg = {
  /** Optional UUID. A repeat with the same key and body replays the first successful response for 24 hours (Idempotency-Replayed: true); the same key with another body returns 422 idempotency_key_reuse. */
  "Idempotency-Key"?: string;
  keyLoanCreate: KeyLoanCreate;
};
export type LabsKeyLoansActionsMarkLostCreateByLoanIdApiResponse =
  /** status 200  */ KeyLoanMarkLostActionSerializersKeyLoanDetailResponseRead;
export type LabsKeyLoansActionsMarkLostCreateByLoanIdApiArg = {
  /** Optional UUID. A repeat with the same key and body replays the first successful response for 24 hours (Idempotency-Replayed: true); the same key with another body returns 422 idempotency_key_reuse. */
  "Idempotency-Key"?: string;
  loanId: number;
};
export type LabsKeyLoansActionsReturnCreateByLoanIdApiResponse =
  /** status 200  */ KeyLoanReturnActionSerializersKeyLoanDetailResponseRead;
export type LabsKeyLoansActionsReturnCreateByLoanIdApiArg = {
  /** Optional UUID. A repeat with the same key and body replays the first successful response for 24 hours (Idempotency-Replayed: true); the same key with another body returns 422 idempotency_key_reuse. */
  "Idempotency-Key"?: string;
  loanId: number;
};
export type LabsKeyLockersRetrieveApiResponse =
  /** status 200  */ KeyLockerListSerializersKeyLockerPaginatedResponseRead;
export type LabsKeyLockersRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsKeyLockersCreateApiResponse =
  /** status 201  */ KeyLockerCreateSerializersKeyLockerDetailResponseRead;
export type LabsKeyLockersCreateApiArg = {
  /** Optional UUID. A repeat with the same key and body replays the first successful response for 24 hours (Idempotency-Replayed: true); the same key with another body returns 422 idempotency_key_reuse. */
  "Idempotency-Key"?: string;
  keyLockerCreate: KeyLockerCreate;
};
export type LabsKeyLockersRetrieveByLockerIdApiResponse =
  /** status 200  */ KeyLockerBoardSerializersKeyLockerBoardDetailResponse;
export type LabsKeyLockersRetrieveByLockerIdApiArg = {
  /** Reservation window in days. */
  days?: number;
  lockerId: number;
};
export type LabsLabDashboardRetrieveApiResponse =
  /** status 200  */ LabDashboardResponse;
export type LabsLabDashboardRetrieveApiArg = void;
export type LabsLabKeysCreateApiResponse =
  /** status 201  */ LabKeyCreateSerializersLabKeyDetailResponse;
export type LabsLabKeysCreateApiArg = {
  /** Optional UUID. A repeat with the same key and body replays the first successful response for 24 hours (Idempotency-Replayed: true); the same key with another body returns 422 idempotency_key_reuse. */
  "Idempotency-Key"?: string;
  labKeyCreate: LabKeyCreate;
};
export type LabsLabKeysRetrieveByKeyIdApiResponse =
  /** status 200  */ LabKeyDetailSerializersLabKeyDetailResponse;
export type LabsLabKeysRetrieveByKeyIdApiArg = {
  keyId: number;
};
export type LabsLabKeysPartialUpdateByKeyIdApiResponse =
  /** status 200  */ LabKeyUpdateSerializersLabKeyDetailResponse;
export type LabsLabKeysPartialUpdateByKeyIdApiArg = {
  keyId: number;
  patchedLabKeyUpdate: PatchedLabKeyUpdate;
};
export type LabsLabProjectsRetrieveApiResponse =
  /** status 200  */ LabProjectListSerializersLabProjectPaginatedResponseRead;
export type LabsLabProjectsRetrieveApiArg = {
  isActive?: boolean | null;
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsLabProjectsRetrieveByProjectIdApiResponse =
  /** status 200  */ LabProjectDetailSerializersLabProjectDetailResponseRead;
export type LabsLabProjectsRetrieveByProjectIdApiArg = {
  projectId: number;
};
export type LabsLabProjectsOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsLabProjectsOptionsRetrieveApiArg = {
  /** Date within project start_date and end_date. */
  activeOn?: string;
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsLabSessionsRetrieveApiResponse =
  /** status 200  */ SessionLogListSerializersSessionLogItemPaginatedResponseRead;
export type LabsLabSessionsRetrieveApiArg = {
  /** * `booked` - Booked
   * `ad_hoc` - Ad hoc (no booking)
   * `unverified_booking` - Booking not verified */
  accessType?: "booked" | "ad_hoc" | "unverified_booking";
  benchId?: number;
  computerId?: number;
  /** Sessions logged in at or after the start of this day (included; YYYY-MM-DD, server time zone). */
  loginAtGte: string;
  /** Sessions logged in before the start of this day (excluded; YYYY-MM-DD, server time zone). For November 10 only, send login_at_gte=2026-11-10&login_at_lt=2026-11-11. */
  loginAtLt: string;
  /** Default -login_time (newest first). The row id always breaks ties.
    
    * `-active_duration_seconds` - -active_duration_seconds
    * `-login_time` - -login_time
    * `-logout_time` - -logout_time
    * `active_duration_seconds` - active_duration_seconds
    * `login_time` - login_time
    * `logout_time` - logout_time */
  ordering?:
    | "-active_duration_seconds"
    | "-login_time"
    | "-logout_time"
    | "active_duration_seconds"
    | "login_time"
    | "logout_time";
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
  userId?: number;
};
export type LabsLeaderboardExportRetrieveApiResponse =
  /** status 200  */ LeaderboardExportSerializersLeaderboardPersonaListResponse;
export type LabsLeaderboardExportRetrieveApiArg = {
  /** Window start: midnight at the start of this day (included; YYYY-MM-DD, server time zone). */
  dateGte?: string;
  /** Window end: midnight at the start of this day (excluded; YYYY-MM-DD, server time zone). For April 6-10, send date_gte=2026-04-06&date_lt=2026-04-11. */
  dateLt?: string;
  /** * `persona` - persona
   * `lab` - lab */
  type?: "persona" | "lab";
};
export type LabsLeaderboardLabRetrieveApiResponse =
  /** status 200  */ LeaderboardLabSerializersLeaderboardLabListResponse;
export type LabsLeaderboardLabRetrieveApiArg = {
  /** Window start: midnight at the start of this day (included; YYYY-MM-DD, server time zone). */
  dateGte?: string;
  /** Window end: midnight at the start of this day (excluded; YYYY-MM-DD, server time zone). For April 6-10, send date_gte=2026-04-06&date_lt=2026-04-11. */
  dateLt?: string;
};
export type LabsLeaderboardPersonaRetrieveApiResponse =
  /** status 200  */ LeaderboardPersonaSerializersLeaderboardPersonaListResponse;
export type LabsLeaderboardPersonaRetrieveApiArg = {
  /** Window start: midnight at the start of this day (included; YYYY-MM-DD, server time zone). */
  dateGte?: string;
  /** Window end: midnight at the start of this day (excluded; YYYY-MM-DD, server time zone). For April 6-10, send date_gte=2026-04-06&date_lt=2026-04-11. */
  dateLt?: string;
};
export type LabsLeaderboardUsersAssessmentRetrieveByIdApiResponse =
  /** status 200  */ UserAssessmentSerializersAssessmentDetailResponseRead;
export type LabsLeaderboardUsersAssessmentRetrieveByIdApiArg = {
  /** Window start: midnight at the start of this day (included; YYYY-MM-DD, server time zone). */
  dateGte?: string;
  /** Window end: midnight at the start of this day (excluded; YYYY-MM-DD, server time zone). For April 6-10, send date_gte=2026-04-06&date_lt=2026-04-11. */
  dateLt?: string;
  id: number;
};
export type LabsLeaderboardUsersProfileRetrieveByIdApiResponse =
  /** status 200  */ UserProfileSerializersUserProfileDetailResponse;
export type LabsLeaderboardUsersProfileRetrieveByIdApiArg = {
  /** Window start: midnight at the start of this day (included; YYYY-MM-DD, server time zone). */
  dateGte?: string;
  /** Window end: midnight at the start of this day (excluded; YYYY-MM-DD, server time zone). For April 6-10, send date_gte=2026-04-06&date_lt=2026-04-11. */
  dateLt?: string;
  id: number;
};
export type LabsLeaderboardUsersWeeklyUsageRetrieveByIdApiResponse =
  /** status 200  */ UserWeeklyUsageSerializersWeeklyUsageSlotListResponse;
export type LabsLeaderboardUsersWeeklyUsageRetrieveByIdApiArg = {
  id: number;
};
export type LabsLicenseCategoriesRetrieveApiResponse =
  /** status 200  */ LicenseCategoryCatalogListSerializersLicenseCategoryPaginatedResponseRead;
export type LabsLicenseCategoriesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsLicenseCategoriesRetrieveByCategoryIdApiResponse =
  /** status 200  */ LicenseCategoryCatalogDetailSerializersLicenseCategoryDetailResponseRead;
export type LabsLicenseCategoriesRetrieveByCategoryIdApiArg = {
  categoryId: number;
};
export type LabsLicenseCategoriesOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsLicenseCategoriesOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsLicenseChecksRetrieveApiResponse =
  /** status 200  */ LicenseCheckListSerializersLicenseCheckPaginatedResponseRead;
export type LabsLicenseChecksRetrieveApiArg = {
  isEnabled?: boolean | null;
  page?: number;
  pageSize?: number;
  q?: string;
};
export type LabsLicenseChecksCreateApiResponse =
  /** status 201  */ LicenseCheckCreateSerializersLicenseCheckDetailResponseRead;
export type LabsLicenseChecksCreateApiArg = {
  licenseCheckWrite: LicenseCheckWrite;
};
export type LabsLicenseChecksRetrieveByCheckIdApiResponse =
  /** status 200  */ LicenseCheckDetailSerializersLicenseCheckDetailResponseRead;
export type LabsLicenseChecksRetrieveByCheckIdApiArg = {
  checkId: number;
};
export type LabsLicenseChecksPartialUpdateByCheckIdApiResponse =
  /** status 200  */ LicenseCheckUpdateSerializersLicenseCheckDetailResponseRead;
export type LabsLicenseChecksPartialUpdateByCheckIdApiArg = {
  checkId: number;
  patchedLicenseCheckWrite: PatchedLicenseCheckWrite;
};
export type LabsLicenseChecksDestroyByCheckIdApiResponse = unknown;
export type LabsLicenseChecksDestroyByCheckIdApiArg = {
  checkId: number;
};
export type LabsLicenseChecksRunsRetrieveByCheckIdApiResponse =
  /** status 200  */ LicenseCheckRunListSerializersLicenseCheckRunListDetailResponseRead;
export type LabsLicenseChecksRunsRetrieveByCheckIdApiArg = {
  checkId: number;
};
export type LabsLicenseChecksPresetsRetrieveApiResponse =
  /** status 200  */ LicenseCheckPresetListSerializersLicenseCheckPresetListDetailResponse;
export type LabsLicenseChecksPresetsRetrieveApiArg = void;
export type LabsLicenseObservationsRetrieveApiResponse =
  /** status 200  */ LicenseObservationListSerializersLicenseObservationPaginatedResponseRead;
export type LabsLicenseObservationsRetrieveApiArg = {
  checkId?: number;
  computingId?: number;
  includeRemoved?: boolean;
  isAttentionRequired?: boolean | null;
  licenseId?: number;
  page?: number;
  pageSize?: number;
  q?: string;
  /** * `matched` - Matched
   * `unregistered` - Not in inventory
   * `ambiguous` - Several licenses match
   * `carrier_unlinked` - Carrier not linked
   * `carrier_not_at_computer` - Carrier not at this computer
   * `carrier_mismatch` - Assigned elsewhere
   * `unassigned` - Not assigned */
  status?:
    | "matched"
    | "unregistered"
    | "ambiguous"
    | "carrier_unlinked"
    | "carrier_not_at_computer"
    | "carrier_mismatch"
    | "unassigned";
};
export type LabsLicenseProductsRetrieveApiResponse =
  /** status 200  */ LicenseProductCatalogListSerializersLicenseProductPaginatedResponseRead;
export type LabsLicenseProductsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  page?: number;
  pageSize?: number;
  /** Search text (1 to 100 characters). */
  q?: string;
  vendorId?: number;
};
export type LabsLicenseProductsRetrieveByProductIdApiResponse =
  /** status 200  */ LicenseProductCatalogDetailSerializersLicenseProductDetailResponseRead;
export type LabsLicenseProductsRetrieveByProductIdApiArg = {
  productId: number;
};
export type LabsLicenseProductsOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsLicenseProductsOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
  vendorId?: number;
};
export type LabsLicenseRestrictionsRetrieveApiResponse =
  /** status 200  */ LicenseRestrictionCatalogListSerializersLicenseRestrictionPaginatedResponseRead;
export type LabsLicenseRestrictionsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsLicenseRestrictionsRetrieveByRestrictionIdApiResponse =
  /** status 200  */ LicenseRestrictionCatalogDetailSerializersLicenseRestrictionDetailResponseRead;
export type LabsLicenseRestrictionsRetrieveByRestrictionIdApiArg = {
  restrictionId: number;
};
export type LabsLicenseRestrictionsOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsLicenseRestrictionsOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsLicenseTypesRetrieveApiResponse =
  /** status 200  */ LicenseTypeCatalogListSerializersLicenseTypePaginatedResponseRead;
export type LabsLicenseTypesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsLicenseTypesRetrieveByTypeIdApiResponse =
  /** status 200  */ LicenseTypeCatalogDetailSerializersLicenseTypeDetailResponseRead;
export type LabsLicenseTypesRetrieveByTypeIdApiArg = {
  typeId: number;
};
export type LabsLicenseTypesOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsLicenseTypesOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsLicenseVendorsRetrieveApiResponse =
  /** status 200  */ LicenseVendorCatalogListSerializersLicenseVendorPaginatedResponseRead;
export type LabsLicenseVendorsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsLicenseVendorsRetrieveByVendorIdApiResponse =
  /** status 200  */ LicenseVendorCatalogDetailSerializersLicenseVendorDetailResponseRead;
export type LabsLicenseVendorsRetrieveByVendorIdApiArg = {
  vendorId: number;
};
export type LabsLicenseVendorsOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsLicenseVendorsOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsLicensesRetrieveApiResponse =
  /** status 200  */ LicenseListSerializersLicensePaginatedResponseRead;
export type LabsLicensesRetrieveApiArg = {
  /** Created at or after this instant (included). */
  createdAtGte?: string;
  /** Created before this instant (excluded). */
  createdAtLt?: string;
  /** Comma-separated values; OR within this filter. */
  groupId?: string;
  /** Comma-separated values; OR within this filter. */
  id?: string;
  ordering?: string;
  /** Comma-separated values; OR within this filter. */
  ownerId?: string;
  page?: number;
  pageSize?: number;
  q?: string;
  /** Comma-separated values; OR within this filter. */
  status?: string;
};
export type LabsLicensesCreateApiResponse =
  /** status 201  */ LicenseCreateSerializersLicenseDetailResponseRead;
export type LabsLicensesCreateApiArg = {
  licenseCreate: LicenseCreateWrite;
};
export type LabsLicensesRetrieveByLicenseIdApiResponse =
  /** status 200  */ LicenseDetailSerializersLicenseDetailResponseRead;
export type LabsLicensesRetrieveByLicenseIdApiArg = {
  licenseId: number;
};
export type LabsLicensesPartialUpdateByLicenseIdApiResponse =
  /** status 200  */ LicenseUpdateSerializersLicenseDetailResponseRead;
export type LabsLicensesPartialUpdateByLicenseIdApiArg = {
  licenseId: number;
  patchedLicenseUpdate: PatchedLicenseUpdateWrite;
};
export type LabsLicensesDestroyByLicenseIdApiResponse = unknown;
export type LabsLicensesDestroyByLicenseIdApiArg = {
  licenseId: number;
};
export type LabsLicensesActionsAssignCreateByLicenseIdApiResponse =
  /** status 200  */ LicenseAssignActionSerializersLicenseAssignmentResultDetailResponseRead;
export type LabsLicensesActionsAssignCreateByLicenseIdApiArg = {
  licenseId: number;
  licenseAssignmentRequest: LicenseAssignmentRequest;
};
export type LabsLicensesActionsAssignDestroyByLicenseIdApiResponse = unknown;
export type LabsLicensesActionsAssignDestroyByLicenseIdApiArg = {
  licenseId: number;
};
export type LabsLicensesActionsChangeStatusCreateByLicenseIdApiResponse =
  /** status 200  */ LicenseDetailSerializersLicenseDetailResponseRead;
export type LabsLicensesActionsChangeStatusCreateByLicenseIdApiArg = {
  licenseId: number;
  licenseStatus: LicenseStatus;
};
export type LabsLicensesActionsUnassignCreateByLicenseIdApiResponse =
  /** status 200  */ LicenseUnassignActionSerializersLicenseAssignmentResultDetailResponseRead;
export type LabsLicensesActionsUnassignCreateByLicenseIdApiArg = {
  licenseId: number;
  licenseAssignmentRequest: LicenseAssignmentRequest;
};
export type LabsLicensesHistoryRetrieveByLicenseIdApiResponse =
  /** status 200  */ LicenseHistorySerializersLicenseStatusRecordPaginatedResponseRead;
export type LabsLicensesHistoryRetrieveByLicenseIdApiArg = {
  licenseId: number;
  page?: number;
  pageSize?: number;
};
export type LabsLicensesImageRetrieveByLicenseIdApiResponse =
  /** status 200  */ ResourceImageResourceImagesResourceImageDetailResponseRead;
export type LabsLicensesImageRetrieveByLicenseIdApiArg = {
  licenseId: number;
};
export type LabsLicensesImageUpdateByLicenseIdApiResponse =
  /** status 200  */ ResourceImageResourceImagesResourceImageDetailResponseRead;
export type LabsLicensesImageUpdateByLicenseIdApiArg = {
  licenseId: number;
  resourceImageUpload: ResourceImageUpload;
};
export type LabsLicensesImageDestroyByLicenseIdApiResponse = unknown;
export type LabsLicensesImageDestroyByLicenseIdApiArg = {
  licenseId: number;
};
export type LabsLicensesCategoriesSummaryRetrieveApiResponse =
  /** status 200  */ LicenseCategorySummaryListSerializersLicenseCategorySummaryPaginatedResponse;
export type LabsLicensesCategoriesSummaryRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsLicensesFiltersRetrieveApiResponse =
  /** status 200  */ LicenseFiltersFilteringFilterMetadataDetailResponse;
export type LabsLicensesFiltersRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsLicensesReferenceDataCategoriesRetrieveApiResponse =
  /** status 200  */ LicenseCategoryReferenceListSerializersLicenseCategoryCatalogRecordPaginatedResponseRead;
export type LabsLicensesReferenceDataCategoriesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsLicensesReferenceDataCategoriesCreateApiResponse =
  /** status 201  */ LicenseCategoryReferenceCreateSerializersLicenseCategoryCatalogRecordDetailResponseRead;
export type LabsLicensesReferenceDataCategoriesCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  licenseCategoryCatalogCreate: LicenseCategoryCatalogCreate;
};
export type LabsLicensesReferenceDataCategoriesRetrieveByReferenceIdApiResponse =
  /** status 200  */ LicenseCategoryReferenceDetailSerializersLicenseCategoryCatalogRecordDetailResponseRead;
export type LabsLicensesReferenceDataCategoriesRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsLicensesReferenceDataProductsRetrieveApiResponse =
  /** status 200  */ LicenseProductReferenceListSerializersLicenseProductCatalogRecordPaginatedResponseRead;
export type LabsLicensesReferenceDataProductsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
  vendorId?: number;
};
export type LabsLicensesReferenceDataProductsCreateApiResponse =
  /** status 201  */ LicenseProductReferenceCreateSerializersLicenseProductCatalogRecordDetailResponseRead;
export type LabsLicensesReferenceDataProductsCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  licenseProductCatalogCreate: LicenseProductCatalogCreate;
};
export type LabsLicensesReferenceDataProductsRetrieveByReferenceIdApiResponse =
  /** status 200  */ LicenseProductReferenceDetailSerializersLicenseProductCatalogRecordDetailResponseRead;
export type LabsLicensesReferenceDataProductsRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsLicensesReferenceDataRestrictionsRetrieveApiResponse =
  /** status 200  */ LicenseRestrictionReferenceListSerializersLicenseRestrictionCatalogRecordPaginatedResponseRead;
export type LabsLicensesReferenceDataRestrictionsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsLicensesReferenceDataRestrictionsCreateApiResponse =
  /** status 201  */ LicenseRestrictionReferenceCreateSerializersLicenseRestrictionCatalogRecordDetailResponseRead;
export type LabsLicensesReferenceDataRestrictionsCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  licenseRestrictionCatalogCreate: LicenseRestrictionCatalogCreate;
};
export type LabsLicensesReferenceDataRestrictionsRetrieveByReferenceIdApiResponse =
  /** status 200  */ LicenseRestrictionReferenceDetailSerializersLicenseRestrictionCatalogRecordDetailResponseRead;
export type LabsLicensesReferenceDataRestrictionsRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsLicensesReferenceDataTypesRetrieveApiResponse =
  /** status 200  */ LicenseTypeReferenceListSerializersLicenseTypeCatalogRecordPaginatedResponseRead;
export type LabsLicensesReferenceDataTypesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsLicensesReferenceDataTypesCreateApiResponse =
  /** status 201  */ LicenseTypeReferenceCreateSerializersLicenseTypeCatalogRecordDetailResponseRead;
export type LabsLicensesReferenceDataTypesCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  licenseTypeCatalogCreate: LicenseTypeCatalogCreate;
};
export type LabsLicensesReferenceDataTypesRetrieveByReferenceIdApiResponse =
  /** status 200  */ LicenseTypeReferenceDetailSerializersLicenseTypeCatalogRecordDetailResponseRead;
export type LabsLicensesReferenceDataTypesRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsLicensesReferenceDataVendorsRetrieveApiResponse =
  /** status 200  */ LicenseVendorReferenceListSerializersLicenseVendorCatalogRecordPaginatedResponseRead;
export type LabsLicensesReferenceDataVendorsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsLicensesReferenceDataVendorsCreateApiResponse =
  /** status 201  */ LicenseVendorReferenceCreateSerializersLicenseVendorCatalogRecordDetailResponseRead;
export type LabsLicensesReferenceDataVendorsCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  licenseVendorCatalogCreate: LicenseVendorCatalogCreate;
};
export type LabsLicensesReferenceDataVendorsRetrieveByReferenceIdApiResponse =
  /** status 200  */ LicenseVendorReferenceDetailSerializersLicenseVendorCatalogRecordDetailResponseRead;
export type LabsLicensesReferenceDataVendorsRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsLicensesStatusSummaryRetrieveApiResponse =
  /** status 200  */ LicenseStatusSummaryDataSerializersLicenseStatusSummaryDetailResponse;
export type LabsLicensesStatusSummaryRetrieveApiArg = void;
export type LabsLocationsReferenceDataBuildingsRetrieveApiResponse =
  /** status 200  */ BuildingReferenceListSerializersBuildingCatalogRecordPaginatedResponseRead;
export type LabsLocationsReferenceDataBuildingsRetrieveApiArg = {
  cityId?: number;
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsLocationsReferenceDataBuildingsCreateApiResponse =
  /** status 201  */ BuildingReferenceCreateSerializersBuildingCatalogRecordDetailResponseRead;
export type LabsLocationsReferenceDataBuildingsCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  buildingCatalogCreate: BuildingCatalogCreate;
};
export type LabsLocationsReferenceDataBuildingsRetrieveByReferenceIdApiResponse =
  /** status 200  */ BuildingReferenceDetailSerializersBuildingCatalogRecordDetailResponseRead;
export type LabsLocationsReferenceDataBuildingsRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsLocationsReferenceDataCitiesRetrieveApiResponse =
  /** status 200  */ CityReferenceListSerializersCityCatalogRecordPaginatedResponseRead;
export type LabsLocationsReferenceDataCitiesRetrieveApiArg = {
  countryId?: number;
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsLocationsReferenceDataCitiesCreateApiResponse =
  /** status 201  */ CityReferenceCreateSerializersCityCatalogRecordDetailResponseRead;
export type LabsLocationsReferenceDataCitiesCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  cityCatalogCreate: CityCatalogCreate;
};
export type LabsLocationsReferenceDataCitiesRetrieveByReferenceIdApiResponse =
  /** status 200  */ CityReferenceDetailSerializersCityCatalogRecordDetailResponseRead;
export type LabsLocationsReferenceDataCitiesRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsLocationsReferenceDataCountriesRetrieveApiResponse =
  /** status 200  */ CountryReferenceListSerializersCountryCatalogRecordPaginatedResponseRead;
export type LabsLocationsReferenceDataCountriesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsLocationsReferenceDataCountriesCreateApiResponse =
  /** status 201  */ CountryReferenceCreateSerializersCountryCatalogRecordDetailResponseRead;
export type LabsLocationsReferenceDataCountriesCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  countryCatalogCreate: CountryCatalogCreate;
};
export type LabsLocationsReferenceDataCountriesRetrieveByReferenceIdApiResponse =
  /** status 200  */ CountryReferenceDetailSerializersCountryCatalogRecordDetailResponseRead;
export type LabsLocationsReferenceDataCountriesRetrieveByReferenceIdApiArg = {
  referenceId: number;
};
export type LabsLocationsReferenceDataStationTypesRetrieveApiResponse =
  /** status 200  */ StationTypeReferenceListSerializersStationTypeCatalogRecordPaginatedResponseRead;
export type LabsLocationsReferenceDataStationTypesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** Free-text search term. */
  q?: string;
};
export type LabsLocationsReferenceDataStationTypesCreateApiResponse =
  /** status 201  */ StationTypeReferenceCreateSerializersStationTypeCatalogRecordDetailResponseRead;
export type LabsLocationsReferenceDataStationTypesCreateApiArg = {
  /** Required replay key (max 128 characters); receipts retained until explicitly purged. */
  "Idempotency-Key": string;
  stationTypeCatalogCreate: StationTypeCatalogCreate;
};
export type LabsLocationsReferenceDataStationTypesRetrieveByReferenceIdApiResponse =
  /** status 200  */ StationTypeReferenceDetailSerializersStationTypeCatalogRecordDetailResponseRead;
export type LabsLocationsReferenceDataStationTypesRetrieveByReferenceIdApiArg =
  {
    referenceId: number;
  };
export type LabsMonitoringEventsRetrieveApiResponse =
  /** status 200  */ MonitoringEventListSerializersMonitoringEventPaginatedResponseRead;
export type LabsMonitoringEventsRetrieveApiArg = {
  action?: string;
  benchId?: number;
  computerSku?: string;
  computingId?: number;
  /** Inclusive lower bound: only events with occurred_at at or after this instant (RFC 3339 with offset). */
  occurredAtGte?: string;
  /** Exclusive upper bound: only events with occurred_at before this instant (RFC 3339 with offset). */
  occurredAtLt?: string;
  page?: number;
  pageSize?: number;
  subjectType?: string;
};
export type LabsMonitoringEventsCreateApiResponse =
  /** status 201  */ MonitoringEventSerializersMonitoringEventDetailResponseRead;
export type LabsMonitoringEventsCreateApiArg = {
  monitoringEventCreate: MonitoringEventCreate;
};
export type LabsMonitoringEventsRetrieveByIdApiResponse =
  /** status 200  */ MonitoringEventDetailSerializersMonitoringEventDetailResponseRead;
export type LabsMonitoringEventsRetrieveByIdApiArg = {
  id: number;
};
export type LabsMonitoringEventsExportRetrieveApiResponse =
  /** status 200  */ MonitoringEventExportSerializersMonitoringEventListResponseRead;
export type LabsMonitoringEventsExportRetrieveApiArg = {
  action?: string;
  benchId?: number;
  computerSku?: string;
  computingId?: number;
  /** Inclusive lower bound: only events with occurred_at at or after this instant (RFC 3339 with offset). */
  occurredAtGte?: string;
  /** Exclusive upper bound: only events with occurred_at before this instant (RFC 3339 with offset). */
  occurredAtLt?: string;
  subjectType?: string;
};
export type LabsRequisitionItemsResourcesRetrieveByRequisitionItemIdApiResponse =
  /** status 200  */ RequisitionItemResourceListSerializersRequisitionItemResourcePaginatedResponseRead;
export type LabsRequisitionItemsResourcesRetrieveByRequisitionItemIdApiArg = {
  page?: number;
  pageSize?: number;
  requisitionItemId: number;
};
export type LabsRequisitionItemsResourcesCreateByRequisitionItemIdApiResponse =
  /** status 201  */ RequisitionItemResourceSerializersRequisitionItemResourceDetailResponseRead;
export type LabsRequisitionItemsResourcesCreateByRequisitionItemIdApiArg = {
  requisitionItemId: number;
  requisitionItemResourceCreate: RequisitionItemResourceCreateWrite;
};
export type LabsRequisitionItemsResourcesActionsReleaseCreateByRequisitionItemIdAllocationIdApiResponse =
  /** status 204  */ RequisitionItemResourceReleasedEmptyResponseRead;
export type LabsRequisitionItemsResourcesActionsReleaseCreateByRequisitionItemIdAllocationIdApiArg =
  {
    allocationId: number;
    requisitionItemId: number;
    requisitionCorrectionInput: RequisitionCorrectionInput;
  };
export type LabsRequisitionLinesOutstandingRetrieveApiResponse =
  /** status 200  */ OutstandingLineListSerializersOutstandingLinePaginatedResponseRead;
export type LabsRequisitionLinesOutstandingRetrieveApiArg = {
  /** Inclusive lower bound, YYYY-MM-DD: only lines whose requisition is needed on or after this day. */
  neededByDateGte?: string;
  /** Exclusive upper bound, YYYY-MM-DD: only lines whose requisition is needed before this day. Lines of requisitions without a needed-by date are left out when either bound is set. */
  neededByDateLt?: string;
  /** * `true` - true
   * `false` - false */
  overdue?: "true" | "false";
  page?: number;
  pageSize?: number;
  q?: string;
  /** `true`: only lines the caller may receive.
    
    * `true` - true
    * `false` - false */
  receivable?: "true" | "false";
  requisitionId?: number;
};
export type LabsRequisitionPrioritiesRetrieveApiResponse =
  /** status 200  */ RequisitionPriorityOptionsSerializersRequisitionPriorityOptionListResponseRead;
export type LabsRequisitionPrioritiesRetrieveApiArg = {
  /** * `true` - true
   * `false` - false */
  includeInactive?: "true" | "false";
};
export type LabsRequisitionsRetrieveApiResponse =
  /** status 200  */ RequisitionListSerializersRequisitionPaginatedResponseRead;
export type LabsRequisitionsRetrieveApiArg = {
  /** Inclusive lower bound, YYYY-MM-DD: only requisitions needed on or after this day. */
  neededByDateGte?: string;
  /** Exclusive upper bound, YYYY-MM-DD: only requisitions needed before this day. Requisitions without a needed-by date are left out when either bound is set. */
  neededByDateLt?: string;
  /** * `-request_date` - -request_date
   * `request_date` - request_date
   * `needed_by_date` - needed_by_date
   * `-needed_by_date` - -needed_by_date
   * `-updated` - -updated */
  ordering?:
    | "-request_date"
    | "request_date"
    | "needed_by_date"
    | "-needed_by_date"
    | "-updated";
  /** true: only late requisitions (past needed-by while awaiting goods, or a loan past its return).
    
    * `true` - true
    * `false` - false */
  overdue?: "true" | "false";
  page?: number;
  pageSize?: number;
  /** Number (RQN-000042), supplier, company request or PO number, notes or a line description. */
  q?: string;
  /** Inclusive lower bound, YYYY-MM-DD: only requisitions requested on or after this day. */
  requestDateGte?: string;
  /** Exclusive upper bound, YYYY-MM-DD: only requisitions requested before this day. To include 2–8 Dec, send request_date_gte=2026-12-02 and request_date_lt=2026-12-09. */
  requestDateLt?: string;
  /** true: only requisitions the caller was invited to collaborate on.
    
    * `true` - true
    * `false` - false */
  sharedWithMe?: "true" | "false";
  /** Only internal transfers from this department. */
  sourceDepartment?: number;
  /** Only internal transfers from this group. */
  sourceGroup?: number;
  /** Only internal transfers from this Lab Mango user. */
  sourceUser?: number;
  /** * `draft` - Draft
   * `submitted` - Sent to company
   * `ordered` - Ordered by company
   * `received` - Received
   * `cancelled` - Cancelled
   * `returned` - Returned to lender */
  status?:
    "draft" | "submitted" | "ordered" | "received" | "cancelled" | "returned";
};
export type LabsRequisitionsCreateApiResponse =
  /** status 201  */ RequisitionSerializersRequisitionDetailResponseRead;
export type LabsRequisitionsCreateApiArg = {
  requisition: RequisitionWrite;
};
export type LabsRequisitionsRetrieveByRequisitionIdApiResponse =
  /** status 200  */ RequisitionDetailSerializersRequisitionDetailDetailResponseRead;
export type LabsRequisitionsRetrieveByRequisitionIdApiArg = {
  requisitionId: number;
};
export type LabsRequisitionsActionsAmendOrderCreateByRequisitionIdApiResponse =
  /** status 200  */ RequisitionDetailSerializersRequisitionDetailDetailResponseRead;
export type LabsRequisitionsActionsAmendOrderCreateByRequisitionIdApiArg = {
  requisitionId: number;
  amendOrderInput: AmendOrderInput;
};
export type LabsRequisitionsActionsApplyLineChangesCreateByRequisitionIdApiResponse =
  /** status 200  */ RequisitionDraftLineChangesSerializersDraftLineChangesResultDetailResponseRead;
export type LabsRequisitionsActionsApplyLineChangesCreateByRequisitionIdApiArg =
  {
    requisitionId: number;
    draftLineChangesInput: DraftLineChangesInput;
  };
export type LabsRequisitionsActionsApproveCreateByRequisitionIdApiResponse =
  /** status 200  */ RequisitionDetailSerializersRequisitionDetailDetailResponseRead;
export type LabsRequisitionsActionsApproveCreateByRequisitionIdApiArg = {
  requisitionId: number;
  approvalDecisionInput: ApprovalDecisionInput;
};
export type LabsRequisitionsActionsChangeStatusCreateByRequisitionIdApiResponse =
  /** status 200  */ RequisitionDetailSerializersRequisitionDetailDetailResponseRead;
export type LabsRequisitionsActionsChangeStatusCreateByRequisitionIdApiArg = {
  requisitionId: number;
  requisitionStatusTransitionInput: RequisitionStatusTransitionInput;
};
export type LabsRequisitionsActionsCloseRemainingCreateByRequisitionIdApiResponse =
  /** status 200  */ RequisitionDetailSerializersRequisitionDetailDetailResponseRead;
export type LabsRequisitionsActionsCloseRemainingCreateByRequisitionIdApiArg = {
  requisitionId: number;
  closeRemainingInput: CloseRemainingInput;
};
export type LabsRequisitionsActionsDuplicateCreateByRequisitionIdApiResponse =
  /** status 201  */ RequisitionDuplicateSerializersRequisitionDetailResponseRead;
export type LabsRequisitionsActionsDuplicateCreateByRequisitionIdApiArg = {
  requisitionId: number;
  duplicateRequisitionInput: DuplicateRequisitionInput;
};
export type LabsRequisitionsActionsRecordReturnCreateByRequisitionIdApiResponse =
  /** status 200  */ RequisitionDetailSerializersRequisitionDetailDetailResponseRead;
export type LabsRequisitionsActionsRecordReturnCreateByRequisitionIdApiArg = {
  requisitionId: number;
  loanReturnInput: LoanReturnInput;
};
export type LabsRequisitionsActionsRejectCreateByRequisitionIdApiResponse =
  /** status 200  */ RequisitionDetailSerializersRequisitionDetailDetailResponseRead;
export type LabsRequisitionsActionsRejectCreateByRequisitionIdApiArg = {
  requisitionId: number;
  approvalDecisionInput: ApprovalDecisionInput;
};
export type LabsRequisitionsActionsReportPresenceCreateByRequisitionIdApiResponse =
  /** status 200  */ RequisitionPresenceSerializersRequisitionPresenceDetailResponseRead;
export type LabsRequisitionsActionsReportPresenceCreateByRequisitionIdApiArg = {
  requisitionId: number;
  requisitionPresenceInput: RequisitionPresenceInput;
};
export type LabsRequisitionsActionsRequestApprovalCreateByRequisitionIdApiResponse =
  /** status 200  */ RequisitionDetailSerializersRequisitionDetailDetailResponseRead;
export type LabsRequisitionsActionsRequestApprovalCreateByRequisitionIdApiArg =
  {
    requisitionId: number;
    requestApprovalInput: RequestApprovalInput;
  };
export type LabsRequisitionsActionsRevisePricesCreateByRequisitionIdApiResponse =
  /** status 200  */ RequisitionDetailSerializersRequisitionDetailDetailResponseRead;
export type LabsRequisitionsActionsRevisePricesCreateByRequisitionIdApiArg = {
  requisitionId: number;
  requisitionPriceRevisionInput: RequisitionPriceRevisionInput;
};
export type LabsRequisitionsActionsUpdateReferencesCreateByRequisitionIdApiResponse =
  /** status 200  */ RequisitionDetailSerializersRequisitionDetailDetailResponseRead;
export type LabsRequisitionsActionsUpdateReferencesCreateByRequisitionIdApiArg =
  {
    requisitionId: number;
    requisitionReferencesInput: RequisitionReferencesInput;
  };
export type LabsRequisitionsApproverCandidatesRetrieveByRequisitionIdApiResponse =
  /** status 200  */ RequisitionApproverCandidatesSerializersRequisitionApproverCandidateListResponseRead;
export type LabsRequisitionsApproverCandidatesRetrieveByRequisitionIdApiArg = {
  /** Matches username, name or email. */
  q?: string;
  requisitionId: number;
};
export type LabsRequisitionsAuditEventsRetrieveByRequisitionIdApiResponse =
  /** status 200  */ RequisitionAuditEventListSerializersRequisitionAuditEventListResponseRead;
export type LabsRequisitionsAuditEventsRetrieveByRequisitionIdApiArg = {
  requisitionId: number;
};
export type LabsRequisitionsAuditIntegrityRetrieveByRequisitionIdApiResponse =
  /** status 200  */ RequisitionAuditIntegritySerializersRequisitionAuditIntegrityDetailResponseRead;
export type LabsRequisitionsAuditIntegrityRetrieveByRequisitionIdApiArg = {
  requisitionId: number;
};
export type LabsRequisitionsCollaboratorCandidatesRetrieveByRequisitionIdApiResponse =
  /** status 200  */ RequisitionCollaboratorCandidatesSerializersRequisitionCollaboratorCandidateListResponseRead;
export type LabsRequisitionsCollaboratorCandidatesRetrieveByRequisitionIdApiArg =
  {
    /** Matches username, name or email. */
    q?: string;
    requisitionId: number;
  };
export type LabsRequisitionsCollaboratorsRetrieveByRequisitionIdApiResponse =
  /** status 200  */ RequisitionCollaboratorListSerializersRequisitionCollaboratorListDetailResponseRead;
export type LabsRequisitionsCollaboratorsRetrieveByRequisitionIdApiArg = {
  requisitionId: number;
};
export type LabsRequisitionsCollaboratorsUpdateByRequisitionIdUserIdApiResponse =
  /** status 200  */ RequisitionCollaboratorSerializersRequisitionCollaboratorDetailResponseRead;
export type LabsRequisitionsCollaboratorsUpdateByRequisitionIdUserIdApiArg = {
  requisitionId: number;
  userId: number;
  requisitionCollaboratorInput: RequisitionCollaboratorInput;
};
export type LabsRequisitionsCollaboratorsDestroyByRequisitionIdUserIdApiResponse =
  /** status 204  */ RequisitionCollaboratorRemovedEmptyResponseRead;
export type LabsRequisitionsCollaboratorsDestroyByRequisitionIdUserIdApiArg = {
  requisitionId: number;
  userId: number;
};
export type LabsRequisitionsDocumentsRetrieveByRequisitionIdApiResponse =
  /** status 200  */ RequisitionDocumentListSerializersRequisitionDocumentListResponseRead;
export type LabsRequisitionsDocumentsRetrieveByRequisitionIdApiArg = {
  requisitionId: number;
};
export type LabsRequisitionsDocumentsCreateByRequisitionIdApiResponse =
  /** status 201  */ RequisitionDocumentSerializersRequisitionDocumentDetailResponseRead;
export type LabsRequisitionsDocumentsCreateByRequisitionIdApiArg = {
  requisitionId: number;
  requisitionDocumentUpload: RequisitionDocumentUpload;
};
export type LabsRequisitionsDocumentsActionsVoidCreateByRequisitionIdDocumentIdApiResponse =
  /** status 200  */ RequisitionDocumentSerializersRequisitionDocumentDetailResponseRead;
export type LabsRequisitionsDocumentsActionsVoidCreateByRequisitionIdDocumentIdApiArg =
  {
    documentId: number;
    requisitionId: number;
    requisitionVoidInput: RequisitionVoidInput;
  };
export type LabsRequisitionsDocumentsDownloadRetrieveByRequisitionIdDocumentIdApiResponse =
  /** status 200 Original document binary, verified against its SHA-256 */ Blob;
export type LabsRequisitionsDocumentsDownloadRetrieveByRequisitionIdDocumentIdApiArg =
  {
    documentId: number;
    requisitionId: number;
  };
export type LabsRequisitionsDraftPartialUpdateByRequisitionIdApiResponse =
  /** status 200  */ RequisitionDraftHeaderSerializersRequisitionDraftHeaderOutputDetailResponseRead;
export type LabsRequisitionsDraftPartialUpdateByRequisitionIdApiArg = {
  requisitionId: number;
  patchedRequisitionDraftHeaderInput: PatchedRequisitionDraftHeaderInput;
};
export type LabsRequisitionsItemsRetrieveByRequisitionIdApiResponse =
  /** status 200  */ RequisitionItemListSerializersRequisitionItemReadPaginatedResponseRead;
export type LabsRequisitionsItemsRetrieveByRequisitionIdApiArg = {
  page?: number;
  pageSize?: number;
  requisitionId: number;
};
export type LabsRequisitionsItemsCreateByRequisitionIdApiResponse =
  /** status 201  */ RequisitionItemSerializersRequisitionItemReadDetailResponseRead;
export type LabsRequisitionsItemsCreateByRequisitionIdApiArg = {
  requisitionId: number;
  requisitionItem: RequisitionItemWrite;
};
export type LabsRequisitionsItemsRetrieveByRequisitionIdItemIdApiResponse =
  /** status 200  */ RequisitionDraftLineSerializersRequisitionItemDetailDetailResponseRead;
export type LabsRequisitionsItemsRetrieveByRequisitionIdItemIdApiArg = {
  itemId: number;
  requisitionId: number;
};
export type LabsRequisitionsItemsPartialUpdateByRequisitionIdItemIdApiResponse =
  /** status 200  */ RequisitionDraftLineSerializersRequisitionItemDetailDetailResponseRead;
export type LabsRequisitionsItemsPartialUpdateByRequisitionIdItemIdApiArg = {
  itemId: number;
  requisitionId: number;
  patchedDraftLinePatchInput: PatchedDraftLinePatchInput;
};
export type LabsRequisitionsItemsDestroyByRequisitionIdItemIdApiResponse =
  /** status 204  */ RequisitionDraftLineDeletedEmptyResponseRead;
export type LabsRequisitionsItemsDestroyByRequisitionIdItemIdApiArg = {
  itemId: number;
  requisitionId: number;
};
export type LabsRequisitionsItemsActionsReplaceCreateByRequisitionIdRequisitionItemIdApiResponse =
  /** status 200  */ RequisitionDetailSerializersRequisitionDetailDetailResponseRead;
export type LabsRequisitionsItemsActionsReplaceCreateByRequisitionIdRequisitionItemIdApiArg =
  {
    requisitionId: number;
    requisitionItemId: number;
    replaceLineInput: ReplaceLineInput;
  };
export type LabsRequisitionsItemsDraftRetrieveByRequisitionIdApiResponse =
  /** status 200  */ RequisitionDraftLineListSerializersRequisitionItemDetailListResponseRead;
export type LabsRequisitionsItemsDraftRetrieveByRequisitionIdApiArg = {
  requisitionId: number;
};
export type LabsRequisitionsItemsDraftCreateByRequisitionIdApiResponse =
  /** status 201  */ RequisitionDraftLineSerializersRequisitionItemDetailDetailResponseRead;
export type LabsRequisitionsItemsDraftCreateByRequisitionIdApiArg = {
  requisitionId: number;
  draftLineInput: DraftLineInput;
};
export type LabsRequisitionsLineCellChangesRetrieveByRequisitionIdApiResponse =
  /** status 200  */ LineCellChangeListSerializersLineCellChangeListResponseRead;
export type LabsRequisitionsLineCellChangesRetrieveByRequisitionIdApiArg = {
  requisitionId: number;
};
export type LabsRequisitionsReceiptsRetrieveByRequisitionIdApiResponse =
  /** status 200  */ GoodsReceiptListSerializersGoodsReceiptListResponseRead;
export type LabsRequisitionsReceiptsRetrieveByRequisitionIdApiArg = {
  requisitionId: number;
};
export type LabsRequisitionsReceiptsCreateByRequisitionIdApiResponse =
  /** status 201  */ GoodsReceiptSerializersGoodsReceiptDetailResponseRead;
export type LabsRequisitionsReceiptsCreateByRequisitionIdApiArg = {
  requisitionId: number;
  goodsReceiptInput: GoodsReceiptInput;
};
export type LabsRequisitionsReceiptsRetrieveByRequisitionIdReceiptIdApiResponse =
  /** status 200  */ GoodsReceiptSerializersGoodsReceiptDetailResponseRead;
export type LabsRequisitionsReceiptsRetrieveByRequisitionIdReceiptIdApiArg = {
  receiptId: number;
  requisitionId: number;
};
export type LabsRequisitionsReceiptsActionsVoidCreateByRequisitionIdReceiptIdApiResponse =
  /** status 200  */ GoodsReceiptSerializersGoodsReceiptDetailResponseRead;
export type LabsRequisitionsReceiptsActionsVoidCreateByRequisitionIdReceiptIdApiArg =
  {
    receiptId: number;
    requisitionId: number;
    requisitionVoidInput: RequisitionVoidInput;
  };
export type LabsRequisitionsReceiptsRecordRetrieveByRequisitionIdReceiptIdApiResponse =
  /** status 200 Bilingual goods-receipt record for signature; every page shows the record fingerprint */ Blob;
export type LabsRequisitionsReceiptsRecordRetrieveByRequisitionIdReceiptIdApiArg =
  {
    receiptId: number;
    requisitionId: number;
  };
export type LabsRequisitionsRequestFormRetrieveByRequisitionIdApiResponse =
  /** status 200 Bilingual requisition form to send to company procurement */ Blob;
export type LabsRequisitionsRequestFormRetrieveByRequisitionIdApiArg = {
  requisitionId: number;
};
export type LabsRequisitionsTransactionsRetrieveByRequisitionIdApiResponse =
  /** status 200  */ RequisitionTransactionListSerializersRequisitionTransactionPaginatedResponseRead;
export type LabsRequisitionsTransactionsRetrieveByRequisitionIdApiArg = {
  page?: number;
  pageSize?: number;
  requisitionId: number;
};
export type LabsRequisitionsTransactionsCreateByRequisitionIdApiResponse =
  /** status 201  */ RequisitionTransactionSerializersRequisitionTransactionDetailResponseRead;
export type LabsRequisitionsTransactionsCreateByRequisitionIdApiArg = {
  requisitionId: number;
  requisitionTransactionWrite: RequisitionTransactionWrite;
};
export type LabsRequisitionsSourcePeopleRetrieveApiResponse =
  /** status 200  */ RequisitionSourcePeopleSummarySerializersUserReferenceListResponseRead;
export type LabsRequisitionsSourcePeopleRetrieveApiArg = {
  /** Name, username or email. */
  q?: string;
};
export type LabsRequisitionsSourceUnitsRetrieveApiResponse =
  /** status 200  */ RequisitionSourceUnitOptionsSerializersSourceUnitOptionListResponseRead;
export type LabsRequisitionsSourceUnitsRetrieveApiArg = void;
export type LabsRequisitionsSummaryRetrieveApiResponse =
  /** status 200  */ RequisitionRegisterSummarySerializersRequisitionRegisterSummaryDetailResponseRead;
export type LabsRequisitionsSummaryRetrieveApiArg = {
  /** Inclusive lower bound, YYYY-MM-DD: only requisitions needed on or after this day. */
  neededByDateGte?: string;
  /** Exclusive upper bound, YYYY-MM-DD: only requisitions needed before this day. Requisitions without a needed-by date are left out when either bound is set. */
  neededByDateLt?: string;
  /** Number (RQN-000042), supplier, company request or PO number, notes or a line description. */
  q?: string;
  /** Inclusive lower bound, YYYY-MM-DD: only requisitions requested on or after this day. */
  requestDateGte?: string;
  /** Exclusive upper bound, YYYY-MM-DD: only requisitions requested before this day. To include 2–8 Dec, send request_date_gte=2026-12-02 and request_date_lt=2026-12-09. */
  requestDateLt?: string;
  /** true: only requisitions the caller was invited to collaborate on.
    
    * `true` - true
    * `false` - false */
  sharedWithMe?: "true" | "false";
  /** Only internal transfers from this department. */
  sourceDepartment?: number;
  /** Only internal transfers from this group. */
  sourceGroup?: number;
  /** Only internal transfers from this Lab Mango user. */
  sourceUser?: number;
};
export type LabsResourceMappingsRetrieveApiResponse =
  /** status 200  */ BenchMappingListResponseRead;
export type LabsResourceMappingsRetrieveApiArg = {
  benchId?: number;
  /** Benches with at least one unit of this equipment category. */
  equipmentCategoryId?: number;
  page?: number;
  pageSize?: number;
  /** Matches the SKU or name of the bench, its station, its room or a unit placed on it. */
  q?: string;
  roomId?: number;
  /** needs_placement: no station in a room. needs_equipment: placed, no units. fully_mapped: both.
    
    * `fully_mapped` - Fully mapped
    * `needs_equipment` - Needs equipment
    * `needs_placement` - Needs placement */
  state?: "fully_mapped" | "needs_equipment" | "needs_placement";
  stationId?: number;
};
export type LabsResourcesLookupRetrieveApiResponse =
  /** status 200  */ ResourceLookupSerializersResourceLookupMatchListResponseRead;
export type LabsResourcesLookupRetrieveApiArg = {
  limit?: number;
  /** Name, UID, SKU or equipment LOG label. */
  q: string;
  /** Comma-separated: room, station, bench, equipment, license. Default: every type you may read. */
  types?: string;
};
export type LabsResourcesUidAuditsRetrieveByUidApiResponse =
  /** status 200  */ ResourceAuditListByUidSerializersResourceAuditItemPaginatedResponseRead;
export type LabsResourcesUidAuditsRetrieveByUidApiArg = {
  page?: number;
  pageSize?: number;
  uid: string;
};
export type LabsResourcesUidAuditsCreateByUidApiResponse =
  /** status 201  */ ResourceAuditItemByUidSerializersResourceAuditItemDetailResponseRead;
export type LabsResourcesUidAuditsCreateByUidApiArg = {
  /** Optional replay key, 1 to 128 characters (UUID recommended), scoped to the actor. Same key and body returns the stored record with Idempotency-Replayed: true; same key with a different body returns 422 idempotency_key_reuse. */
  "Idempotency-Key"?: string;
  uid: string;
  recordResourceAuditRequest: RecordResourceAuditRequest;
};
export type LabsRoomsRetrieveApiResponse =
  /** status 200  */ RoomListSerializersRoomPaginatedResponseRead;
export type LabsRoomsRetrieveApiArg = {
  /** Comma-separated values; OR within this filter. */
  accessPolicy?: string;
  /** Comma-separated values; OR within this filter. */
  activityStatus?: string;
  /** Comma-separated values; OR within this filter. */
  buildingId?: string;
  /** Comma-separated values; OR within this filter. */
  cityId?: string;
  /** Comma-separated values; OR within this filter. */
  condition?: string;
  /** Comma-separated values; OR within this filter. */
  countryId?: string;
  /** Created at or after this instant (included). */
  createdAtGte?: string;
  /** Created before this instant (excluded). */
  createdAtLt?: string;
  /** Comma-separated values; OR within this filter. */
  groupId?: string;
  /** Comma-separated values; OR within this filter. */
  id?: string;
  /** Comma-separated values; OR within this filter. */
  lifecycleStatus?: string;
  ordering?: string;
  /** Comma-separated values; OR within this filter. */
  ownerId?: string;
  page?: number;
  pageSize?: number;
  q?: string;
};
export type LabsRoomsCreateApiResponse =
  /** status 201  */ RoomCreateSerializersRoomDetailResponseRead;
export type LabsRoomsCreateApiArg = {
  roomCreate: RoomCreate;
};
export type LabsRoomsMappingRetrieveByResourceIdApiResponse =
  /** status 200  */ ResourceMappingResponseRead;
export type LabsRoomsMappingRetrieveByResourceIdApiArg = {
  benchesCursor?: string;
  equipmentCursor?: string;
  licenseAssignmentsCursor?: string;
  licensesCursor?: string;
  pageSize?: number;
  resourceId: number;
  roomSlotsCursor?: string;
  roomsCursor?: string;
  stationSlotsCursor?: string;
  stationsCursor?: string;
};
export type LabsRoomsRetrieveByRoomIdApiResponse =
  /** status 200  */ RoomDetailSerializersRoomDetailResponseRead;
export type LabsRoomsRetrieveByRoomIdApiArg = {
  roomId: number;
};
export type LabsRoomsUpdateByRoomIdApiResponse =
  /** status 200  */ RoomReplaceSerializersRoomDetailResponseRead;
export type LabsRoomsUpdateByRoomIdApiArg = {
  roomId: number;
  roomUpdate: RoomUpdate;
};
export type LabsRoomsPartialUpdateByRoomIdApiResponse =
  /** status 200  */ RoomUpdateSerializersRoomDetailResponseRead;
export type LabsRoomsPartialUpdateByRoomIdApiArg = {
  roomId: number;
  patchedRoomUpdate: PatchedRoomUpdate;
};
export type LabsRoomsDestroyByRoomIdApiResponse = unknown;
export type LabsRoomsDestroyByRoomIdApiArg = {
  roomId: number;
};
export type LabsRoomsActionsChangeLifecycleCreateByRoomIdApiResponse =
  /** status 200  */ RoomLifecycleChangeSerializersRoomDetailResponseRead;
export type LabsRoomsActionsChangeLifecycleCreateByRoomIdApiArg = {
  roomId: number;
  roomLifecycleWrite: RoomLifecycleWrite;
};
export type LabsRoomsActionsForceDeleteCreateByRoomIdApiResponse =
  /** status 200  */ RoomForceDeletedSerializersRoomForceDeleteResultDetailResponseRead;
export type LabsRoomsActionsForceDeleteCreateByRoomIdApiArg = {
  roomId: number;
  roomForceDelete: RoomForceDelete;
};
export type LabsRoomsActionsGenerateSlotsCreateByRoomIdApiResponse =
  /** status 200  */ RoomSlotGenerateSerializersRoomSlotPaginatedResponseRead;
export type LabsRoomsActionsGenerateSlotsCreateByRoomIdApiArg = {
  roomId: number;
};
export type LabsRoomsActionsPlaceSlotsCreateByRoomIdApiResponse =
  /** status 200  */ RoomSlotPlaceSerializersRoomSlotListResponseRead;
export type LabsRoomsActionsPlaceSlotsCreateByRoomIdApiArg = {
  roomId: number;
  roomSlotPlace: RoomSlotPlace;
};
export type LabsRoomsDcimContainmentZonesCreateByRoomIdApiResponse =
  /** status 201  */ DcimContainmentZoneCreateSerializersDcimContainmentZoneDetailResponseRead;
export type LabsRoomsDcimContainmentZonesCreateByRoomIdApiArg = {
  roomId: number;
  dcimContainmentZoneCreate: DcimContainmentZoneCreate;
};
export type LabsRoomsDcimLinksCreateByRoomIdApiResponse =
  /** status 201  */ DcimLinkCreateSerializersDcimLinkDetailResponseRead;
export type LabsRoomsDcimLinksCreateByRoomIdApiArg = {
  roomId: number;
  dcimLinkCreate: DcimLinkCreate;
};
export type LabsRoomsDcimNodesCreateByRoomIdApiResponse =
  /** status 201  */ DcimNodeCreateSerializersDcimNodeDetailResponseRead;
export type LabsRoomsDcimNodesCreateByRoomIdApiArg = {
  roomId: number;
  dcimNodeCreate: DcimNodeCreate;
};
export type LabsRoomsDcimTopologyRetrieveByRoomIdApiResponse =
  /** status 200  */ RoomDcimTopologySerializersRoomDcimTopologyDetailResponseRead;
export type LabsRoomsDcimTopologyRetrieveByRoomIdApiArg = {
  roomId: number;
};
export type LabsRoomsDcimTopologyActionsBootstrapCreateByRoomIdApiResponse =
  /** status 200  */ RoomDcimTopologyBootstrapSerializersRoomDcimTopologyDetailResponseRead;
export type LabsRoomsDcimTopologyActionsBootstrapCreateByRoomIdApiArg = {
  roomId: number;
  bootstrapRoomTopology: BootstrapRoomTopology;
};
export type LabsRoomsExpensesRetrieveByRoomIdApiResponse =
  /** status 200  */ RoomExpenseListSerializersExpensePaginatedResponseRead;
export type LabsRoomsExpensesRetrieveByRoomIdApiArg = {
  /** * `one_time` - One-time
   * `monthly` - Monthly
   * `quarterly` - Quarterly
   * `annual` - Annual */
  billingPeriod?: "one_time" | "monthly" | "quarterly" | "annual";
  /** * `rent` - Rent
   * `utilities` - Utilities
   * `maintenance` - Maintenance
   * `calibration` - Calibration
   * `repair` - Repair
   * `service_contract` - Service contract
   * `license_fee` - License fee
   * `insurance` - Insurance
   * `other` - Other */
  expenseType?:
    | "rent"
    | "utilities"
    | "maintenance"
    | "calibration"
    | "repair"
    | "service_contract"
    | "license_fee"
    | "insurance"
    | "other";
  page?: number;
  pageSize?: number;
  roomId: number;
};
export type LabsRoomsExpensesCreateByRoomIdApiResponse =
  /** status 201  */ RoomExpenseSerializersExpenseDetailResponseRead;
export type LabsRoomsExpensesCreateByRoomIdApiArg = {
  roomId: number;
  expenseWrite: ExpenseWrite;
};
export type LabsRoomsExpensesReportRetrieveByRoomIdApiResponse =
  /** status 200  */ RoomFinancialReportSerializersFinancialReportResponseDetailResponseRead;
export type LabsRoomsExpensesReportRetrieveByRoomIdApiArg = {
  billingPeriod?: string;
  /** ISO 4217 code; defaults to the default currency. */
  currency?: string;
  expenseType?: string;
  resourceId?: number;
  /** * `room` - Room
   * `station` - Station
   * `bench` - Bench
   * `equipment` - Equipment
   * `license` - License */
  resourceKind?: "room" | "station" | "bench" | "equipment" | "license";
  pathRoomId: number;
  queryRoomId?: number;
  /** Inclusive lower bound, YYYY-MM-DD: only expenses whose start_date is on or after this day. */
  startDateGte?: string;
  /** Exclusive upper bound, YYYY-MM-DD: only expenses whose start_date is before this day. For all of 2026, send start_date_gte=2026-01-01 and start_date_lt=2027-01-01. */
  startDateLt?: string;
  status?: string;
};
export type LabsRoomsHistoryRetrieveByRoomIdApiResponse =
  /** status 200  */ RoomHistorySerializersRoomStatusRecordPaginatedResponseRead;
export type LabsRoomsHistoryRetrieveByRoomIdApiArg = {
  page?: number;
  pageSize?: number;
  roomId: number;
};
export type LabsRoomsImageRetrieveByRoomIdApiResponse =
  /** status 200  */ ResourceImageResourceImagesResourceImageDetailResponseRead;
export type LabsRoomsImageRetrieveByRoomIdApiArg = {
  roomId: number;
};
export type LabsRoomsImageUpdateByRoomIdApiResponse =
  /** status 200  */ ResourceImageResourceImagesResourceImageDetailResponseRead;
export type LabsRoomsImageUpdateByRoomIdApiArg = {
  roomId: number;
  resourceImageUpload: ResourceImageUpload;
};
export type LabsRoomsImageDestroyByRoomIdApiResponse = unknown;
export type LabsRoomsImageDestroyByRoomIdApiArg = {
  roomId: number;
};
export type LabsRoomsObservationsRetrieveByRoomIdApiResponse =
  /** status 200  */ RoomObservationListSerializersRoomObservationPaginatedResponseRead;
export type LabsRoomsObservationsRetrieveByRoomIdApiArg = {
  page?: number;
  pageSize?: number;
  roomId: number;
};
export type LabsRoomsObservationsCreateByRoomIdApiResponse =
  /** status 201  */ RoomObservationCreateSerializersRoomObservationDetailResponseRead;
export type LabsRoomsObservationsCreateByRoomIdApiArg = {
  roomId: number;
  roomObservationWrite: RoomObservationWrite;
};
export type LabsRoomsPlacementReviewRetrieveByRoomIdApiResponse =
  /** status 200  */ RoomPlacementReviewSerializersRoomPlacementReviewDetailResponseRead;
export type LabsRoomsPlacementReviewRetrieveByRoomIdApiArg = {
  orientationDegrees?: number;
  roomId: number;
  slotId?: number;
  stationId?: number;
};
export type LabsRoomsSlotsRetrieveByRoomIdApiResponse =
  /** status 200  */ RoomSlotListSerializersRoomSlotPaginatedResponseRead;
export type LabsRoomsSlotsRetrieveByRoomIdApiArg = {
  page?: number;
  pageSize?: number;
  roomId: number;
};
export type LabsRoomsSlotsActionsReleaseCreateByRoomIdSlotIdApiResponse =
  /** status 200  */ RoomSlotReleaseSerializersRoomSlotDetailResponseRead;
export type LabsRoomsSlotsActionsReleaseCreateByRoomIdSlotIdApiArg = {
  roomId: number;
  slotId: number;
};
export type LabsRoomsSlotsActionsReserveCreateByRoomIdSlotIdApiResponse =
  /** status 200  */ RoomSlotReserveSerializersRoomSlotDetailResponseRead;
export type LabsRoomsSlotsActionsReserveCreateByRoomIdSlotIdApiArg = {
  roomId: number;
  slotId: number;
  roomSlotReserve: RoomSlotReserve;
};
export type LabsRoomsFiltersRetrieveApiResponse =
  /** status 200  */ RoomFiltersFilteringFilterMetadataDetailResponse;
export type LabsRoomsFiltersRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsRoomsOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsRoomsOptionsRetrieveApiArg = {
  buildingId?: number;
  cityId?: number;
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsRoomsStatusSummaryRetrieveApiResponse =
  /** status 200  */ RoomStatusSummaryDataSerializersRoomStatusSummaryDetailResponse;
export type LabsRoomsStatusSummaryRetrieveApiArg = void;
export type LabsServiceRecordsRetrieveApiResponse =
  /** status 200  */ ServiceRecordListSerializersServiceRecordPaginatedResponseRead;
export type LabsServiceRecordsRetrieveApiArg = {
  /** * `calibration` - Calibration
   * `inspection` - Inspection
   * `maintenance` - Maintenance
   * `safety_test` - Safety test */
  kind?: "calibration" | "inspection" | "maintenance" | "safety_test";
  page?: number;
  pageSize?: number;
  resourceId?: number;
  /** * `room` - room
   * `station` - station
   * `bench` - bench
   * `equipment` - equipment */
  resourceType?: "room" | "station" | "bench" | "equipment";
  /** * `pass` - Pass
   * `fail` - Fail
   * `adjusted` - Adjusted
   * `unknown` - Not recorded */
  result?: "pass" | "fail" | "adjusted" | "unknown";
};
export type LabsServiceRecordsCreateApiResponse =
  /** status 201  */ ServiceRecordCreateSerializersServiceRecordDetailResponseRead;
export type LabsServiceRecordsCreateApiArg = {
  serviceRecordCreate: ServiceRecordCreate;
};
export type LabsServiceRecordsRetrieveByServiceRecordIdApiResponse =
  /** status 200  */ ServiceRecordDetailSerializersServiceRecordDetailResponseRead;
export type LabsServiceRecordsRetrieveByServiceRecordIdApiArg = {
  serviceRecordId: number;
};
export type LabsServiceRecordsActionsAttachCertificateCreateByServiceRecordIdApiResponse =
  /** status 200  */ ServiceRecordCertificateAttachSerializersServiceRecordDetailResponseRead;
export type LabsServiceRecordsActionsAttachCertificateCreateByServiceRecordIdApiArg =
  {
    serviceRecordId: number;
    serviceRecordCertificateUpload: ServiceRecordCertificateUpload;
  };
export type ServiceRecordCertificateDownloadApiResponse =
  /** status 200 The certificate file, as an attachment */ Blob;
export type ServiceRecordCertificateDownloadApiArg = {
  serviceRecordId: number;
};
export type LabsServiceRecordsDueRetrieveApiResponse =
  /** status 200  */ ServiceRecordDueListSerializersServiceRecordPaginatedResponseRead;
export type LabsServiceRecordsDueRetrieveApiArg = {
  /** * `overdue` - overdue
   * `due_soon` - due_soon */
  dueState?: "overdue" | "due_soon";
  /** * `calibration` - Calibration
   * `inspection` - Inspection
   * `maintenance` - Maintenance
   * `safety_test` - Safety test */
  kind?: "calibration" | "inspection" | "maintenance" | "safety_test";
  page?: number;
  pageSize?: number;
  /** Keep resources whose SKU or name contains this text. */
  q?: string;
  /** * `room` - room
   * `station` - station
   * `bench` - bench
   * `equipment` - equipment */
  resourceType?: "room" | "station" | "bench" | "equipment";
  /** Include records due within this many days (overdue ones are always included). */
  withinDays?: number;
};
export type LabsStationTypesRetrieveApiResponse =
  /** status 200  */ StationTypeListSerializersStationTypePaginatedResponseRead;
export type LabsStationTypesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsStationTypesCreateApiResponse =
  /** status 201  */ StationTypeCreateSerializersStationTypeDetailResponseRead;
export type LabsStationTypesCreateApiArg = {
  stationTypeWrite: StationTypeWrite;
};
export type LabsStationTypesVisualModelRetrieveByIdApiResponse =
  /** status 200  */ VisualModelSelectionSerializersSelectionDetailResponse;
export type LabsStationTypesVisualModelRetrieveByIdApiArg = {
  id: number;
};
export type LabsStationTypesVisualModelUpdateByIdApiResponse =
  /** status 200  */ VisualModelSelectionSerializersSelectionDetailResponse;
export type LabsStationTypesVisualModelUpdateByIdApiArg = {
  id: number;
  selectionWrite: SelectionWrite;
};
export type LabsStationTypesRetrieveByTypeIdApiResponse =
  /** status 200  */ StationTypeDetailSerializersStationTypeDetailResponseRead;
export type LabsStationTypesRetrieveByTypeIdApiArg = {
  typeId: number;
};
export type LabsStationTypesPartialUpdateByTypeIdApiResponse =
  /** status 200  */ StationTypeUpdateSerializersStationTypeDetailResponseRead;
export type LabsStationTypesPartialUpdateByTypeIdApiArg = {
  typeId: number;
  patchedStationTypeWrite: PatchedStationTypeWrite;
};
export type LabsStationTypesDestroyByTypeIdApiResponse = unknown;
export type LabsStationTypesDestroyByTypeIdApiArg = {
  typeId: number;
};
export type LabsStationTypesOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsStationTypesOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type LabsStationsRetrieveApiResponse =
  /** status 200  */ StationListSerializersStationPaginatedResponseRead;
export type LabsStationsRetrieveApiArg = {
  /** Comma-separated values; OR within this filter. */
  accessPolicy?: string;
  /** Comma-separated values; OR within this filter. */
  activityStatus?: string;
  /** Comma-separated values; OR within this filter. */
  condition?: string;
  /** Created at or after this instant (included). */
  createdAtGte?: string;
  /** Created before this instant (excluded). */
  createdAtLt?: string;
  /** Comma-separated values; OR within this filter. */
  groupId?: string;
  /** Comma-separated values; OR within this filter. */
  id?: string;
  /** Comma-separated values; OR within this filter. */
  lifecycleStatus?: string;
  ordering?: string;
  /** Comma-separated values; OR within this filter. */
  ownerId?: string;
  page?: number;
  pageSize?: number;
  q?: string;
  /** Comma-separated values; OR within this filter. */
  roomId?: string;
  /** Comma-separated values; OR within this filter. */
  typeId?: string;
};
export type LabsStationsCreateApiResponse =
  /** status 201  */ StationCreateSerializersStationDetailResponseRead;
export type LabsStationsCreateApiArg = {
  stationCreate: StationCreate;
};
export type LabsStationsVisualModelRetrieveByIdApiResponse =
  /** status 200  */ VisualModelSelectionSerializersSelectionDetailResponse;
export type LabsStationsVisualModelRetrieveByIdApiArg = {
  id: number;
};
export type LabsStationsVisualModelUpdateByIdApiResponse =
  /** status 200  */ VisualModelSelectionSerializersSelectionDetailResponse;
export type LabsStationsVisualModelUpdateByIdApiArg = {
  id: number;
  selectionWrite: SelectionWrite;
};
export type LabsStationsMappingRetrieveByResourceIdApiResponse =
  /** status 200  */ ResourceMappingResponseRead;
export type LabsStationsMappingRetrieveByResourceIdApiArg = {
  benchesCursor?: string;
  equipmentCursor?: string;
  licenseAssignmentsCursor?: string;
  licensesCursor?: string;
  pageSize?: number;
  resourceId: number;
  roomSlotsCursor?: string;
  roomsCursor?: string;
  stationSlotsCursor?: string;
  stationsCursor?: string;
};
export type LabsStationsRetrieveByStationIdApiResponse =
  /** status 200  */ StationDetailSerializersStationDetailResponseRead;
export type LabsStationsRetrieveByStationIdApiArg = {
  stationId: number;
};
export type LabsStationsUpdateByStationIdApiResponse =
  /** status 200  */ StationReplaceSerializersStationDetailResponseRead;
export type LabsStationsUpdateByStationIdApiArg = {
  stationId: number;
  stationUpdate: StationUpdate;
};
export type LabsStationsPartialUpdateByStationIdApiResponse =
  /** status 200  */ StationUpdateSerializersStationDetailResponseRead;
export type LabsStationsPartialUpdateByStationIdApiArg = {
  stationId: number;
  patchedStationUpdate: PatchedStationUpdate;
};
export type LabsStationsDestroyByStationIdApiResponse = unknown;
export type LabsStationsDestroyByStationIdApiArg = {
  stationId: number;
};
export type LabsStationsActionsChangeLifecycleCreateByStationIdApiResponse =
  /** status 200  */ StationLifecycleChangeSerializersStationDetailResponseRead;
export type LabsStationsActionsChangeLifecycleCreateByStationIdApiArg = {
  stationId: number;
  stationLifecycleWrite: StationLifecycleWrite;
};
export type LabsStationsActionsForceDeleteCreateByStationIdApiResponse =
  /** status 200  */ StationForceDeletedSerializersStationForceDeleteResultDetailResponseRead;
export type LabsStationsActionsForceDeleteCreateByStationIdApiArg = {
  stationId: number;
  stationForceDelete: StationForceDelete;
};
export type LabsStationsActionsPlaceCreateByStationIdApiResponse =
  /** status 200  */ StationPlaceActionSerializersStationDetailResponseRead;
export type LabsStationsActionsPlaceCreateByStationIdApiArg = {
  stationId: number;
  stationPlacement: StationPlacement;
};
export type LabsStationsActionsPlacePartialUpdateByStationIdApiResponse =
  /** status 200  */ StationPlacementSerializersStationDetailResponseRead;
export type LabsStationsActionsPlacePartialUpdateByStationIdApiArg = {
  stationId: number;
  patchedStationPlacement: PatchedStationPlacement;
};
export type LabsStationsHistoryRetrieveByStationIdApiResponse =
  /** status 200  */ StationHistorySerializersStationStatusRecordPaginatedResponseRead;
export type LabsStationsHistoryRetrieveByStationIdApiArg = {
  page?: number;
  pageSize?: number;
  stationId: number;
};
export type LabsStationsImageRetrieveByStationIdApiResponse =
  /** status 200  */ ResourceImageResourceImagesResourceImageDetailResponseRead;
export type LabsStationsImageRetrieveByStationIdApiArg = {
  stationId: number;
};
export type LabsStationsImageUpdateByStationIdApiResponse =
  /** status 200  */ ResourceImageResourceImagesResourceImageDetailResponseRead;
export type LabsStationsImageUpdateByStationIdApiArg = {
  stationId: number;
  resourceImageUpload: ResourceImageUpload;
};
export type LabsStationsImageDestroyByStationIdApiResponse = unknown;
export type LabsStationsImageDestroyByStationIdApiArg = {
  stationId: number;
};
export type LabsStationsSlotsRetrieveByStationIdApiResponse =
  /** status 200  */ StationSlotListSerializersStationSlotPaginatedResponseRead;
export type LabsStationsSlotsRetrieveByStationIdApiArg = {
  page?: number;
  pageSize?: number;
  stationId: number;
};
export type LabsStationsSlotsCreateByStationIdApiResponse =
  /** status 201  */ StationSlotCreateSerializersStationSlotDetailResponseRead;
export type LabsStationsSlotsCreateByStationIdApiArg = {
  stationId: number;
  stationSlotCreate: StationSlotCreate;
};
export type LabsStationsSlotsRetrieveByStationIdSlotIdApiResponse =
  /** status 200  */ StationSlotDetailSerializersStationSlotDetailResponseRead;
export type LabsStationsSlotsRetrieveByStationIdSlotIdApiArg = {
  slotId: number;
  stationId: number;
};
export type LabsStationsSlotsUpdateByStationIdSlotIdApiResponse =
  /** status 200  */ StationSlotReplaceSerializersStationSlotDetailResponseRead;
export type LabsStationsSlotsUpdateByStationIdSlotIdApiArg = {
  slotId: number;
  stationId: number;
  stationSlotUpdate: StationSlotUpdate;
};
export type LabsStationsSlotsPartialUpdateByStationIdSlotIdApiResponse =
  /** status 200  */ StationSlotUpdateSerializersStationSlotDetailResponseRead;
export type LabsStationsSlotsPartialUpdateByStationIdSlotIdApiArg = {
  slotId: number;
  stationId: number;
  patchedStationSlotUpdate: PatchedStationSlotUpdate;
};
export type LabsStationsSlotsDestroyByStationIdSlotIdApiResponse = unknown;
export type LabsStationsSlotsDestroyByStationIdSlotIdApiArg = {
  slotId: number;
  stationId: number;
};
export type LabsStationsStorageLayoutRetrieveByStationIdApiResponse =
  /** status 200  */ StationStorageLayoutReadStorageLayoutStationStorageLayoutDetailResponseRead;
export type LabsStationsStorageLayoutRetrieveByStationIdApiArg = {
  stationId: number;
};
export type LabsStationsStorageLayoutUpdateByStationIdApiResponse =
  /** status 200  */ StationStorageLayoutSaveStorageLayoutStationStorageLayoutDetailResponseRead;
export type LabsStationsStorageLayoutUpdateByStationIdApiArg = {
  stationId: number;
  storageLayoutWrite: StorageLayoutWrite;
};
export type LabsStationsFiltersRetrieveApiResponse =
  /** status 200  */ StationFiltersFilteringFilterMetadataDetailResponse;
export type LabsStationsFiltersRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsStationsOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type LabsStationsOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
  roomId?: number;
  stationTypeId?: number;
};
export type LabsStationsReferenceDataRetrieveApiResponse =
  /** status 200  */ StationReferenceDataSerializersStationReferenceDataDetailResponseRead;
export type LabsStationsReferenceDataRetrieveApiArg = void;
export type LabsStationsStatusSummaryRetrieveApiResponse =
  /** status 200  */ StationStatusSummaryDataSerializersStationStatusSummaryDetailResponse;
export type LabsStationsStatusSummaryRetrieveApiArg = void;
export type LabsTelemetryChannelsRetrieveByChannelIdApiResponse =
  /** status 200  */ TelemetryChannelDetailSerializersChannelDetailResponseRead;
export type LabsTelemetryChannelsRetrieveByChannelIdApiArg = {
  channelId: number;
};
export type LabsTelemetryChannelsPartialUpdateByChannelIdApiResponse =
  /** status 200  */ TelemetryChannelUpdateSerializersChannelDetailResponseRead;
export type LabsTelemetryChannelsPartialUpdateByChannelIdApiArg = {
  channelId: number;
  patchedChannelUpdate: PatchedChannelUpdate;
};
export type LabsTelemetryChannelsActionsBindTargetCreateByChannelIdApiResponse =
  /** status 200  */ TelemetryChannelBindTargetSerializersChannelDetailResponseRead;
export type LabsTelemetryChannelsActionsBindTargetCreateByChannelIdApiArg = {
  channelId: number;
  bindTarget: BindTarget;
};
export type LabsTelemetryChannelsActionsUnbindCreateByChannelIdApiResponse =
  /** status 200  */ TelemetryChannelUnbindSerializersChannelDetailResponseRead;
export type LabsTelemetryChannelsActionsUnbindCreateByChannelIdApiArg = {
  channelId: number;
};
export type LabsTelemetryDeviceProfilesRetrieveApiResponse =
  /** status 200  */ TelemetryDeviceProfileListSerializersDeviceProfilePaginatedResponseRead;
export type LabsTelemetryDeviceProfilesRetrieveApiArg = {
  key?: string;
  page?: number;
  pageSize?: number;
  /** * `modbus` - Modbus */
  protocol?: "modbus";
  /** Free-text search in key, manufacturer and model. */
  q?: string;
  /** * `draft` - Draft
   * `approved` - Approved */
  status?: "draft" | "approved";
};
export type LabsTelemetryDeviceProfilesCreateApiResponse =
  /** status 201  */ TelemetryDeviceProfileCreateSerializersDeviceProfileDetailResponseRead;
export type LabsTelemetryDeviceProfilesCreateApiArg = {
  deviceProfileCreate: DeviceProfileCreate;
};
export type LabsTelemetryDeviceProfilesRetrieveByProfileIdApiResponse =
  /** status 200  */ TelemetryDeviceProfileDetailSerializersDeviceProfileDetailResponseRead;
export type LabsTelemetryDeviceProfilesRetrieveByProfileIdApiArg = {
  profileId: number;
};
export type LabsTelemetryDeviceProfilesActionsApproveCreateByProfileIdApiResponse =
  /** status 200  */ TelemetryDeviceProfileApproveSerializersDeviceProfileDetailResponseRead;
export type LabsTelemetryDeviceProfilesActionsApproveCreateByProfileIdApiArg = {
  profileId: number;
};
export type LabsTelemetryDevicesRetrieveApiResponse =
  /** status 200  */ TelemetryDeviceListSerializersDevicePaginatedResponseRead;
export type LabsTelemetryDevicesRetrieveApiArg = {
  /** * `room_host` - Room gateway
   * `station_pc` - Station gateway
   * `equipment_agent` - Equipment self-reporting agent
   * `modbus_tcp` - Modbus TCP endpoint */
  kind?: "room_host" | "station_pc" | "equipment_agent" | "modbus_tcp";
  page?: number;
  pageSize?: number;
  /** Free-text search: UID, model, asset, IP address. */
  q?: string;
  /** * `gateway` - Gateway
   * `source` - Source */
  role?: "gateway" | "source";
  /** Installed in, or covering, this room. */
  roomId?: number;
  /** * `discovered` - Discovered
   * `claimed` - Claimed
   * `retired` - Retired */
  state?: "discovered" | "claimed" | "retired";
};
export type LabsTelemetryDevicesRetrieveByDeviceIdApiResponse =
  /** status 200  */ TelemetryDeviceDetailSerializersDeviceDetailDetailResponseRead;
export type LabsTelemetryDevicesRetrieveByDeviceIdApiArg = {
  deviceId: number;
};
export type LabsTelemetryDevicesActionsClaimCreateByDeviceIdApiResponse =
  /** status 200  */ TelemetryDeviceClaimSerializersDeviceDetailDetailResponseRead;
export type LabsTelemetryDevicesActionsClaimCreateByDeviceIdApiArg = {
  deviceId: number;
  sourceClaim: SourceClaim;
};
export type LabsTelemetryDevicesActionsRetireCreateByDeviceIdApiResponse =
  /** status 200  */ TelemetryDeviceRetireSerializersDeviceDetailDetailResponseRead;
export type LabsTelemetryDevicesActionsRetireCreateByDeviceIdApiArg = {
  deviceId: number;
};
export type LabsTelemetryGatewaysCreateApiResponse =
  /** status 201  */ TelemetryGatewayCreateSerializersDeviceDetailDetailResponseRead;
export type LabsTelemetryGatewaysCreateApiArg = {
  gatewayCreate: GatewayCreate;
};
export type LabsTelemetryGatewaysPartialUpdateByDeviceIdApiResponse =
  /** status 200  */ TelemetryGatewayUpdateSerializersDeviceDetailDetailResponseRead;
export type LabsTelemetryGatewaysPartialUpdateByDeviceIdApiArg = {
  deviceId: number;
  patchedGatewayUpdate: PatchedGatewayUpdate;
};
export type LabsTelemetryGatewaysActionsBindScopeCreateByDeviceIdApiResponse =
  /** status 200  */ TelemetryGatewayBindScopeSerializersScopeBindingDetailResponse;
export type LabsTelemetryGatewaysActionsBindScopeCreateByDeviceIdApiArg = {
  deviceId: number;
  bindTarget: BindTarget;
};
export type LabsTelemetryMetricsRetrieveApiResponse =
  /** status 200  */ TelemetryMetricListSerializersMetricPaginatedResponseRead;
export type LabsTelemetryMetricsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsTelemetryRoomsSceneRetrieveByRoomIdApiResponse =
  /** status 200  */ TelemetryRoomSceneSerializersSceneDetailResponseRead;
export type LabsTelemetryRoomsSceneRetrieveByRoomIdApiArg = {
  roomId: number;
};
export type LabsTelemetrySourcesCreateApiResponse =
  /** status 201  */ TelemetrySourceCreateSerializersDeviceDetailDetailResponseRead;
export type LabsTelemetrySourcesCreateApiArg = {
  sourceCreate: SourceCreate;
};
export type LabsTelemetrySourcesPartialUpdateByDeviceIdApiResponse =
  /** status 200  */ TelemetrySourceUpdateSerializersDeviceDetailDetailResponseRead;
export type LabsTelemetrySourcesPartialUpdateByDeviceIdApiArg = {
  deviceId: number;
  patchedSourceUpdate: PatchedSourceUpdate;
};
export type LabsTelemetrySourcesActionsBindTargetCreateByDeviceIdApiResponse =
  /** status 200  */ TelemetrySourceBindTargetSerializersDeviceDetailDetailResponseRead;
export type LabsTelemetrySourcesActionsBindTargetCreateByDeviceIdApiArg = {
  deviceId: number;
  bindTarget: BindTarget;
};
export type LabsTelemetrySourcesActionsRequestScanCreateByDeviceIdApiResponse =
  /** status 200  */ TelemetrySourceRequestScanSerializersDeviceDetailDetailResponseRead;
export type LabsTelemetrySourcesActionsRequestScanCreateByDeviceIdApiArg = {
  deviceId: number;
};
export type LabsTelemetrySourcesChannelsRetrieveByDeviceIdApiResponse =
  /** status 200  */ TelemetrySourceChannelListSerializersChannelPaginatedResponseRead;
export type LabsTelemetrySourcesChannelsRetrieveByDeviceIdApiArg = {
  deviceId: number;
  page?: number;
  pageSize?: number;
};
export type LabsTelemetrySourcesChannelsCreateByDeviceIdApiResponse =
  /** status 201  */ TelemetrySourceChannelsFromProfileSerializersDeviceDetailDetailResponseRead;
export type LabsTelemetrySourcesChannelsCreateByDeviceIdApiArg = {
  deviceId: number;
  channelsFromProfile: ChannelsFromProfile;
};
export type LabsTelemetryTargetsRetrieveByTargetTypeResourceIdApiResponse =
  /** status 200  */ TelemetryTargetOverviewSerializersTargetOverviewDetailResponseRead;
export type LabsTelemetryTargetsRetrieveByTargetTypeResourceIdApiArg = {
  resourceId: number;
  targetType: string;
};
export type LabsTelemetryTargetsEnergyRetrieveByTargetTypeResourceIdApiResponse =
  /** status 200  */ TelemetryTargetEnergySerializersEnergyDetailResponseRead;
export type LabsTelemetryTargetsEnergyRetrieveByTargetTypeResourceIdApiArg = {
  /** Include what is placed inside (default yes). */
  includeDescendants?: boolean;
  /** hour (≤ 31 d) or day (≤ 731 d).
    
    * `hour` - Per hour
    * `day` - Per day */
  interval?: "hour" | "day";
  /** A counter metric key. */
  metric?: string;
  resourceId: number;
  /** Inclusive lower bound: hourly buckets starting at or after this instant; default local midnight 6 days before starts_at_lt. YYYY-MM-DD (midnight in the server time zone) or an offset-aware RFC 3339 datetime. */
  startsAtGte?: string;
  /** Exclusive upper bound: hourly buckets starting before this instant; default now. YYYY-MM-DD (midnight in the server time zone) or an offset-aware RFC 3339 datetime. */
  startsAtLt?: string;
  targetType: string;
};
export type LabsTelemetryTargetsHistoryRetrieveByTargetTypeResourceIdApiResponse =
  /** status 200  */ TelemetryTargetHistorySerializersHistoryDetailResponseRead;
export type LabsTelemetryTargetsHistoryRetrieveByTargetTypeResourceIdApiArg = {
  /** Also what is placed inside (stations, benches, equipment). */
  includeDescendants?: boolean;
  /** Comma-separated metric keys, e.g. power_w,temperature_c. */
  metrics?: string;
  /** Inclusive lower bound: points observed (or buckets starting) at or after this instant; default 24 h before observed_at_lt. YYYY-MM-DD (midnight in the server time zone) or an offset-aware RFC 3339 datetime. */
  observedAtGte?: string;
  /** Exclusive upper bound: points observed (or buckets starting) before this instant; default now. YYYY-MM-DD (midnight in the server time zone) or an offset-aware RFC 3339 datetime. */
  observedAtLt?: string;
  /** raw (≤ 24 h), 1m (≤ 30 d) or 1h (≤ 2 y); default 1m up to 2 days, else 1h.
    
    * `raw` - Raw readings
    * `1m` - 1 minute
    * `1h` - 1 hour */
  resolution?: "raw" | "1m" | "1h";
  resourceId: number;
  targetType: string;
};
export type LabsTelemetryTargetsLatestRetrieveByTargetTypeResourceIdApiResponse =
  /** status 200  */ TelemetryTargetLatestSerializersLatestReadingsDetailResponseRead;
export type LabsTelemetryTargetsLatestRetrieveByTargetTypeResourceIdApiArg = {
  /** Also what is placed inside (stations, benches, equipment). */
  includeDescendants?: boolean;
  /** Comma-separated metric keys, e.g. power_w,temperature_c. */
  metrics?: string;
  resourceId: number;
  targetType: string;
};
export type LabsTelemetryThresholdsRetrieveApiResponse =
  /** status 200  */ TelemetryThresholdListSerializersThresholdPaginatedResponseRead;
export type LabsTelemetryThresholdsRetrieveApiArg = {
  metricId?: string;
  page?: number;
  pageSize?: number;
};
export type LabsTelemetryThresholdsCreateApiResponse =
  /** status 201  */ TelemetryThresholdCreateSerializersThresholdDetailResponseRead;
export type LabsTelemetryThresholdsCreateApiArg = {
  thresholdCreate: ThresholdCreate;
};
export type LabsTelemetryThresholdsPartialUpdateByThresholdIdApiResponse =
  /** status 200  */ TelemetryThresholdUpdateSerializersThresholdDetailResponseRead;
export type LabsTelemetryThresholdsPartialUpdateByThresholdIdApiArg = {
  thresholdId: number;
  patchedThresholdUpdate: PatchedThresholdUpdate;
};
export type LabsTelemetryThresholdsDestroyByThresholdIdApiResponse = unknown;
export type LabsTelemetryThresholdsDestroyByThresholdIdApiArg = {
  thresholdId: number;
};
export type LabsVisualModelAssetsRetrieveApiResponse =
  /** status 200  */ VisualModelAssetListSerializersAssetPaginatedResponseRead;
export type LabsVisualModelAssetsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsVisualModelAssetsCreateApiResponse =
  | /** status 200  */ VisualModelAssetExistingSerializersAssetDetailResponseRead
  | /** status 201  */ VisualModelAssetSerializersAssetDetailResponseRead;
export type LabsVisualModelAssetsCreateApiArg = {
  assetUpload: AssetUpload;
};
export type LabsVisualModelAssetsUpdateByAssetIdApiResponse =
  /** status 200  */ VisualModelAssetSerializersAssetDetailResponseRead;
export type LabsVisualModelAssetsUpdateByAssetIdApiArg = {
  /** Current quoted version, for example "1". */
  "If-Match"?: string;
  assetId: number;
  assetDetails: AssetDetails;
};
export type LabsVisualModelAssetsDestroyByAssetIdApiResponse = unknown;
export type LabsVisualModelAssetsDestroyByAssetIdApiArg = {
  /** Current quoted version, for example "1". */
  "If-Match"?: string;
  assetId: number;
};
export type LabsVisualModelSelectionsBenchesRetrieveApiResponse =
  /** status 200  */ VisualModelSelectionListSerializersSelectionPaginatedResponse;
export type LabsVisualModelSelectionsBenchesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsVisualModelSelectionsEquipmentRetrieveApiResponse =
  /** status 200  */ VisualModelSelectionListSerializersSelectionPaginatedResponse;
export type LabsVisualModelSelectionsEquipmentRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsVisualModelSelectionsEquipmentCategoriesRetrieveApiResponse =
  /** status 200  */ VisualModelSelectionListSerializersSelectionPaginatedResponse;
export type LabsVisualModelSelectionsEquipmentCategoriesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsVisualModelSelectionsEquipmentProductModelsRetrieveApiResponse =
  /** status 200  */ VisualModelSelectionListSerializersSelectionPaginatedResponse;
export type LabsVisualModelSelectionsEquipmentProductModelsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsVisualModelSelectionsStationTypesRetrieveApiResponse =
  /** status 200  */ VisualModelSelectionListSerializersSelectionPaginatedResponse;
export type LabsVisualModelSelectionsStationTypesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsVisualModelSelectionsStationsRetrieveApiResponse =
  /** status 200  */ VisualModelSelectionListSerializersSelectionPaginatedResponse;
export type LabsVisualModelSelectionsStationsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type LabsWorkbookImportsActionsApplyCreateApiResponse =
  /** status 200  */ WorkbookImportApplySerializersImportReportDetailResponseRead;
export type LabsWorkbookImportsActionsApplyCreateApiArg = {
  workbookUpload: WorkbookUpload;
};
export type LabsWorkbookImportsActionsCheckCreateApiResponse =
  /** status 200  */ WorkbookImportCheckSerializersImportReportDetailResponseRead;
export type LabsWorkbookImportsActionsCheckCreateApiArg = {
  workbookUpload: WorkbookUpload;
};
export type LabsWorkbookImportsExportRetrieveApiResponse =
  /** status 200  */ Blob;
export type LabsWorkbookImportsExportRetrieveApiArg = void;
export type LabsWorkbookImportsProgressRetrieveByProgressKeyApiResponse =
  /** status 200  */ WorkbookImportProgressSerializersImportProgressDetailResponseRead;
export type LabsWorkbookImportsProgressRetrieveByProgressKeyApiArg = {
  progressKey: string;
};
export type LabsWorkbookImportsTemplateRetrieveApiResponse =
  /** status 200  */ Blob;
export type LabsWorkbookImportsTemplateRetrieveApiArg = void;
export type LoginCreateApiResponse =
  /** status 200  */ LoginSerializerLoginResponseDetailResponse;
export type LoginCreateApiArg = {
  login: LoginWrite;
};
export type LogoutCreateApiResponse = unknown;
export type LogoutCreateApiArg = void;
export type NotificationsListApiResponse =
  /** status 200  */ NotificationSerializerNotificationPaginatedResponseRead;
export type NotificationsListApiArg = {
  /** Filter by presentation mode: alert (one-time bell/toast alerts) or banner (expiring top banners). */
  displayMode?: "alert" | "banner";
  /** Reconnection cursor: return only notifications whose id is this value or greater (included). Pass the highest id already received + 1. */
  idMin?: number;
  /** A page number within the paginated result set. */
  page?: number;
  /** Number of results to return per page. */
  pageSize?: number;
  /** true: only notifications the caller has not read; false: only read ones. */
  unread?: boolean;
  /** Return only notifications targeted at this user; broadcasts are excluded. Only the caller's own id is honoured: any other id returns an empty page. */
  userId?: number;
};
export type NotificationsCreateApiResponse =
  /** status 201  */ NotificationSerializerNotificationDetailResponseRead;
export type NotificationsCreateApiArg = {
  notificationWrite: NotificationWrite;
};
export type NotificationsActionsMarkReadCreateByNotificationIdApiResponse =
  /** status 200  */ NotificationMarkReadSerializerNotificationDetailResponseRead;
export type NotificationsActionsMarkReadCreateByNotificationIdApiArg = {
  notificationId: number;
};
export type NotificationsActionsMarkAllReadCreateApiResponse =
  /** status 200  */ NotificationMarkAllReadInboxMarkAllReadDetailResponse;
export type NotificationsActionsMarkAllReadCreateApiArg = void;
export type NotificationsUnreadCountRetrieveApiResponse =
  /** status 200  */ NotificationUnreadCountInboxUnreadCountDetailResponse;
export type NotificationsUnreadCountRetrieveApiArg = void;
export type RefreshTokenCreateApiResponse =
  /** status 200  */ RefreshTokenSerializerRefreshTokenResponseDetailResponse;
export type RefreshTokenCreateApiArg = void;
export type SchemaRetrieveApiResponse = /** status 200  */ {
  [key: string]: any;
};
export type SchemaRetrieveApiArg = {
  format?: "json" | "yaml";
  lang?:
    | "af"
    | "ar"
    | "ar-dz"
    | "ast"
    | "az"
    | "be"
    | "bg"
    | "bn"
    | "br"
    | "bs"
    | "ca"
    | "ckb"
    | "cs"
    | "cy"
    | "da"
    | "de"
    | "dsb"
    | "el"
    | "en"
    | "en-au"
    | "en-gb"
    | "eo"
    | "es"
    | "es-ar"
    | "es-co"
    | "es-mx"
    | "es-ni"
    | "es-ve"
    | "et"
    | "eu"
    | "fa"
    | "fi"
    | "fr"
    | "fy"
    | "ga"
    | "gd"
    | "gl"
    | "he"
    | "hi"
    | "hr"
    | "hsb"
    | "hu"
    | "hy"
    | "ia"
    | "id"
    | "ig"
    | "io"
    | "is"
    | "it"
    | "ja"
    | "ka"
    | "kab"
    | "kk"
    | "km"
    | "kn"
    | "ko"
    | "ky"
    | "lb"
    | "lt"
    | "lv"
    | "mk"
    | "ml"
    | "mn"
    | "mr"
    | "ms"
    | "my"
    | "nb"
    | "ne"
    | "nl"
    | "nn"
    | "os"
    | "pa"
    | "pl"
    | "pt"
    | "pt-br"
    | "ro"
    | "ru"
    | "sk"
    | "sl"
    | "sq"
    | "sr"
    | "sr-latn"
    | "sv"
    | "sw"
    | "ta"
    | "te"
    | "tg"
    | "th"
    | "tk"
    | "tr"
    | "tt"
    | "udm"
    | "ug"
    | "uk"
    | "ur"
    | "uz"
    | "vi"
    | "zh-hans"
    | "zh-hant";
};
export type SendOtpCreateApiResponse =
  /** status 200  */ SendOtpSerializerSendOtpResponseDetailResponse;
export type SendOtpCreateApiArg = {
  sendOtp: SendOtp;
};
export type ServiceDeskAdminCannedResponsesRetrieveApiResponse =
  /** status 200  */ AdminCannedResponseListSerializersCannedResponsePaginatedResponseRead;
export type ServiceDeskAdminCannedResponsesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type ServiceDeskAdminCannedResponsesCreateApiResponse =
  /** status 201  */ AdminCannedResponseCreateSerializersCannedResponseDetailResponseRead;
export type ServiceDeskAdminCannedResponsesCreateApiArg = {
  adminCannedResponseCreate: AdminCannedResponseCreate;
};
export type ServiceDeskAdminCannedResponsesRetrieveByResponseIdApiResponse =
  /** status 200  */ AdminCannedResponseDetailSerializersCannedResponseDetailResponseRead;
export type ServiceDeskAdminCannedResponsesRetrieveByResponseIdApiArg = {
  page?: number;
  pageSize?: number;
  responseId: number;
};
export type ServiceDeskAdminCannedResponsesPartialUpdateByResponseIdApiResponse =
  /** status 200  */ AdminCannedResponseUpdateSerializersCannedResponseDetailResponseRead;
export type ServiceDeskAdminCannedResponsesPartialUpdateByResponseIdApiArg = {
  responseId: number;
  patchedAdminCannedResponseUpdate: PatchedAdminCannedResponseUpdate;
};
export type ServiceDeskAdminCannedResponsesDestroyByResponseIdApiResponse =
  unknown;
export type ServiceDeskAdminCannedResponsesDestroyByResponseIdApiArg = {
  responseId: number;
};
export type ServiceDeskAdminSettingsRetrieveApiResponse =
  /** status 200  */ AdminSettingsDetailSerializersServiceDeskSettingsDetailResponseRead;
export type ServiceDeskAdminSettingsRetrieveApiArg = void;
export type ServiceDeskAdminSettingsPartialUpdateApiResponse =
  /** status 200  */ AdminSettingsUpdateSerializersServiceDeskSettingsDetailResponseRead;
export type ServiceDeskAdminSettingsPartialUpdateApiArg = {
  patchedAdminSettingsUpdate: PatchedAdminSettingsUpdate;
};
export type ServiceDeskAdminTransitionsRetrieveApiResponse =
  /** status 200  */ AdminTransitionListSerializersStatusTransitionPaginatedResponseRead;
export type ServiceDeskAdminTransitionsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type ServiceDeskAdminTransitionsCreateApiResponse =
  /** status 201  */ AdminTransitionCreateSerializersStatusTransitionDetailResponseRead;
export type ServiceDeskAdminTransitionsCreateApiArg = {
  adminTransitionCreate: AdminTransitionCreate;
};
export type ServiceDeskAdminTransitionsRetrieveByTransitionIdApiResponse =
  /** status 200  */ AdminTransitionDetailSerializersStatusTransitionDetailResponseRead;
export type ServiceDeskAdminTransitionsRetrieveByTransitionIdApiArg = {
  page?: number;
  pageSize?: number;
  transitionId: number;
};
export type ServiceDeskAdminTransitionsPartialUpdateByTransitionIdApiResponse =
  /** status 200  */ AdminTransitionUpdateSerializersStatusTransitionDetailResponseRead;
export type ServiceDeskAdminTransitionsPartialUpdateByTransitionIdApiArg = {
  transitionId: number;
  patchedAdminTransitionUpdate: PatchedAdminTransitionUpdate;
};
export type ServiceDeskAdminTransitionsDestroyByTransitionIdApiResponse =
  unknown;
export type ServiceDeskAdminTransitionsDestroyByTransitionIdApiArg = {
  transitionId: number;
};
export type ServiceDeskAttachmentsDownloadRetrieveByAttachmentIdApiResponse =
  /** status 200 Clean attachment binary (stored content type) */ Blob;
export type ServiceDeskAttachmentsDownloadRetrieveByAttachmentIdApiArg = {
  attachmentId: number;
};
export type ServiceDeskCannedResponsesRetrieveApiResponse =
  /** status 200  */ CannedResponseListSerializersCannedResponseListItemPaginatedResponseRead;
export type ServiceDeskCannedResponsesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  /** Ticket key; fills each response's placeholders for that ticket. */
  ticket?: string;
};
export type ServiceDeskCategoriesRetrieveApiResponse =
  /** status 200  */ AdminCategoryListSerializersCategoryPaginatedResponseRead;
export type ServiceDeskCategoriesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type ServiceDeskCategoriesCreateApiResponse =
  /** status 201  */ AdminCategoryCreateSerializersCategoryDetailResponseRead;
export type ServiceDeskCategoriesCreateApiArg = {
  adminCategoryCreate: AdminCategoryCreate;
};
export type ServiceDeskCategoriesRetrieveByCategoryIdApiResponse =
  /** status 200  */ AdminCategoryDetailSerializersCategoryDetailResponseRead;
export type ServiceDeskCategoriesRetrieveByCategoryIdApiArg = {
  categoryId: number;
  page?: number;
  pageSize?: number;
};
export type ServiceDeskCategoriesPartialUpdateByCategoryIdApiResponse =
  /** status 200  */ AdminCategoryUpdateSerializersCategoryDetailResponseRead;
export type ServiceDeskCategoriesPartialUpdateByCategoryIdApiArg = {
  categoryId: number;
  patchedAdminCategoryUpdate: PatchedAdminCategoryUpdate;
};
export type ServiceDeskCategoriesDestroyByCategoryIdApiResponse = unknown;
export type ServiceDeskCategoriesDestroyByCategoryIdApiArg = {
  categoryId: number;
};
export type ServiceDeskCategoriesOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type ServiceDeskCategoriesOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type ServiceDeskLabelsRetrieveApiResponse =
  /** status 200  */ AdminLabelListSerializersLabelPaginatedResponseRead;
export type ServiceDeskLabelsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type ServiceDeskLabelsCreateApiResponse =
  /** status 201  */ AdminLabelCreateSerializersLabelDetailResponseRead;
export type ServiceDeskLabelsCreateApiArg = {
  adminLabelCreate: AdminLabelCreate;
};
export type ServiceDeskLabelsRetrieveByLabelIdApiResponse =
  /** status 200  */ AdminLabelDetailSerializersLabelDetailResponseRead;
export type ServiceDeskLabelsRetrieveByLabelIdApiArg = {
  labelId: number;
  page?: number;
  pageSize?: number;
};
export type ServiceDeskLabelsPartialUpdateByLabelIdApiResponse =
  /** status 200  */ AdminLabelUpdateSerializersLabelDetailResponseRead;
export type ServiceDeskLabelsPartialUpdateByLabelIdApiArg = {
  labelId: number;
  patchedAdminLabelUpdate: PatchedAdminLabelUpdate;
};
export type ServiceDeskLabelsDestroyByLabelIdApiResponse = unknown;
export type ServiceDeskLabelsDestroyByLabelIdApiArg = {
  labelId: number;
};
export type ServiceDeskLabelsOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type ServiceDeskLabelsOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type ServiceDeskPeopleOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type ServiceDeskPeopleOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  isAssignee?: boolean;
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type ServiceDeskPrioritiesRetrieveApiResponse =
  /** status 200  */ AdminPriorityListSerializersPriorityPaginatedResponseRead;
export type ServiceDeskPrioritiesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type ServiceDeskPrioritiesCreateApiResponse =
  /** status 201  */ AdminPriorityCreateSerializersPriorityDetailResponseRead;
export type ServiceDeskPrioritiesCreateApiArg = {
  adminPriorityCreate: AdminPriorityCreate;
};
export type ServiceDeskPrioritiesRetrieveByPriorityIdApiResponse =
  /** status 200  */ AdminPriorityDetailSerializersPriorityDetailResponseRead;
export type ServiceDeskPrioritiesRetrieveByPriorityIdApiArg = {
  page?: number;
  pageSize?: number;
  priorityId: number;
};
export type ServiceDeskPrioritiesPartialUpdateByPriorityIdApiResponse =
  /** status 200  */ AdminPriorityUpdateSerializersPriorityDetailResponseRead;
export type ServiceDeskPrioritiesPartialUpdateByPriorityIdApiArg = {
  priorityId: number;
  patchedAdminPriorityUpdate: PatchedAdminPriorityUpdate;
};
export type ServiceDeskPrioritiesDestroyByPriorityIdApiResponse = unknown;
export type ServiceDeskPrioritiesDestroyByPriorityIdApiArg = {
  priorityId: number;
};
export type ServiceDeskPrioritiesOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type ServiceDeskPrioritiesOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type ServiceDeskResourcesTicketsRetrieveByResourceTypeResourceIdApiResponse =
  /** status 200  */ ResourceTicketSummarySerializersResourceTicketSummaryDetailResponseRead;
export type ServiceDeskResourcesTicketsRetrieveByResourceTypeResourceIdApiArg =
  {
    resourceId: string;
    resourceType: string;
  };
export type ServiceDeskStatusesRetrieveApiResponse =
  /** status 200  */ AdminStatusListSerializersStatusPaginatedResponseRead;
export type ServiceDeskStatusesRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type ServiceDeskStatusesCreateApiResponse =
  /** status 201  */ AdminStatusCreateSerializersStatusDetailResponseRead;
export type ServiceDeskStatusesCreateApiArg = {
  adminStatusCreate: AdminStatusCreate;
};
export type ServiceDeskStatusesRetrieveByStatusIdApiResponse =
  /** status 200  */ AdminStatusDetailSerializersStatusDetailResponseRead;
export type ServiceDeskStatusesRetrieveByStatusIdApiArg = {
  page?: number;
  pageSize?: number;
  statusId: number;
};
export type ServiceDeskStatusesPartialUpdateByStatusIdApiResponse =
  /** status 200  */ AdminStatusUpdateSerializersStatusDetailResponseRead;
export type ServiceDeskStatusesPartialUpdateByStatusIdApiArg = {
  statusId: number;
  patchedAdminStatusUpdate: PatchedAdminStatusUpdate;
};
export type ServiceDeskStatusesOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type ServiceDeskStatusesOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
  /** * `open` - Open
   * `active` - Active
   * `waiting` - Waiting
   * `done` - Done */
  systemState?: "open" | "active" | "waiting" | "done";
};
export type ServiceDeskTeamsRetrieveApiResponse =
  /** status 200  */ AdminTeamListSerializersTeamPaginatedResponseRead;
export type ServiceDeskTeamsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type ServiceDeskTeamsCreateApiResponse =
  /** status 201  */ AdminTeamCreateSerializersTeamDetailResponseRead;
export type ServiceDeskTeamsCreateApiArg = {
  adminTeamCreate: AdminTeamCreate;
};
export type ServiceDeskTeamsRetrieveByTeamIdApiResponse =
  /** status 200  */ AdminTeamDetailSerializersTeamDetailResponseRead;
export type ServiceDeskTeamsRetrieveByTeamIdApiArg = {
  page?: number;
  pageSize?: number;
  teamId: number;
};
export type ServiceDeskTeamsPartialUpdateByTeamIdApiResponse =
  /** status 200  */ AdminTeamUpdateSerializersTeamDetailResponseRead;
export type ServiceDeskTeamsPartialUpdateByTeamIdApiArg = {
  teamId: number;
  patchedAdminTeamUpdate: PatchedAdminTeamUpdate;
};
export type ServiceDeskTeamsDestroyByTeamIdApiResponse = unknown;
export type ServiceDeskTeamsDestroyByTeamIdApiArg = {
  teamId: number;
};
export type ServiceDeskTeamsOptionsRetrieveApiResponse =
  /** status 200 Standard selector options list */ CatalogOptionListRead;
export type ServiceDeskTeamsOptionsRetrieveApiArg = {
  /** Comma-separated positive integers (at most 50) of retired rows to include. */
  includeIds?: number[];
  /** Search text (1 to 100 characters). */
  q?: string;
};
export type ServiceDeskTicketsRetrieveApiResponse =
  /** status 200  */ TicketListSerializersTicketListPaginatedResponseRead;
export type ServiceDeskTicketsRetrieveApiArg = {
  assigneeId?: number;
  categoryId?: number;
  /** Created at or after this instant (included). */
  createdAtGte?: string;
  /** Created before this instant (excluded). */
  createdAtLt?: string;
  externalReference?: string;
  /** * `1` - High
   * `2` - Medium
   * `3` - Low */
  impact?: "1" | "2" | "3";
  key?: string;
  label?: string;
  noTeam?: boolean;
  ordering?: string;
  overdue?: boolean;
  page?: number;
  pagePath?: string;
  pageSize?: number;
  parentKey?: string;
  priorityId?: number;
  q?: string;
  requesterId?: number;
  /** * `fixed` - Fixed
   * `workaround` - Workaround
   * `cannot_reproduce` - Cannot Reproduce
   * `duplicate` - Duplicate
   * `wont_fix` - Won't Fix
   * `user_error` - User Error
   * `vendor` - Vendor
   * `fulfilled` - Fulfilled
   * `partially_fulfilled` - Partially Fulfilled
   * `guidance_provided` - Guidance Provided
   * `change_implemented` - Change Implemented
   * `declined` - Declined
   * `withdrawn` - Withdrawn */
  resolutionCode?:
    | "fixed"
    | "workaround"
    | "cannot_reproduce"
    | "duplicate"
    | "wont_fix"
    | "user_error"
    | "vendor"
    | "fulfilled"
    | "partially_fulfilled"
    | "guidance_provided"
    | "change_implemented"
    | "declined"
    | "withdrawn";
  /** Resolution due at or after this instant (included). */
  resolutionDueAtGte?: string;
  /** Resolution due before this instant (excluded). */
  resolutionDueAtLt?: string;
  resourceId?: string;
  resourceType?: string;
  /** * `web` - Web
   * `email` - Email
   * `phone` - Phone
   * `walk_in` - Walk In
   * `api` - Api
   * `system` - System */
  source?: "web" | "email" | "phone" | "walk_in" | "api" | "system";
  status?: string;
  statusId?: number;
  /** * `open` - Open
   * `active` - Active
   * `waiting` - Waiting
   * `done` - Done */
  systemState?: "open" | "active" | "waiting" | "done";
  teamId?: number;
  /** * `incident` - Incident
   * `service_request` - Service Request
   * `problem` - Problem
   * `change` - Change
   * `question` - Question
   * `bug` - Bug
   * `feature_request` - Feature Request
   * `feedback` - Feedback */
  ticketType?:
    | "incident"
    | "service_request"
    | "problem"
    | "change"
    | "question"
    | "bug"
    | "feature_request"
    | "feedback";
  unassigned?: boolean;
  /** Updated at or after this instant (included). */
  updatedAtGte?: string;
  /** Updated before this instant (excluded). */
  updatedAtLt?: string;
  /** * `1` - High
   * `2` - Medium
   * `3` - Low */
  urgency?: "1" | "2" | "3";
  watcherId?: number;
};
export type ServiceDeskTicketsCreateApiResponse =
  /** status 201  */ TicketCreateSerializersTicketDetailDetailResponseRead;
export type ServiceDeskTicketsCreateApiArg = {
  ticketCreateRequest: TicketCreateRequest;
};
export type ServiceDeskTicketsRetrieveByKeyApiResponse =
  /** status 200  */ TicketDetailSerializersTicketDetailDetailResponseRead;
export type ServiceDeskTicketsRetrieveByKeyApiArg = {
  key: string;
};
export type ServiceDeskTicketsPartialUpdateByKeyApiResponse =
  /** status 200  */ TicketUpdateSerializersTicketDetailDetailResponseRead;
export type ServiceDeskTicketsPartialUpdateByKeyApiArg = {
  key: string;
  patchedTicketUpdateRequest: PatchedTicketUpdateRequest;
};
export type ServiceDeskTicketsActionsAssignCreateByKeyApiResponse =
  /** status 200  */ TicketAssignSerializersTicketDetailDetailResponseRead;
export type ServiceDeskTicketsActionsAssignCreateByKeyApiArg = {
  key: string;
  ticketAssignRequest: TicketAssignRequest;
};
export type ServiceDeskTicketsActionsSubmitCsatCreateByKeyApiResponse =
  /** status 200  */ TicketCsatSerializersTicketDetailDetailResponseRead;
export type ServiceDeskTicketsActionsSubmitCsatCreateByKeyApiArg = {
  key: string;
  csatRequest: CsatRequest;
};
export type ServiceDeskTicketsActionsTransitionCreateByKeyApiResponse =
  /** status 200  */ TicketTransitionSerializersTicketDetailDetailResponseRead;
export type ServiceDeskTicketsActionsTransitionCreateByKeyApiArg = {
  key: string;
  ticketTransitionRequest: TicketTransitionRequest;
};
export type ServiceDeskTicketsActivityRetrieveByKeyApiResponse =
  /** status 200  */ TicketActivityListSerializersTicketActivityPaginatedResponseRead;
export type ServiceDeskTicketsActivityRetrieveByKeyApiArg = {
  key: string;
  page?: number;
  pageSize?: number;
};
export type ServiceDeskTicketsAttachmentsCreateByKeyApiResponse =
  /** status 201  */ TicketAttachmentCreateSerializersTicketAttachmentDetailResponseRead;
export type ServiceDeskTicketsAttachmentsCreateByKeyApiArg = {
  key: string;
  attachmentUploadRequest: AttachmentUploadRequest;
};
export type ServiceDeskTicketsAttachmentsRetrieveByKeyAttachmentIdApiResponse =
  /** status 200  */ TicketAttachmentDetailSerializersTicketAttachmentDetailResponseRead;
export type ServiceDeskTicketsAttachmentsRetrieveByKeyAttachmentIdApiArg = {
  attachmentId: number;
  key: string;
  page?: number;
  pageSize?: number;
};
export type ServiceDeskTicketsAttachmentsDestroyByKeyAttachmentIdApiResponse =
  unknown;
export type ServiceDeskTicketsAttachmentsDestroyByKeyAttachmentIdApiArg = {
  attachmentId: number;
  key: string;
};
export type ServiceDeskTicketsCommentsRetrieveByKeyApiResponse =
  /** status 200  */ TicketCommentListSerializersTicketCommentPaginatedResponseRead;
export type ServiceDeskTicketsCommentsRetrieveByKeyApiArg = {
  key: string;
  page?: number;
  pageSize?: number;
};
export type ServiceDeskTicketsCommentsCreateByKeyApiResponse =
  /** status 201  */ TicketCommentCreateSerializersTicketCommentDetailResponseRead;
export type ServiceDeskTicketsCommentsCreateByKeyApiArg = {
  key: string;
  commentCreateRequest: CommentCreateRequest;
};
export type ServiceDeskTicketsCommentsRetrieveByKeyCommentIdApiResponse =
  /** status 200  */ TicketCommentDetailSerializersTicketCommentDetailResponseRead;
export type ServiceDeskTicketsCommentsRetrieveByKeyCommentIdApiArg = {
  commentId: number;
  key: string;
  page?: number;
  pageSize?: number;
};
export type ServiceDeskTicketsCommentsPartialUpdateByKeyCommentIdApiResponse =
  /** status 200  */ TicketCommentUpdateSerializersTicketCommentDetailResponseRead;
export type ServiceDeskTicketsCommentsPartialUpdateByKeyCommentIdApiArg = {
  commentId: number;
  key: string;
  patchedCommentUpdateRequest: PatchedCommentUpdateRequest;
};
export type ServiceDeskTicketsCommentsDestroyByKeyCommentIdApiResponse =
  unknown;
export type ServiceDeskTicketsCommentsDestroyByKeyCommentIdApiArg = {
  commentId: number;
  key: string;
};
export type ServiceDeskTicketsLinksRetrieveByKeyApiResponse =
  /** status 200  */ TicketLinkListSerializersTicketLinkPaginatedResponseRead;
export type ServiceDeskTicketsLinksRetrieveByKeyApiArg = {
  key: string;
  page?: number;
  pageSize?: number;
};
export type ServiceDeskTicketsLinksCreateByKeyApiResponse =
  /** status 201  */ TicketLinkCreateSerializersTicketLinkDetailResponseRead;
export type ServiceDeskTicketsLinksCreateByKeyApiArg = {
  key: string;
  ticketLinkRequest: TicketLinkRequest;
};
export type ServiceDeskTicketsLinksRetrieveByKeyLinkIdApiResponse =
  /** status 200  */ TicketLinkDetailSerializersTicketLinkDetailResponseRead;
export type ServiceDeskTicketsLinksRetrieveByKeyLinkIdApiArg = {
  key: string;
  linkId: number;
  page?: number;
  pageSize?: number;
};
export type ServiceDeskTicketsLinksDestroyByKeyLinkIdApiResponse = unknown;
export type ServiceDeskTicketsLinksDestroyByKeyLinkIdApiArg = {
  key: string;
  linkId: number;
};
export type ServiceDeskTicketsResourcesCreateByKeyApiResponse =
  /** status 201  */ TicketResourceLinkCreateSerializersTicketResourceLinkDetailResponseRead;
export type ServiceDeskTicketsResourcesCreateByKeyApiArg = {
  key: string;
  linkResourceRequest: LinkResourceRequest;
};
export type ServiceDeskTicketsResourcesDestroyByKeyResourceTypeResourceIdApiResponse =
  unknown;
export type ServiceDeskTicketsResourcesDestroyByKeyResourceTypeResourceIdApiArg =
  {
    key: string;
    page?: number;
    pageSize?: number;
    resourceId: string;
    resourceType: string;
  };
export type ServiceDeskTicketsWatchersCreateByKeyApiResponse =
  /** status 201  */ TicketWatcherAddSerializersWatcherDetailResponseRead;
export type ServiceDeskTicketsWatchersCreateByKeyApiArg = {
  key: string;
  watcherRequest: WatcherRequest;
};
export type ServiceDeskTicketsWatchersDestroyByKeyUserIdApiResponse = unknown;
export type ServiceDeskTicketsWatchersDestroyByKeyUserIdApiArg = {
  key: string;
  page?: number;
  pageSize?: number;
  userId: number;
};
export type ServiceDeskTicketsWorkLogsRetrieveByKeyApiResponse =
  /** status 200  */ TicketWorkLogListWorkLogsTicketWorkLogPaginatedResponseRead;
export type ServiceDeskTicketsWorkLogsRetrieveByKeyApiArg = {
  key: string;
  page?: number;
  pageSize?: number;
};
export type ServiceDeskTicketsWorkLogsCreateByKeyApiResponse =
  /** status 201  */ TicketWorkLogCreateWorkLogsTicketWorkLogDetailResponseRead;
export type ServiceDeskTicketsWorkLogsCreateByKeyApiArg = {
  /** UUID replay key valid for 24 hours. */
  "Idempotency-Key": string;
  key: string;
  workLogRequest: WorkLogRequest;
};
export type ServiceDeskTicketsWorkLogsRetrieveByKeyWorkLogIdApiResponse =
  /** status 200  */ TicketWorkLogDetailWorkLogsTicketWorkLogDetailResponseRead;
export type ServiceDeskTicketsWorkLogsRetrieveByKeyWorkLogIdApiArg = {
  key: string;
  workLogId: number;
};
export type ServiceDeskTicketsWorkLogsPartialUpdateByKeyWorkLogIdApiResponse =
  /** status 200  */ TicketWorkLogUpdateWorkLogsTicketWorkLogDetailResponseRead;
export type ServiceDeskTicketsWorkLogsPartialUpdateByKeyWorkLogIdApiArg = {
  /** Current work log ETag. */
  "If-Match": string;
  key: string;
  workLogId: number;
  patchedWorkLogRequest: PatchedWorkLogRequest;
};
export type ServiceDeskTicketsWorkLogsDestroyByKeyWorkLogIdApiResponse =
  unknown;
export type ServiceDeskTicketsWorkLogsDestroyByKeyWorkLogIdApiArg = {
  /** Current work log ETag. */
  "If-Match": string;
  key: string;
  workLogId: number;
};
export type ServiceDeskTicketsStatsRetrieveApiResponse =
  /** status 200  */ ServiceDeskQueueStatsSerializersQueueStatsDetailResponseRead;
export type ServiceDeskTicketsStatsRetrieveApiArg = {
  days?: number;
};
export type ServiceDeskWorkLogsRetrieveApiResponse =
  /** status 200  */ WorkLogReportListWorkLogsWorkLogReportEntryPaginatedResponseRead;
export type ServiceDeskWorkLogsRetrieveApiArg = {
  authorId?: number;
  page?: number;
  pageSize?: number;
  /** * `mine` - mine
   * `team` - team
   * `ticket` - ticket */
  scope?: "mine" | "team" | "ticket";
  /** Entries started at or after this instant (included). RFC 3339 datetime with offset. */
  startedAtGte?: string;
  /** Entries started before this instant (excluded). RFC 3339 datetime with offset. */
  startedAtLt?: string;
  teamId?: number;
  ticketKey?: string;
};
export type ServiceDeskWorkLogsContributorsRetrieveApiResponse =
  /** status 200  */ WorkLogContributorsWorkLogsWorkLogContributorPaginatedResponseRead;
export type ServiceDeskWorkLogsContributorsRetrieveApiArg = {
  authorId?: number;
  page?: number;
  pageSize?: number;
  /** * `mine` - mine
   * `team` - team
   * `ticket` - ticket */
  scope?: "mine" | "team" | "ticket";
  /** Entries started at or after this instant (included). RFC 3339 datetime with offset. */
  startedAtGte?: string;
  /** Entries started before this instant (excluded). RFC 3339 datetime with offset. */
  startedAtLt?: string;
  teamId?: number;
  ticketKey?: string;
};
export type ServiceDeskWorkLogsSummaryRetrieveApiResponse =
  /** status 200  */ WorkLogReportSummaryWorkLogsWorkLogReportSummaryDetailResponseRead;
export type ServiceDeskWorkLogsSummaryRetrieveApiArg = {
  authorId?: number;
  /** * `mine` - mine
   * `team` - team
   * `ticket` - ticket */
  scope?: "mine" | "team" | "ticket";
  /** Entries started at or after this instant (included). RFC 3339 datetime with offset. */
  startedAtGte?: string;
  /** Entries started before this instant (excluded). RFC 3339 datetime with offset. */
  startedAtLt?: string;
  teamId?: number;
  ticketKey?: string;
};
export type UserGroupsRetrieveApiResponse =
  /** status 200  */ UserGroupListApiUserGroupPaginatedResponseRead;
export type UserGroupsRetrieveApiArg = {
  page?: number;
  pageSize?: number;
};
export type UserGroupsUsersRetrieveByGroupIdApiResponse =
  /** status 200  */ UserGroupMemberListApiUserGroupMemberPaginatedResponseRead;
export type UserGroupsUsersRetrieveByGroupIdApiArg = {
  groupId: number;
  page?: number;
  pageSize?: number;
};
export type UsersRetrieveApiResponse =
  /** status 200  */ UsersSerializersUserPaginatedResponseRead;
export type UsersRetrieveApiArg = {
  page?: number;
  pageSize?: number;
  username?: string;
};
export type UsersRetrieveByIdApiResponse =
  /** status 200  */ UserSerializersUserDetailResponseRead;
export type UsersRetrieveByIdApiArg = {
  id: number;
};
export type UsersPartialUpdateByIdApiResponse =
  /** status 200  */ UserSerializersUserDetailResponseRead;
export type UsersPartialUpdateByIdApiArg = {
  id: number;
  patchedUpdateUser: PatchedUpdateUser;
};
export type UsersAvatarRetrieveApiResponse =
  /** status 200  */ UserAvatarSerializersUserAvatarReadDetailResponseRead;
export type UsersAvatarRetrieveApiArg = void;
export type UsersAvatarCreateApiResponse =
  /** status 200  */ UserAvatarSerializersUserAvatarReadDetailResponseRead;
export type UsersAvatarCreateApiArg = {
  userAvatarUpload: UserAvatarUpload;
};
export type UsersAvatarDestroyApiResponse = unknown;
export type UsersAvatarDestroyApiArg = void;
export type UsersMeRetrieveApiResponse =
  /** status 200  */ CurrentUserSerializersUserWithPermissionDetailResponseRead;
export type UsersMeRetrieveApiArg = void;
export type GetInternalChangesApiResponse =
  /** status 200 Change delta or reset signal */ ChangesResponse;
export type GetInternalChangesApiArg = {
  /** Stream entity type (users, agents) */
  entity: string;
  /** Held epoch UUID */
  epoch: string;
  /** Max winners per page (1..2000) */
  limit?: number;
  /** First version to return, included: the last applied version + 1 (>= 1) */
  versionMin: number;
  /** Long-poll timeout in seconds (0..30) */
  wait?: number;
};
export type GetInternalDigestApiResponse =
  /** status 200 Live stream digest and version */ DigestResponse;
export type GetInternalDigestApiArg = {
  /** Stream entity type (users, agents) */
  entity: string;
};
export type GetInternalInfoApiResponse =
  /** status 200 Backend sync metadata and available streams */ SyncInfoResponse;
export type GetInternalInfoApiArg = void;
export type GetInternalSnapshotApiResponse =
  /** status 200 Snapshot page of live claims */ SnapshotResponse;
export type GetInternalSnapshotApiArg = {
  /** Keyset pagination cursor */
  after?: string;
  /** Stream entity type (users, agents) */
  entity: string;
  /** Page limit (1..5000) */
  limit?: number;
};
export type CodeEnum =
  | "not_found"
  | "computer_not_placed"
  | "wrong_computer"
  | "pending_approval"
  | "rejected"
  | "cancelled"
  | "completed"
  | "expired"
  | "not_started"
  | "check_in_window_closed"
  | "ended";
export type AgentBookingRefusal = {
  /** Why the code cannot be used now. not_found, computer_not_placed and wrong_computer say nothing about the booking; the others describe a booking on this computer's bench.
    
    * `not_found` - not_found
    * `computer_not_placed` - computer_not_placed
    * `wrong_computer` - wrong_computer
    * `pending_approval` - pending_approval
    * `rejected` - rejected
    * `cancelled` - cancelled
    * `completed` - completed
    * `expired` - expired
    * `not_started` - not_started
    * `check_in_window_closed` - check_in_window_closed
    * `ended` - ended */
  code: CodeEnum;
  /** Readable English text the agent may show the user. */
  message: string;
  /** Booking start; present only for a booking on this computer's bench. */
  starts_at?: string;
  /** Booking end; present only for a booking on this computer's bench. */
  ends_at?: string;
};
export type AgentBookingCheckInData = {
  /** True when the booking is now in progress for this login. */
  is_checked_in: boolean;
  /** Present only when not checked in. */
  refusal?: AgentBookingRefusal;
  /** Present only when checked in. */
  booking_code?: string;
  /** Present only when checked in. */
  starts_at?: string;
  /** Present only when checked in. */
  ends_at?: string;
  /** Username the booking is for; present only when checked in. */
  booked_for?: string | null;
};
export type AgentBookingCheckInResponse = {
  data: AgentBookingCheckInData;
};
export type ErrorDetailItem = {
  field?: string;
  message: string;
};
export type ErrorBody = {
  code: string;
  message: string;
  details: ErrorDetailItem[];
  request_id: string;
};
export type ErrorEnvelope = {
  error: ErrorBody;
};
export type ProblemDetail = {
  code: string;
  message: string;
  details: {
    [key: string]: any;
  }[];
  request_id: string;
};
export type ProblemResponseEnvelope = {
  error: ProblemDetail;
};
export type AgentBookingValidationRequest = {
  booking_code: string;
};
export type AgentBookingCompleteData = {
  /** True when the booking is now completed. */
  is_completed: boolean;
  /** Present only when completed. */
  booking_code?: string;
  /** Present only when completed. */
  starts_at?: string;
  /** The booked end time, unchanged; present only when completed. */
  ends_at?: string;
};
export type AgentBookingCompleteResponse = {
  data: AgentBookingCompleteData;
};
export type AgentBookingExtendData = {
  /** True when the booking now ends at ends_at. */
  is_extended: boolean;
  /** Present only when extended. */
  booking_code?: string;
  /** Present only when extended. */
  starts_at?: string;
  /** The new end; present only when extended. */
  ends_at?: string;
};
export type AgentBookingExtendResponse = {
  data: AgentBookingExtendData;
};
export type AgentBookingExtendErrorBody = {
  code: string;
  message: string;
  details: (
    | {
        field: string;
        code:
          | "already_ended"
          | "not_later"
          | "too_short"
          | "needs_approval"
          | "bench_not_in_service"
          | "bench_not_free"
          | "bench_unavailable";
        message: string;
        limit_at: string | null;
      }
    | {
        field?: string;
        message: string;
      }
  )[];
  request_id: string;
};
export type AgentBookingExtendError = {
  error: AgentBookingExtendErrorBody;
};
export type AgentBookingExtendRequest = {
  booking_code: string;
  /** The new end time. Seconds are dropped. */
  ends_at: string;
};
export type AgentBookingValidationData = {
  is_eligible: boolean;
  /** Present only when not eligible. */
  refusal?: AgentBookingRefusal;
  /** Present only when eligible. */
  booking_code?: string;
  /** Present only when eligible. */
  starts_at?: string;
  /** Present only when eligible. */
  ends_at?: string;
  /** Username the booking is for; present only when eligible. */
  booked_for?: string | null;
};
export type AgentBookingValidationResponse = {
  data: AgentBookingValidationData;
};
export type ObservationAcknowledgment = {
  batch_key: string;
  sequence: number;
  received_at: string;
};
export type Choice = {};
export type ChoiceRead = {
  value: string;
  label: string;
};
export type ObservationAcknowledgmentRead = {
  batch_key: string;
  sequence: number;
  disposition: ChoiceRead;
  received_at: string;
};
export type AgentDeviceObservationsObservationSerializersObservationAcknowledgmentDetailResponse =
  {
    data: ObservationAcknowledgment;
  };
export type AgentDeviceObservationsObservationSerializersObservationAcknowledgmentDetailResponseRead =
  {
    data: ObservationAcknowledgmentRead;
  };
export type StateEnum = "connected" | "disconnected";
export type EquipmentHardwareIdKindEnum = "pnp_id" | "vector_device";
export type HardwareId = {
  kind: EquipmentHardwareIdKindEnum;
  value: string;
};
export type DeviceObservation = {
  observation_key: string;
  interface_name: string;
  state: StateEnum;
  name?: string;
  /** Evidence only; not used for matching. */
  serial_number?: string;
  /** IDs read from the device (Windows PnP instance ID); matched to registered equipment IDs. */
  hardware_ids?: HardwareId[];
};
export type DeviceObservationReport = {
  generation_key: string;
  collector_key: string;
  sequence: number;
  collected_at: string;
  is_complete: boolean;
  devices: DeviceObservation[];
};
export type AgentIdentity = {};
export type LabsNamedReference = {};
export type LabsNamedReferenceRead = {
  id: number;
  name: string;
};
export type AgentIdentityRead = {
  id: number;
  agent_uid: string;
  equipment: LabsNamedReferenceRead | null;
  state: ChoiceRead;
  /** Liveness of an active agent from last_seen_at: online, delayed or offline (also offline before the first heartbeat). Null while pending and once revoked or decommissioned; read state then. */
  health: ChoiceRead | null;
  key_algorithm: ChoiceRead | null;
  key_storage: ChoiceRead | null;
  fingerprint: string;
  agent_version: string;
  last_seen_at: string | null;
  enrolled_at: string | null;
  created_at: string;
  updated_at: string;
};
export type AgentDetailResponse = {
  data: AgentIdentity;
};
export type AgentDetailResponseRead = {
  data: AgentIdentityRead;
};
export type KeyStorageEnum = "tpm" | "os_keystore" | "software";
export type EnrollAgentRequest = {
  grant: string;
  public_key: string;
  key_storage: KeyStorageEnum;
  fingerprint?: string;
  agent_version: string;
  proof: string;
};
export type AgentActivityData = {
  remote_user: string;
  remote_user_display_name: string;
  remote_computer: string;
  remote_ip: string | null;
  booking_code: string;
  offline_at: string | null;
  inactive_at: string | null;
  last_agent_report_at: string | null;
};
export type AgentActivityDataRead = {
  status: ChoiceRead;
  remote_user: string;
  remote_user_display_name: string;
  remote_computer: string;
  remote_ip: string | null;
  booking_code: string;
  offline_at: string | null;
  inactive_at: string | null;
  last_agent_report_at: string | null;
};
export type AgentActivityResponse = {
  data: AgentActivityData;
};
export type AgentActivityResponseRead = {
  data: AgentActivityDataRead;
};
export type AgentActivityReportStatusEnum =
  "offline" | "free" | "active" | "inactive";
export type PatchedAgentActivityReport = {
  /** What the computer observes: offline, free, active or inactive. Maintenance is a Downtime window, not an agent report; maintaining is refused and is shown from the Downtime of the computer or its bench.
    
    * `offline` - Offline
    * `free` - Free
    * `active` - Active
    * `inactive` - Inactive */
  status?: AgentActivityReportStatusEnum;
  remote_user?: string;
  remote_user_display_name?: string;
  remote_computer?: string;
  remote_ip?: string | null;
  booking_code?: string;
};
export type AgentComputingProfileData = {
  ip_address: string | null;
  os_name: string;
  disk_usage: any;
  system_info: any;
  updated_at: string;
};
export type AgentComputingProfileResponse = {
  data: AgentComputingProfileData;
};
export type AgentDiskUsageItem = {
  name: string;
  mountpoint?: string | null;
  capacity_gb: number;
  used_gb: number;
  free_gb: number;
  percent: number;
};
export type AgentMemoryInfo = {
  capacity_gb: number;
  available_gb: number;
  used_gb: number;
  percent: number;
};
export type AgentGpuInfo = {
  name?: string | null;
  driver_version?: string | null;
  video_processor?: string | null;
  memory_mb?: number | null;
};
export type AgentNetworkInfo = {
  hostname?: string | null;
  ip_address?: string | null;
  mac_address?: string | null;
};
export type AgentBatteryInfo = {
  percent: number;
  plugged_in?: boolean | null;
  secs_left?: number | null;
};
export type AgentSystemInfo = {
  os_name?: string | null;
  os_version?: string | null;
  os_build?: string | null;
  os_manufacturer?: string | null;
  architecture?: string | null;
  hostname?: string | null;
  ip_address?: string | null;
  mac_address?: string | null;
  boot_time?: string | null;
  system_name?: string | null;
  system_manufacturer?: string | null;
  system_model?: string | null;
  system_type?: string | null;
  system_sku?: string | null;
  processor_name?: string | null;
  processor_speed_mhz?: number | null;
  processor_cores?: number | null;
  processor_logical?: number | null;
  bios_version?: string | null;
  bios_release_date?: string | null;
  baseboard_manufacturer?: string | null;
  baseboard_product?: string | null;
  baseboard_version?: string | null;
  platform_role?: string | null;
  secure_boot_state?: boolean | null;
  memory?: AgentMemoryInfo | null;
  gpus?: AgentGpuInfo[];
  network?: AgentNetworkInfo | null;
  battery?: AgentBatteryInfo | null;
  agent_version?: string | null;
  last_updated?: string | null;
};
export type PatchedAgentComputingProfileReport = {
  ip_address?: string | null;
  os_name?: string;
  disk_usage?: AgentDiskUsageItem[];
  system_info?: AgentSystemInfo;
};
export type AgentHeartbeatResponseData = {
  status: string;
  last_seen_at: string;
};
export type AgentHeartbeatResponse = {
  data: AgentHeartbeatResponseData;
};
export type AgentHeartbeatRequest = {
  /** Current running agent version; updates AgentIdentity.agent_version when non-empty. */
  agent_version?: string;
};
export type AgentInfoResponseData = {
  /** Logical name of this workspace backend (routing-sync backend_id). */
  backend_key: string;
  server_time: string;
  capabilities: string[];
  /** Paths of the agent routes this backend serves, keyed by capability. */
  endpoints: {
    [key: string]: string;
  };
};
export type AgentInfoResponse = {
  data: AgentInfoResponseData;
};
export type LicenseCheckDefinition = {
  key: string;
  revision: number;
  name: string;
  vendor: string;
  interval_minutes: number;
  probe: any;
  extract: any;
  carrier: any;
};
export type AgentLicenseChecks = {
  checks: LicenseCheckDefinition[];
};
export type AgentLicenseChecksLicenseCheckSerializersAgentLicenseChecksDetailResponse =
  {
    data: AgentLicenseChecks;
  };
export type LicenseCheckRunAcknowledgment = {
  idempotency_key: string;
  sequence: number;
  received_at: string;
};
export type LicenseCheckRunAcknowledgmentRead = {
  idempotency_key: string;
  sequence: number;
  result: ChoiceRead;
  received_at: string;
};
export type AgentLicenseCheckReportLicenseCheckSerializersLicenseCheckRunAcknowledgmentDetailResponse =
  {
    data: LicenseCheckRunAcknowledgment;
  };
export type AgentLicenseCheckReportLicenseCheckSerializersLicenseCheckRunAcknowledgmentDetailResponseRead =
  {
    data: LicenseCheckRunAcknowledgmentRead;
  };
export type LicenseCheckRunReportStatusEnum =
  "ok" | "not_installed" | "failed" | "rejected";
export type RunError = {
  code: string;
  message?: string;
};
export type ReportedCarrierTypeEnum =
  "computer" | "device" | "dongle" | "server" | "equipment";
export type CarrierIdKindEnum = "vector_device";
export type CarrierId = {
  kind: CarrierIdKindEnum;
  value: string;
};
export type ReportedCarrier = {
  type: ReportedCarrierTypeEnum;
  hardware_id?: CarrierId;
  equipment_uid?: string;
};
export type ReportedLicense = {
  observation_key: string;
  vendor?: string;
  product_code?: string;
  product_name: string;
  /** The tool's license serial or ID; matched to License.serial_number. Never a license key. */
  license_serial?: string;
  carrier: ReportedCarrier;
  expires_at?: string | null;
  final_expires_at?: string | null;
  max_version?: string;
  is_reactivatable?: boolean;
};
export type LicenseCheckRunReport = {
  revision: number;
  sequence: number;
  status: LicenseCheckRunReportStatusEnum;
  started_at: string;
  /** Agent clock; informational. */
  reported_at?: string;
  duration_ms?: number;
  is_complete: boolean;
  error?: RunError;
  licenses: ReportedLicense[];
};
export type PolicyHardwareId = {
  kind: string;
  value: string;
};
export type ExpectedDeviceWatch = {
  equipment_uid: string;
  name: string;
  hardware_ids: PolicyHardwareId[];
};
export type MonitoringPolicy = {
  generation_key: string;
  max_devices: number;
  max_body_bytes: number;
  freshness_seconds: number;
  interface_names: string[];
  /** Equipment expected on this computer with their registered hardware IDs: the agent reports only devices whose ID is listed here. */
  expected_devices: ExpectedDeviceWatch[];
};
export type AgentMonitoringPolicyObservationSerializersMonitoringPolicyDetailResponse =
  {
    data: MonitoringPolicy;
  };
export type AgentSessionLogData = {
  id: number;
  event_key: string;
  login_at: string;
  logout_at: string;
  booking_code: string | null;
};
export type AgentSessionLogDataRead = {
  id: number;
  event_key: string;
  login_at: string;
  logout_at: string;
  booking_code: string | null;
  access_type: ChoiceRead | null;
};
export type AgentSessionLogResponse = {
  data: AgentSessionLogData;
};
export type AgentSessionLogResponseRead = {
  data: AgentSessionLogDataRead;
};
export type AgentSessionLogReport = {
  /** Agent-generated id of this session; repeat it on retry. */
  event_key: string;
  login_at: string;
  logout_at: string;
  active_duration_seconds: number;
  remote_user: string;
  remote_ip?: string | null;
  remote_host?: string | null;
  /** Empty for a temp login (no booking). */
  booking_code?: string | null;
  agent_version?: string;
};
export type AgentStorageQuotaData = {
  recorded: number;
  duplicates: number;
  measured_at: string;
};
export type AgentStorageQuotaResponse = {
  data: AgentStorageQuotaData;
};
export type AgentStorageQuotaItem = {
  account_identifier: string;
  account_display_name?: string;
  used_gibibytes: string;
  quota_gibibytes: string;
  source_account_identifier?: string;
};
export type AgentStorageQuotaReport = {
  measured_at: string;
  measurements: AgentStorageQuotaItem[];
};
export type GatewayConfigScope = {
  id: number;
  name: string;
  /** room, station or equipment. */
  type: string;
};
export type GatewayConfigChannel = {
  channel_id: number;
  /** Metric key, e.g. power_w. */
  metric: string;
  /** Protocol-specific, e.g. {unit_id} for Modbus. */
  address?: {
    [key: string]: any;
  };
  /** Device profile reference `<key>@<version>`. */
  profile?: string;
};
export type GatewayConfigSource = {
  device_uid: string;
  /** Source kind, e.g. modbus_tcp. */
  kind: string;
  /** Kind-specific connection settings. */
  settings: {
    [key: string]: any;
  };
  channels: GatewayConfigChannel[];
};
export type GatewayConfigProfile = {
  protocol: string;
  read_map: {
    [key: string]: any;
  };
};
export type GatewayConfigScan = {
  device_uid: string;
  /** Source kind, e.g. modbus_tcp. */
  kind: string;
  /** Where to reach it (host or last seen address). */
  address: string;
};
export type GatewayConfig = {
  /** Report it with every sample operation. */
  config_version: number;
  scope: GatewayConfigScope;
  poll_interval_s: number;
  push_interval_s: number;
  sources: GatewayConfigSource[];
  /** Keyed by profile reference. */
  profiles: {
    [key: string]: GatewayConfigProfile;
  };
  /** Sources to probe; answer through discovery with `probe`. */
  scans: GatewayConfigScan[];
};
export type AgentTelemetryConfigTelemetryGatewayConfigDetailResponse = {
  data: GatewayConfig;
};
export type TelemetryOperationError = {
  code: string;
  /** Index of the rejected reading in the operation. */
  reading?: number;
};
export type DiscoveryResult = {
  device_uid: string;
  /** discovered, refreshed, known (already claimed) or rejected. */
  status: string;
  errors: TelemetryOperationError[];
};
export type DiscoveryReportResult = {
  results: DiscoveryResult[];
};
export type AgentTelemetryDiscoveriesTelemetryDiscoveryReportResultDetailResponse =
  {
    data: DiscoveryReportResult;
  };
export type DiscoveredDevice = {
  /** Source kind, e.g. modbus_tcp. */
  kind: string;
  /** MAC address or serial number. */
  device_uid: string;
  address?: string;
  manufacturer?: string;
  model?: string;
  /** Scan findings, only when the configuration listed the device in `scans` (Modbus: {unit_ids: [...]}); at most 8 KiB. */
  probe?: {
    [key: string]: any;
  } | null;
};
export type DiscoveryReport = {
  devices: DiscoveredDevice[];
};
export type TelemetryOperationResult = {
  /** accepted, duplicate, partially_accepted or rejected. */
  status: string;
  errors: TelemetryOperationError[];
};
export type TelemetryIngestResult = {
  results: TelemetryOperationResult[];
  /** Re-pull the configuration when this is newer. */
  config_version: number;
};
export type AgentTelemetryIngestTelemetryTelemetryIngestResultDetailResponse = {
  data: TelemetryIngestResult;
};
export type TelemetryBulkModeEnum = "partial";
export type TelemetryReadingStatusEnum = "ok" | "no_response" | "error";
export type TelemetryReading = {
  channel_id: number;
  value?: string | null;
  status?: TelemetryReadingStatusEnum;
  profile_version?: string;
};
export type TelemetrySample = {
  device_uid: string;
  /** One per source poll cycle; persisted before the first send. */
  sample_id: string;
  observed_at: string;
  config_version?: number;
  readings: TelemetryReading[];
};
export type TelemetryOperation = {
  data: TelemetrySample;
};
export type TelemetryBulk = {
  mode: TelemetryBulkModeEnum;
  operations: TelemetryOperation[];
};
export type AgentUserAccessData = {
  /** The account's username as stored, or the requested one if unknown. */
  username: string;
  /** False when no account has this username. */
  is_known: boolean;
  /** False for an unknown or deactivated account. */
  is_active: boolean;
  /** True when the person holds lab operations authority (lab coordinator or administrator). */
  is_lab_operator: boolean;
};
export type AgentUserAccessResponse = {
  data: AgentUserAccessData;
};
export type AgentUserAccessRequest = {
  /** Username of the person signing in on this computer. */
  username: string;
};
export type AadLoginResponse = {
  username: string;
  access: string;
  is_active: boolean;
  csrf_token?: string;
};
export type AadLoginSerializerAadLoginResponseDetailResponse = {
  data: AadLoginResponse;
};
export type AadLogin = {};
export type AadLoginWrite = {
  id_token: string;
  /** The browser's random secret; the ID token's nonce is base64url(SHA-256(nonce_secret)). */
  nonce_secret: string;
};
export type PaginationMeta = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type AgentListMeta = {
  pagination: PaginationMeta;
};
export type AgentListResponse = {
  data: AgentIdentity[];
  meta: AgentListMeta;
};
export type AgentListResponseRead = {
  data: AgentIdentityRead[];
  meta: AgentListMeta;
};
export type EnrollmentGrantIssued = {
  agent_uid: string;
  equipment_uid: string;
  grant: string;
  expires_at: string;
};
export type EnrollmentGrantIssuedResponse = {
  data: EnrollmentGrantIssued;
};
export type CreateAgentGrantRequest = {
  equipment_uid: string;
  ttl_minutes?: number;
};
export type UserReference = {};
export type UserReferenceRead = {
  id: number;
  username: string;
  display_name: string;
};
export type EnrollmentGrant = {
  id: number;
  expires_at: string;
  used_at: string | null;
  revoked_at: string | null;
  created_at: string;
  created_by: UserReference | null;
};
export type EnrollmentGrantRead = {
  id: number;
  status: ChoiceRead;
  expires_at: string;
  used_at: string | null;
  revoked_at: string | null;
  created_at: string;
  created_by: UserReferenceRead | null;
};
export type EnrollmentGrantListResponse = {
  data: EnrollmentGrant[];
  meta: AgentListMeta;
};
export type EnrollmentGrantListResponseRead = {
  data: EnrollmentGrantRead[];
  meta: AgentListMeta;
};
export type CreateGrantForAgentRequest = {
  ttl_minutes?: number;
};
export type EnrollmentGrantResponse = {
  data: EnrollmentGrant;
};
export type EnrollmentGrantResponseRead = {
  data: EnrollmentGrantRead;
};
export type CsrfTokenResponse = {
  csrf_token: string;
};
export type CsrfTokenSerializerCsrfTokenResponseDetailResponse = {
  data: CsrfTokenResponse;
};
export type BenchGroupSummary = {
  id: number;
  name: string;
  bench_group_name?: string;
  total_benches: number;
  active_benches: number;
  entries?: number;
};
export type BenchGroupSummarySerializersBenchGroupSummaryListResponse = {
  data: BenchGroupSummary[];
};
export type ReportPeriod = {
  starts_at: string;
  ends_at: string;
};
export type BookedVsUsedBench = {
  booked_hours: number;
};
export type BookedVsUsedBenchRead = {
  bench: LabsNamedReferenceRead;
  booked_hours: number;
};
export type BookedVsUsed = {
  period: ReportPeriod;
  total_booked_hours: number;
  total_used_hours: number;
  used_to_booked_ratio: number | null;
  official_working_hours: number;
  benches: BookedVsUsedBench[];
};
export type BookedVsUsedRead = {
  period: ReportPeriod;
  total_booked_hours: number;
  total_used_hours: number;
  used_to_booked_ratio: number | null;
  official_working_hours: number;
  benches: BookedVsUsedBenchRead[];
};
export type BookedVsUsedAnalyticsSerializersBookedVsUsedDetailResponse = {
  data: BookedVsUsed;
};
export type BookedVsUsedAnalyticsSerializersBookedVsUsedDetailResponseRead = {
  data: BookedVsUsedRead;
};
export type AnalyticsCountTrend = {
  count: number;
  trend: number;
};
export type AnalyticsAggregatedLog = {
  date?: string;
  year?: number;
  week?: number;
  month?: number;
  quarter?: number;
  count: number;
};
export type BookingCountAnalyticsResponsePayload =
  AnalyticsCountTrend | AnalyticsAggregatedLog[];
export type BookingCountAnalyticsResponse = {
  data: BookingCountAnalyticsResponsePayload;
};
export type EquipmentAvailabilityItem = {
  uptime_percent: number;
  unavailable_hours: number;
  outage_count: number;
  current_status: string;
};
export type EquipmentAvailabilityItemRead = {
  equipment: LabsNamedReferenceRead;
  uptime_percent: number;
  unavailable_hours: number;
  outage_count: number;
  current_status: string;
};
export type EquipmentAvailability = {
  period: ReportPeriod;
  equipment_count: number;
  average_uptime_percent: number | null;
  items: EquipmentAvailabilityItem[];
};
export type EquipmentAvailabilityRead = {
  period: ReportPeriod;
  equipment_count: number;
  average_uptime_percent: number | null;
  items: EquipmentAvailabilityItemRead[];
};
export type EquipmentAvailabilityAnalyticsSerializersEquipmentAvailabilityDetailResponse =
  {
    data: EquipmentAvailability;
  };
export type EquipmentAvailabilityAnalyticsSerializersEquipmentAvailabilityDetailResponseRead =
  {
    data: EquipmentAvailabilityRead;
  };
export type FinancePeriod = {
  /** Inclusive instant at local first-month midnight, represented in UTC. */
  starts_at: string;
  /** Exclusive instant at local midnight starting month_lt, represented in UTC. */
  ends_at: string;
};
export type FinanceMoney = {
  /** Exact decimal string, two source-stored decimal places. */
  amount: string;
  currency: string;
};
export type FinanceTotals = {
  payments: FinanceMoney;
  /** Negative cash-flow contribution of refunds. */
  refunds: FinanceMoney;
  /** Payments plus signed refunds; may be negative. */
  net: FinanceMoney;
  transaction_count: number;
};
export type FinanceSources = {
  expense: FinanceTotals;
  procurement: FinanceTotals;
};
export type FinanceBreakdownItem = {
  payments: FinanceMoney;
  /** Negative cash-flow contribution of refunds. */
  refunds: FinanceMoney;
  /** Payments plus signed refunds; may be negative. */
  net: FinanceMoney;
  transaction_count: number;
  /** Expense-owned type, or procurement for requisitions with no expense type. */
  expense_type: string;
};
export type FinanceBreakdownItemRead = {
  payments: FinanceMoney;
  /** Negative cash-flow contribution of refunds. */
  refunds: FinanceMoney;
  /** Payments plus signed refunds; may be negative. */
  net: FinanceMoney;
  transaction_count: number;
  /** Expense-owned type, or procurement for requisitions with no expense type. */
  expense_type: string;
  source: ChoiceRead;
};
export type FinanceBreakdown = {
  currency: string;
  /** First month in the report (YYYY-MM), the requested month_gte. */
  start_month: string;
  /** Last month in the report (YYYY-MM), the month before month_lt. */
  end_month: string;
  timezone: string;
  period: FinancePeriod;
  combined: FinanceTotals;
  sources: FinanceSources;
  items: FinanceBreakdownItem[];
};
export type FinanceBreakdownRead = {
  currency: string;
  /** First month in the report (YYYY-MM), the requested month_gte. */
  start_month: string;
  /** Last month in the report (YYYY-MM), the month before month_lt. */
  end_month: string;
  timezone: string;
  period: FinancePeriod;
  combined: FinanceTotals;
  sources: FinanceSources;
  items: FinanceBreakdownItemRead[];
};
export type FinanceBreakdownAnalyticsSerializersFinanceBreakdownDetailResponse =
  {
    data: FinanceBreakdown;
  };
export type FinanceBreakdownAnalyticsSerializersFinanceBreakdownDetailResponseRead =
  {
    data: FinanceBreakdownRead;
  };
export type FinanceProblemResponse = {
  error: ProblemDetail;
};
export type FinanceMonth = {
  month: string;
  combined: FinanceTotals;
  sources: FinanceSources;
};
export type FinanceMonthlyTrends = {
  currency: string;
  /** First month in the report (YYYY-MM), the requested month_gte. */
  start_month: string;
  /** Last month in the report (YYYY-MM), the month before month_lt. */
  end_month: string;
  timezone: string;
  period: FinancePeriod;
  combined: FinanceTotals;
  sources: FinanceSources;
  /** Chronological series, zero-filled for every requested month. */
  months: FinanceMonth[];
};
export type FinanceMonthlyTrendsAnalyticsSerializersFinanceMonthlyTrendsDetailResponse =
  {
    data: FinanceMonthlyTrends;
  };
export type FinanceSummary = {
  currency: string;
  /** First month in the report (YYYY-MM), the requested month_gte. */
  start_month: string;
  /** Last month in the report (YYYY-MM), the month before month_lt. */
  end_month: string;
  timezone: string;
  period: FinancePeriod;
  combined: FinanceTotals;
  sources: FinanceSources;
};
export type FinanceSummaryAnalyticsSerializersFinanceSummaryDetailResponse = {
  data: FinanceSummary;
};
export type LabCountAnalyticsResponsePayload =
  AnalyticsCountTrend | AnalyticsAggregatedLog[];
export type LabCountAnalyticsResponse = {
  data: LabCountAnalyticsResponsePayload;
};
export type LabEfficiency = {
  name: string;
  lab_name: string;
  computer_name: string;
  efficiency: number;
  duration: number;
  booking: number;
};
export type LabEfficiencySerializersLabEfficiencyListResponse = {
  data: LabEfficiency[];
};
export type EquipmentStatusSummary = {
  status: string;
  count: number;
  entries?: number;
};
export type EquipmentStatusSummarySerializersEquipmentStatusSummaryListResponse =
  {
    data: EquipmentStatusSummary[];
  };
export type LabUsageTimeframe = {
  timeslot: string;
  usage: number;
};
export type LabUsageTimeframeSerializersLabUsageTimeframeListResponse = {
  data: LabUsageTimeframe[];
};
export type LabVisitAnalyticsResponsePayload =
  AnalyticsCountTrend | AnalyticsAggregatedLog[];
export type LabVisitAnalyticsResponse = {
  data: LabVisitAnalyticsResponsePayload;
};
export type LabVisitLogResponse = {
  id?: number;
  facility_identifier?: string;
  occurred_at?: string;
};
export type LabVisitCreatedSerializersLabVisitLogResponseDetailResponse = {
  data: LabVisitLogResponse;
};
export type LabVisitLogCreate = {
  facility_identifier?: string;
  external_reference?: string;
};
export type LabsUidNamedReference = {};
export type LabsUidNamedReferenceRead = {
  id: number;
  uid: string;
  name: string;
};
export type NoShowRow = {
  /** Set when group_by=user. */
  user: UserReference | null;
  /** Set when group_by=bench. */
  bench: LabsUidNamedReference | null;
  /** Approved bookings that started in the window, not cancelled. */
  bookings: number;
  /** Of those, the ones nobody checked in to (expired). */
  no_shows: number;
  no_show_rate: number;
};
export type NoShowRowRead = {
  /** Set when group_by=user. */
  user: UserReferenceRead | null;
  /** Set when group_by=bench. */
  bench: LabsUidNamedReferenceRead | null;
  /** Approved bookings that started in the window, not cancelled. */
  bookings: number;
  /** Of those, the ones nobody checked in to (expired). */
  no_shows: number;
  no_show_rate: number;
};
export type NoShowReport = {
  period: ReportPeriod;
  group_by: string;
  total_bookings: number;
  total_no_shows: number;
  rows: NoShowRow[];
};
export type NoShowReportRead = {
  period: ReportPeriod;
  group_by: string;
  total_bookings: number;
  total_no_shows: number;
  rows: NoShowRowRead[];
};
export type NoShowReportSerializersNoShowReportDetailResponse = {
  data: NoShowReport;
};
export type NoShowReportSerializersNoShowReportDetailResponseRead = {
  data: NoShowReportRead;
};
export type ProjectUsage = {
  project_name: string;
  usage: number;
};
export type ProjectUsageSerializersProjectUsageListResponse = {
  data: ProjectUsage[];
};
export type StorageQuotaList = {
  username?: string;
  account_identifier: string;
  account_display_name?: string;
  computer_identifier?: string;
  used?: number;
  used_gibibytes: number;
  quota?: number;
  quota_gibibytes: number;
  utilization_percent: number;
  measured_at: string;
};
export type StorageQuotaListSerializersStorageQuotaListListResponse = {
  data: StorageQuotaList[];
};
export type StorageQuotaCreatedSerializersStorageQuotaListDetailResponse = {
  data: StorageQuotaList;
};
export type StorageQuotaCreate = {
  account_identifier?: string;
  username?: string;
  used_gibibytes?: string;
  used?: string;
  quota_gibibytes?: string;
  quota?: string;
  computer_identifier?: string;
  computer_sku?: string;
  account_display_name?: string;
  user_displayname?: string;
  source?: string;
};
export type UserBookingEfficiency = {
  remote_user: string;
  efficiency: number;
  remote_user_displayname?: string;
};
export type UserBookingEfficiencySerializersUserBookingEfficiencyListResponse =
  {
    data: UserBookingEfficiency[];
  };
export type UserCountAnalyticsResponsePayload =
  AnalyticsCountTrend | AnalyticsAggregatedLog[];
export type UserCountAnalyticsResponse = {
  data: UserCountAnalyticsResponsePayload;
};
export type UserLabUsage = {
  remote_user: string;
  usage: number;
  remote_user_displayname?: string;
};
export type UserLabUsageSerializersUserLabUsageListResponse = {
  data: UserLabUsage[];
};
export type AuditCatalogItem = {};
export type AuditNamedRelation = {};
export type AuditNamedRelationRead = {
  id: number;
  name: string;
};
export type AuditCatalogHierarchy = {};
export type AuditUidRelation = {};
export type AuditUidRelationRead = {
  id: number;
  uid: string;
  name: string;
};
export type AuditCatalogHierarchyRead = {
  building: AuditNamedRelationRead | null;
  room: AuditUidRelationRead | null;
  station: AuditUidRelationRead | null;
  bench: AuditUidRelationRead | null;
  parent_uid: string | null;
  location_path: string;
};
export type AuditCatalogLastAudit = {};
export type AuditCatalogLastAuditRead = {
  audited_at: string;
  result: ChoiceRead;
};
export type AuditCatalogItemRead = {
  id: number;
  uid: string;
  resource_type: ChoiceRead;
  sku: string;
  name: string;
  serial_number: string;
  /** Equipment LOG label printed on the asset; empty for other types. */
  log_label: string;
  status: string;
  condition: string;
  category: AuditNamedRelationRead | null;
  kind: AuditNamedRelationRead | null;
  department: AuditNamedRelationRead | null;
  group: AuditNamedRelationRead | null;
  owner: UserReferenceRead | null;
  hierarchy: AuditCatalogHierarchyRead;
  location: string;
  expires_at: string | null;
  last_audit: AuditCatalogLastAuditRead | null;
  updated_at: string;
  is_deleted: boolean;
};
export type AuditCatalogPagination = {
  count: number | null;
  page_size: number;
  next_cursor: string | null;
  previous_cursor: string | null;
};
export type AuditCatalogMeta = {
  pagination: AuditCatalogPagination;
  sync_started_at: string;
};
export type AuditCatalogResponse = {
  data: AuditCatalogItem[];
  meta: AuditCatalogMeta;
};
export type AuditCatalogResponseRead = {
  data: AuditCatalogItemRead[];
  meta: AuditCatalogMeta;
};
export type AuditSessionListSerializersAuditSessionPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type AuditSessionListSerializersAuditSessionPaginationMeta = {
  pagination: AuditSessionListSerializersAuditSessionPagination;
};
export type AuditSession = {
  title: string;
  notes?: string;
  started_at?: string;
  completed_at?: string | null;
};
export type Relation = {};
export type RelationRead = {
  id: number;
  name: string;
};
export type AuditSessionRead = {
  id: number;
  uid: string;
  title: string;
  notes?: string;
  status: ChoiceRead;
  scope_kind: ChoiceRead;
  root_kind: ChoiceRead | null;
  root_building: RelationRead | null;
  root_room: AuditUidRelationRead | null;
  root_station: AuditUidRelationRead | null;
  root_bench: AuditUidRelationRead | null;
  is_descendants_included: boolean;
  is_licenses_included: boolean;
  is_inactive_included: boolean;
  resource_types: ChoiceRead[];
  department: RelationRead | null;
  group: RelationRead | null;
  owner: UserReferenceRead | null;
  equipment_category: RelationRead | null;
  equipment_kind: RelationRead | null;
  bench_group: RelationRead | null;
  license_category: RelationRead | null;
  source_session: AuditNamedRelationRead | null;
  started_by: UserReferenceRead;
  started_at?: string;
  completed_by: UserReferenceRead | null;
  completed_at?: string | null;
  expected_count: number;
  audited_count: number;
  pending_count: number;
  pass_count: number;
  fail_count: number;
  missing_count: number;
  not_assessed_count: number;
  unexpected_count: number;
  progress_pct: number;
};
export type AuditSessionListSerializersAuditSessionPaginatedResponse = {
  meta: AuditSessionListSerializersAuditSessionPaginationMeta;
  data: AuditSession[];
};
export type AuditSessionListSerializersAuditSessionPaginatedResponseRead = {
  meta: AuditSessionListSerializersAuditSessionPaginationMeta;
  data: AuditSessionRead[];
};
export type AuditSessionCreateSerializersAuditSessionDetailResponse = {
  data: AuditSession;
};
export type AuditSessionCreateSerializersAuditSessionDetailResponseRead = {
  data: AuditSessionRead;
};
export type AuditScopeKindEnum = "container" | "filter" | "custom" | "all";
export type ResourceTypeEnum =
  "equipment" | "bench" | "station" | "room" | "license";
export type CreateAuditSessionRequest = {
  title?: string;
  notes?: string;
  scope_kind: AuditScopeKindEnum;
  root_building_id?: number | null;
  root_room_id?: number | null;
  root_station_id?: number | null;
  root_bench_id?: number | null;
  include_descendants?: boolean;
  include_licenses?: boolean;
  resource_types?: ResourceTypeEnum[];
  department_id?: number | null;
  group_id?: number | null;
  owner_id?: number | null;
  equipment_category_id?: number | null;
  equipment_kind_id?: number | null;
  bench_group_id?: number | null;
  license_category_id?: number | null;
  include_inactive?: boolean;
  resource_uids?: string[];
  source_session_id?: number | null;
};
export type AuditSessionDetailSerializersAuditSessionDetailResponse = {
  data: AuditSession;
};
export type AuditSessionDetailSerializersAuditSessionDetailResponseRead = {
  data: AuditSessionRead;
};
export type PatchedUpdateAuditSessionRequest = {
  title?: string;
  notes?: string;
};
export type AuditSessionCancelActionSerializersAuditSessionDetailResponse = {
  data: AuditSession;
};
export type AuditSessionCancelActionSerializersAuditSessionDetailResponseRead =
  {
    data: AuditSessionRead;
  };
export type AuditSessionActionRequest = {
  notes?: string | null;
};
export type AuditSessionCompleteActionSerializersAuditSessionDetailResponse = {
  data: AuditSession;
};
export type AuditSessionCompleteActionSerializersAuditSessionDetailResponseRead =
  {
    data: AuditSessionRead;
  };
export type AuditSessionItemListSerializersAuditSessionItemPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type AuditSessionItemListSerializersAuditSessionItemPaginationMeta = {
  pagination: AuditSessionItemListSerializersAuditSessionItemPagination;
};
export type AuditSessionItem = {
  resource_uid: string;
  resource_object_id: number;
  expected_parent_uid?: string | null;
  expected_sku?: string;
  expected_name?: string;
  expected_serial_number?: string;
  expected_location_path?: string;
  expected_category?: string;
  expected_department?: string;
  expected_group?: string;
  scanned_at?: string | null;
  remarks?: string;
};
export type AuditSessionItemRead = {
  id: number;
  resource_uid: string;
  resource_object_id: number;
  resource_type: ChoiceRead;
  membership: ChoiceRead;
  status: ChoiceRead;
  expected_parent_uid?: string | null;
  expected_sku?: string;
  expected_name?: string;
  expected_serial_number?: string;
  expected_location_path?: string;
  expected_category?: string;
  expected_department?: string;
  expected_group?: string;
  latest_audit_id: number | null;
  scanned_at?: string | null;
  scanned_by: UserReferenceRead | null;
  remarks?: string;
};
export type AuditSessionItemListSerializersAuditSessionItemPaginatedResponse = {
  meta: AuditSessionItemListSerializersAuditSessionItemPaginationMeta;
  data: AuditSessionItem[];
};
export type AuditSessionItemListSerializersAuditSessionItemPaginatedResponseRead =
  {
    meta: AuditSessionItemListSerializersAuditSessionItemPaginationMeta;
    data: AuditSessionItemRead[];
  };
export type AuditSessionScanResponse = {};
export type ResourceAuditItem = {
  remarks?: string;
  audited_at: string;
};
export type AuditedResource = {};
export type AuditedResourceRead = {
  id: number;
  uid: string;
  name: string;
  type: ResourceTypeEnum;
};
export type ResourceAuditItemRead = {
  id: number;
  resource: AuditedResourceRead;
  session: AuditNamedRelationRead | null;
  auditor: UserReferenceRead;
  result: ChoiceRead;
  remarks?: string;
  audited_at: string;
  created_at: string;
};
export type AuditSessionSummary = {};
export type AuditSessionTypeBreakdown = {};
export type AuditSessionTypeBreakdownRead = {
  resource_type: ChoiceRead;
  expected_count: number;
  pending_count: number;
  pass_count: number;
  fail_count: number;
  missing_count: number;
  not_assessed_count: number;
  unexpected_count: number;
};
export type AuditSessionSummaryRead = {
  expected_count: number;
  audited_count: number;
  pending_count: number;
  pass_count: number;
  fail_count: number;
  missing_count: number;
  not_assessed_count: number;
  unexpected_count: number;
  progress_pct: number;
  by_type: AuditSessionTypeBreakdownRead[];
};
export type AuditSessionScanResponseRead = {
  audit: ResourceAuditItemRead;
  item: AuditSessionItemRead;
  summary: AuditSessionSummaryRead;
};
export type AuditSessionScanCreateSerializersAuditSessionScanResponseDetailResponse =
  {
    data: AuditSessionScanResponse;
  };
export type AuditSessionScanCreateSerializersAuditSessionScanResponseDetailResponseRead =
  {
    data: AuditSessionScanResponseRead;
  };
export type ResourceAuditResultEnum =
  "PASS" | "FAIL" | "MISSING" | "NOT_ASSESSED";
export type RecordSessionScanRequest = {
  resource_uid: string;
  result: ResourceAuditResultEnum;
  remarks?: string;
  audited_at?: string | null;
};
export type AuditSessionSummaryDetailSerializersAuditSessionSummaryDetailResponse =
  {
    data: AuditSessionSummary;
  };
export type AuditSessionSummaryDetailSerializersAuditSessionSummaryDetailResponseRead =
  {
    data: AuditSessionSummaryRead;
  };
export type AuditScopePreview = {};
export type AuditScopeSampleItem = {};
export type AuditScopeSampleItemRead = {
  uid: string;
  resource_type: ChoiceRead;
  sku: string;
  name: string;
  location_path: string;
};
export type AuditSessionOverlap = {};
export type AuditSessionOverlapRead = {
  id: number;
  uid: string;
  title: string;
  status: ChoiceRead;
  started_at: string;
  started_by: UserReferenceRead;
};
export type AuditScopePreviewRead = {
  total_count: number;
  by_type: {
    [key: string]: number;
  };
  is_over_limit: boolean;
  limit: number;
  sample_items: AuditScopeSampleItemRead[];
  overlapping_sessions: AuditSessionOverlapRead[];
};
export type AuditScopePreviewDetailSerializersAuditScopePreviewDetailResponse =
  {
    data: AuditScopePreview;
  };
export type AuditScopePreviewDetailSerializersAuditScopePreviewDetailResponseRead =
  {
    data: AuditScopePreviewRead;
  };
export type AllResourceAuditListSerializersResourceAuditItemPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type AllResourceAuditListSerializersResourceAuditItemPaginationMeta = {
  pagination: AllResourceAuditListSerializersResourceAuditItemPagination;
};
export type AllResourceAuditListSerializersResourceAuditItemPaginatedResponse =
  {
    meta: AllResourceAuditListSerializersResourceAuditItemPaginationMeta;
    data: ResourceAuditItem[];
  };
export type AllResourceAuditListSerializersResourceAuditItemPaginatedResponseRead =
  {
    meta: AllResourceAuditListSerializersResourceAuditItemPaginationMeta;
    data: ResourceAuditItemRead[];
  };
export type ResourceAuditDetailSerializersResourceAuditItemDetailResponse = {
  data: ResourceAuditItem;
};
export type ResourceAuditDetailSerializersResourceAuditItemDetailResponseRead =
  {
    data: ResourceAuditItemRead;
  };
export type PatchedUpdateResourceAuditRequest = {
  result?: ResourceAuditResultEnum;
  remarks?: string;
  audited_at?: string | null;
};
export type BenchBookingSeries = {};
export type BenchBookingSeriesOccurrence = {};
export type LabsChoiceReference = {};
export type LabsChoiceReferenceRead = {
  value: string;
  label: string;
};
export type BenchBookingSeriesOccurrenceRead = {
  id: number;
  booking_code: string;
  creator: UserReferenceRead | null;
  bench: LabsUidNamedReferenceRead;
  starts_at: string;
  ends_at: string;
  /** When the booking was completed: when the user ended it, or its end time when the scheduled job completed it. Set exactly when the status is completed. ends_at keeps the booked end. */
  completed_at: string | null;
  status: LabsChoiceReferenceRead;
  approval_status: LabsChoiceReferenceRead;
  project: LabsNamedReferenceRead | null;
  reason: string;
  /** Id of the recurring series this booking belongs to, or null. */
  series: number | null;
  created_at: string;
  updated_at: string;
};
export type BenchBookingSeriesSkip = {};
export type BenchBookingProblem = {};
export type BenchBookingProblemRead = {
  /** Same code the create or update call returns. */
  code: string;
  field: string | null;
  message: string;
};
export type BenchBookingSeriesSkipRead = {
  starts_at: string;
  ends_at: string;
  problems: BenchBookingProblemRead[];
};
export type BenchBookingSeriesRead = {
  id: number;
  creator: UserReferenceRead | null;
  bench: LabsUidNamedReferenceRead;
  project: LabsNamedReferenceRead | null;
  reason: string;
  weekdays: number[];
  interval_weeks: number;
  start_date: string;
  end_date: string;
  start_time: string;
  end_time: string;
  time_zone: string;
  created_at: string;
  occurrences: BenchBookingSeriesOccurrenceRead[];
  /** Occurrences left out by skip_unavailable; empty on later reads. */
  skipped: BenchBookingSeriesSkipRead[];
};
export type BenchBookingSeriesCreateSerializersBenchBookingSeriesDetailResponse =
  {
    data: BenchBookingSeries;
  };
export type BenchBookingSeriesCreateSerializersBenchBookingSeriesDetailResponseRead =
  {
    data: BenchBookingSeriesRead;
  };
export type BenchBookingSeriesCreate = {
  bench_id: number;
  project_id: number;
  reason: string;
  /** ISO weekdays: 1 = Monday ... 7 = Sunday. */
  weekdays: number[];
  /** 1 = every week, 2 = every other week. */
  interval_weeks?: number;
  /** First date the series may start on. */
  start_date: string;
  /** Local start time of every occurrence. */
  start_time: string;
  /** Local end time, the same day. */
  end_time: string;
  /** Last date (inclusive). Give this or count. */
  end_date?: string;
  /** Number of occurrences. */
  count?: number;
  /** Book only the free occurrences. Without it, any occurrence that cannot be booked refuses the whole series (409 series_not_bookable) and nothing is stored. */
  skip_unavailable?: boolean;
};
export type BenchBookingSeriesDetailSerializersBenchBookingSeriesDetailResponse =
  {
    data: BenchBookingSeries;
  };
export type BenchBookingSeriesDetailSerializersBenchBookingSeriesDetailResponseRead =
  {
    data: BenchBookingSeriesRead;
  };
export type BenchBookingSeriesCancelResult = {};
export type BenchBookingSeriesCancelResultRead = {
  cancelled: BenchBookingSeriesOccurrenceRead[];
};
export type BenchBookingSeriesCancelActionSerializersBenchBookingSeriesCancelResultDetailResponse =
  {
    data: BenchBookingSeriesCancelResult;
  };
export type BenchBookingSeriesCancelActionSerializersBenchBookingSeriesCancelResultDetailResponseRead =
  {
    data: BenchBookingSeriesCancelResultRead;
  };
export type BenchBookingSeriesCancel = {
  /** Cancel this occurrence and all later ones. Omit to cancel all. */
  from_booking_id?: number;
  reason?: string;
};
export type BenchBookingSeriesCheck = {};
export type BenchBookingCheckResult = {};
export type BenchBookingAlternative = {};
export type BenchBookingAlternativeRead = {
  bench: LabsUidNamedReferenceRead;
  starts_at: string;
  ends_at: string;
};
export type BenchBookingCheckResultRead = {
  starts_at: string;
  ends_at: string;
  is_bookable: boolean;
  /** Approval the booking would have after the write; null when the period is invalid. */
  approval_status: LabsChoiceReferenceRead | null;
  problems: BenchBookingProblemRead[];
  /** Empty unless suggest_alternatives was sent. Free now, not held. */
  alternatives: BenchBookingAlternativeRead[];
};
export type BenchBookingSeriesCheckRead = {
  results: BenchBookingCheckResultRead[];
  can_book_all: boolean;
};
export type BenchBookingSeriesCheckActionSerializersBenchBookingSeriesCheckDetailResponse =
  {
    data: BenchBookingSeriesCheck;
  };
export type BenchBookingSeriesCheckActionSerializersBenchBookingSeriesCheckDetailResponseRead =
  {
    data: BenchBookingSeriesCheckRead;
  };
export type BenchBookingSeriesRule = {
  bench_id: number;
  project_id: number;
  reason: string;
  /** ISO weekdays: 1 = Monday ... 7 = Sunday. */
  weekdays: number[];
  /** 1 = every week, 2 = every other week. */
  interval_weeks?: number;
  /** First date the series may start on. */
  start_date: string;
  /** Local start time of every occurrence. */
  start_time: string;
  /** Local end time, the same day. */
  end_time: string;
  /** Last date (inclusive). Give this or count. */
  end_date?: string;
  /** Number of occurrences. */
  count?: number;
};
export type BenchBookingListSerializersBenchBookingPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type BenchBookingListSerializersBenchBookingPaginationMeta = {
  pagination: BenchBookingListSerializersBenchBookingPagination;
};
export type BenchBooking = {};
export type BenchBookingRead = {
  id: number;
  booking_code: string;
  creator: UserReferenceRead | null;
  bench: LabsUidNamedReferenceRead;
  starts_at: string;
  ends_at: string;
  /** When the booking was completed: when the user ended it, or its end time when the scheduled job completed it. Set exactly when the status is completed. ends_at keeps the booked end. */
  completed_at: string | null;
  status: LabsChoiceReferenceRead;
  approval_status: LabsChoiceReferenceRead;
  project: LabsNamedReferenceRead | null;
  reason: string;
  /** Id of the recurring series this booking belongs to, or null. */
  series: number | null;
  created_at: string;
  updated_at: string;
};
export type BenchBookingListSerializersBenchBookingPaginatedResponse = {
  meta: BenchBookingListSerializersBenchBookingPaginationMeta;
  data: BenchBooking[];
};
export type BenchBookingListSerializersBenchBookingPaginatedResponseRead = {
  meta: BenchBookingListSerializersBenchBookingPaginationMeta;
  data: BenchBookingRead[];
};
export type BenchBookingCreateSerializersBenchBookingDetailResponse = {
  data: BenchBooking;
};
export type BenchBookingCreateSerializersBenchBookingDetailResponseRead = {
  data: BenchBookingRead;
};
export type BenchBookingCreate = {
  bench_id: number;
  starts_at: string;
  ends_at: string;
  reason: string;
  project_id: number;
};
export type BenchBookingDetailSerializersBenchBookingDetailResponse = {
  data: BenchBooking;
};
export type BenchBookingDetailSerializersBenchBookingDetailResponseRead = {
  data: BenchBookingRead;
};
export type BenchBookingUpdateSerializersBenchBookingDetailResponse = {
  data: BenchBooking;
};
export type BenchBookingUpdateSerializersBenchBookingDetailResponseRead = {
  data: BenchBookingRead;
};
export type PatchedBenchBookingUpdate = {
  bench_id?: number;
  starts_at?: string;
  ends_at?: string;
  reason?: string;
  project_id?: number | null;
};
export type PatchedBenchBookingUpdateRead = {
  bench_id?: number;
  starts_at?: string;
  ends_at?: string;
  reason?: string;
  project_id?: number | null;
  status?: string;
};
export type BenchBookingApproveActionSerializersBenchBookingDetailResponse = {
  data: BenchBooking;
};
export type BenchBookingApproveActionSerializersBenchBookingDetailResponseRead =
  {
    data: BenchBookingRead;
  };
export type BenchBookingCancelActionSerializersBenchBookingDetailResponse = {
  data: BenchBooking;
};
export type BenchBookingCancelActionSerializersBenchBookingDetailResponseRead =
  {
    data: BenchBookingRead;
  };
export type BenchBookingCancelAction = {
  reason?: string;
};
export type BenchBookingCompleteActionSerializersBenchBookingDetailResponse = {
  data: BenchBooking;
};
export type BenchBookingCompleteActionSerializersBenchBookingDetailResponseRead =
  {
    data: BenchBookingRead;
  };
export type BenchSlotWatch = {};
export type SlotBusyPeriod = {
  starts_at: string;
  ends_at: string;
  /** The viewer's own booking. Other bookings are anonymous. */
  is_mine: boolean;
};
export type SlotAvailability = {
  window_starts_at: string;
  window_ends_at: string;
  busy_periods: SlotBusyPeriod[];
  next_free_starts_at: string | null;
  next_free_ends_at: string | null;
  /** Other users with an active alert on this bench and time. */
  watcher_count: number;
};
export type BenchSlotWatchRead = {
  id: number;
  bench: LabsUidNamedReferenceRead;
  starts_at: string;
  ends_at: string;
  /** Set when this alert follows one booking: you get one alert when it ends, whichever way. */
  followed_booking_id: number | null;
  /** For active alerts: busy blocks, next free time and how many others are watching. */
  availability: SlotAvailability | null;
  status: LabsChoiceReferenceRead;
  created_at: string;
  updated_at: string;
};
export type BenchBookingFollowActionSerializersBenchSlotWatchDetailResponse = {
  data: BenchSlotWatch;
};
export type BenchBookingFollowActionSerializersBenchSlotWatchDetailResponseRead =
  {
    data: BenchSlotWatchRead;
  };
export type BenchBookingRejectActionSerializersBenchBookingDetailResponse = {
  data: BenchBooking;
};
export type BenchBookingRejectActionSerializersBenchBookingDetailResponseRead =
  {
    data: BenchBookingRead;
  };
export type BenchBookingRejectAction = {
  reason: string;
};
export type BenchBookingCheck = {};
export type BenchBookingCheckRead = {
  results: BenchBookingCheckResultRead[];
  /** Whether every period is bookable now. */
  can_book_all: boolean;
};
export type BenchBookingCheckActionSerializersBenchBookingCheckDetailResponse =
  {
    data: BenchBookingCheck;
  };
export type BenchBookingCheckActionSerializersBenchBookingCheckDetailResponseRead =
  {
    data: BenchBookingCheckRead;
  };
export type BenchBookingCheckPeriod = {
  starts_at: string;
  ends_at: string;
};
export type BenchBookingCheckRequest = {
  booking_id?: number;
  bench_id?: number;
  starts_at?: string;
  ends_at?: string;
  project_id?: number;
  reason?: string;
  /** A series for a new booking: up to 10 periods, checked one by one. Replaces starts_at/ends_at. */
  occurrences?: BenchBookingCheckPeriod[];
  /** For a period that is not bookable: up to two other benches of the same type, then this bench's next free slot of the same length within a day. */
  suggest_alternatives?: boolean;
};
export type BenchBookingCalendarFeed = {};
export type BenchBookingCalendarFeedRead = {
  is_enabled: boolean;
  created_at: string | null;
  /** The secret feed URL; returned only by the reset action. Anyone with it can read your bookings. */
  url: string | null;
};
export type BenchBookingCalendarFeedSerializersBenchBookingCalendarFeedDetailResponse =
  {
    data: BenchBookingCalendarFeed;
  };
export type BenchBookingCalendarFeedSerializersBenchBookingCalendarFeedDetailResponseRead =
  {
    data: BenchBookingCalendarFeedRead;
  };
export type BenchBookingCalendarFeedDisableSerializersBenchBookingCalendarFeedDetailResponse =
  {
    data: BenchBookingCalendarFeed;
  };
export type BenchBookingCalendarFeedDisableSerializersBenchBookingCalendarFeedDetailResponseRead =
  {
    data: BenchBookingCalendarFeedRead;
  };
export type BenchBookingCalendarFeedResetSerializersBenchBookingCalendarFeedDetailResponse =
  {
    data: BenchBookingCalendarFeed;
  };
export type BenchBookingCalendarFeedResetSerializersBenchBookingCalendarFeedDetailResponseRead =
  {
    data: BenchBookingCalendarFeedRead;
  };
export type BenchBookingDetailByCodeSerializersBenchBookingDetailResponse = {
  data: BenchBooking;
};
export type BenchBookingDetailByCodeSerializersBenchBookingDetailResponseRead =
  {
    data: BenchBookingRead;
  };
export type BenchBookingUpdateByCodeSerializersBenchBookingDetailResponse = {
  data: BenchBooking;
};
export type BenchBookingUpdateByCodeSerializersBenchBookingDetailResponseRead =
  {
    data: BenchBookingRead;
  };
export type BenchBookingCancelByCodeActionSerializersBenchBookingDetailResponse =
  {
    data: BenchBooking;
  };
export type BenchBookingCancelByCodeActionSerializersBenchBookingDetailResponseRead =
  {
    data: BenchBookingRead;
  };
export type BenchBookingPolicy = {};
export type BenchSlotWatchPolicy = {};
export type BenchSlotWatchPolicyRead = {
  is_enabled: boolean;
  lead_minutes: number;
  max_active: number;
};
export type BenchBookingPolicyRead = {
  time_zone: string;
  min_duration_minutes: number;
  start_grace_minutes: number;
  approval_required_above_minutes: number;
  max_horizon_days: number | null;
  /** Upcoming or running bookings you may hold; null means no limit. */
  max_active_bookings: number | null;
  /** Booked hours per calendar week; null means no limit. */
  max_hours_per_week: number | null;
  /** Some bench types have their own limits; the check action reports them per bench. */
  has_bench_type_limits: boolean;
  is_computing_required: boolean;
  can_book_during_operator_downtime: boolean;
  can_manage_others_bookings: boolean;
  can_approve: boolean;
  slot_watch: BenchSlotWatchPolicyRead;
};
export type BenchBookingPolicySerializersBenchBookingPolicyDetailResponse = {
  data: BenchBookingPolicy;
};
export type BenchBookingPolicySerializersBenchBookingPolicyDetailResponseRead =
  {
    data: BenchBookingPolicyRead;
  };
export type LabProjectReferenceListSerializersLabProjectCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type LabProjectReferenceListSerializersLabProjectCatalogRecordPaginationMeta =
  {
    pagination: LabProjectReferenceListSerializersLabProjectCatalogRecordPagination;
  };
export type LabProjectCatalogRecord = {};
export type LabProjectCatalogRecordRead = {
  id: number;
  project_name: string;
  /** Short unique project code, e.g. a cost-center number. */
  code: string | null;
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
};
export type LabProjectReferenceListSerializersLabProjectCatalogRecordPaginatedResponse =
  {
    meta: LabProjectReferenceListSerializersLabProjectCatalogRecordPaginationMeta;
    data: LabProjectCatalogRecord[];
  };
export type LabProjectReferenceListSerializersLabProjectCatalogRecordPaginatedResponseRead =
  {
    meta: LabProjectReferenceListSerializersLabProjectCatalogRecordPaginationMeta;
    data: LabProjectCatalogRecordRead[];
  };
export type LabProjectReferenceCreateSerializersLabProjectCatalogRecordDetailResponse =
  {
    data: LabProjectCatalogRecord;
  };
export type LabProjectReferenceCreateSerializersLabProjectCatalogRecordDetailResponseRead =
  {
    data: LabProjectCatalogRecordRead;
  };
export type LabProjectCatalogCreate = {
  project_name: string;
  /** Short unique project code, e.g. a cost-center number. */
  code?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  is_active?: boolean;
};
export type LabProjectReferenceDetailSerializersLabProjectCatalogRecordDetailResponse =
  {
    data: LabProjectCatalogRecord;
  };
export type LabProjectReferenceDetailSerializersLabProjectCatalogRecordDetailResponseRead =
  {
    data: LabProjectCatalogRecordRead;
  };
export type BenchReferenceListSerializersBenchReferenceDataPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type BenchReferenceListSerializersBenchReferenceDataPaginationMeta = {
  pagination: BenchReferenceListSerializersBenchReferenceDataPagination;
};
export type BenchReferenceData = {};
export type BenchType = {};
export type BenchTypeRead = {
  id: number;
  name: string;
  description: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};
export type BenchGroup = {};
export type BenchGroupRead = {
  id: number;
  name: string;
  description: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};
export type BenchStationReference = {};
export type BenchStationReferenceRead = {
  id: number;
  uid: string;
  sku: string;
  name: string;
};
export type BenchReferenceDataRead = {
  types: BenchTypeRead[];
  groups: BenchGroupRead[];
  stations: BenchStationReferenceRead[];
  lifecycle_statuses: LabsChoiceReferenceRead[];
};
export type BenchReferenceListSerializersBenchReferenceDataPaginatedResponse = {
  meta: BenchReferenceListSerializersBenchReferenceDataPaginationMeta;
  data: BenchReferenceData[];
};
export type BenchReferenceListSerializersBenchReferenceDataPaginatedResponseRead =
  {
    meta: BenchReferenceListSerializersBenchReferenceDataPaginationMeta;
    data: BenchReferenceDataRead[];
  };
export type BenchGroupCreateSerializersBenchGroupDetailResponse = {
  data: BenchGroup;
};
export type BenchGroupCreateSerializersBenchGroupDetailResponseRead = {
  data: BenchGroupRead;
};
export type BenchReferenceWrite = {
  name: string;
  description?: string;
  is_active?: boolean;
};
export type BenchGroupDetailSerializersBenchGroupDetailResponse = {
  data: BenchGroup;
};
export type BenchGroupDetailSerializersBenchGroupDetailResponseRead = {
  data: BenchGroupRead;
};
export type BenchGroupUpdateSerializersBenchGroupDetailResponse = {
  data: BenchGroup;
};
export type BenchGroupUpdateSerializersBenchGroupDetailResponseRead = {
  data: BenchGroupRead;
};
export type PatchedBenchReferenceWrite = {
  name?: string;
  description?: string;
  is_active?: boolean;
};
export type CatalogOptionList = {};
export type CatalogOption = {};
export type CatalogOptionRead = {
  id: number;
  sku: string | null;
  name: string;
};
export type CatalogOptionListRead = {
  data: CatalogOptionRead[];
};
export type BenchSetupTemplateListSetupTemplatesBenchSetupTemplatePagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type BenchSetupTemplateListSetupTemplatesBenchSetupTemplatePaginationMeta =
  {
    pagination: BenchSetupTemplateListSetupTemplatesBenchSetupTemplatePagination;
  };
export type BenchSetupTemplate = {};
export type BenchSetupTemplateItem = {};
export type BenchSetupTemplateItemRead = {
  id: number;
  position: number;
  label: string;
  quantity: number;
  is_optional: boolean;
  category: LabsNamedReferenceRead | null;
  kind: LabsNamedReferenceRead | null;
  type: LabsNamedReferenceRead | null;
  manufacturer: LabsNamedReferenceRead | null;
  product_model: LabsNamedReferenceRead | null;
  /** The criteria as one line of text. */
  criteria: string;
};
export type BenchSetupTemplateRead = {
  id: number;
  name: string;
  description: string;
  bench_type: LabsNamedReferenceRead | null;
  is_active: boolean;
  items: BenchSetupTemplateItemRead[];
  created_at: string;
  updated_at: string;
};
export type BenchSetupTemplateListSetupTemplatesBenchSetupTemplatePaginatedResponse =
  {
    meta: BenchSetupTemplateListSetupTemplatesBenchSetupTemplatePaginationMeta;
    data: BenchSetupTemplate[];
  };
export type BenchSetupTemplateListSetupTemplatesBenchSetupTemplatePaginatedResponseRead =
  {
    meta: BenchSetupTemplateListSetupTemplatesBenchSetupTemplatePaginationMeta;
    data: BenchSetupTemplateRead[];
  };
export type BenchSetupTemplateCreateSetupTemplatesBenchSetupTemplateDetailResponse =
  {
    data: BenchSetupTemplate;
  };
export type BenchSetupTemplateCreateSetupTemplatesBenchSetupTemplateDetailResponseRead =
  {
    data: BenchSetupTemplateRead;
  };
export type BenchSetupTemplateItemWrite = {
  label?: string;
  quantity?: number;
  is_optional?: boolean;
  category_id?: number | null;
  kind_id?: number | null;
  type_id?: number | null;
  manufacturer_id?: number | null;
  product_model_id?: number | null;
};
export type BenchSetupTemplateWrite = {
  name: string;
  description?: string;
  bench_type_id?: number | null;
  is_active?: boolean;
  items: BenchSetupTemplateItemWrite[];
};
export type BenchSetupTemplateDetailSetupTemplatesBenchSetupTemplateDetailResponse =
  {
    data: BenchSetupTemplate;
  };
export type BenchSetupTemplateDetailSetupTemplatesBenchSetupTemplateDetailResponseRead =
  {
    data: BenchSetupTemplateRead;
  };
export type BenchSetupTemplateReplaceSetupTemplatesBenchSetupTemplateDetailResponse =
  {
    data: BenchSetupTemplate;
  };
export type BenchSetupTemplateReplaceSetupTemplatesBenchSetupTemplateDetailResponseRead =
  {
    data: BenchSetupTemplateRead;
  };
export type BenchSetupCheck = {};
export type BenchSetupLineCheck = {};
export type BenchSetupUnit = {};
export type BenchSetupUnitRead = {
  id: number;
  sku: string;
  name: string;
  kind: LabsNamedReferenceRead;
  product_model: LabsNamedReferenceRead | null;
};
export type BenchSetupCandidate = {};
export type BenchCandidateRestingPlace = {};
export type BenchCandidateRestingPlaceRead = {
  station: LabsNamedReferenceRead | null;
  room: LabsNamedReferenceRead | null;
  location_note: string;
};
export type BenchCandidateWarning = {};
export type BenchCandidateWarningRead = {
  /** broken, maintenance, calibration_overdue or reserved. */
  code: string;
  message: string;
};
export type BenchSetupCandidateRead = {
  id: number;
  uid: string;
  sku: string;
  name: string;
  category: LabsNamedReferenceRead;
  kind: LabsNamedReferenceRead;
  type: LabsNamedReferenceRead | null;
  manufacturer: LabsNamedReferenceRead | null;
  product_model: LabsNamedReferenceRead | null;
  serial_number: string;
  display_status: LabsChoiceReferenceRead;
  /** same_station, same_room, elsewhere or unknown (no recorded place). */
  proximity: LabsChoiceReferenceRead;
  resting_place: BenchCandidateRestingPlaceRead | null;
  reservation_starts_at: string | null;
  warnings: BenchCandidateWarningRead[];
};
export type BenchSetupLineCheckRead = {
  item: BenchSetupTemplateItemRead;
  /** on_bench (already set up), available (the inventory can fill it) or short (it cannot). */
  status: string;
  missing: number;
  on_bench: BenchSetupUnitRead[];
  /** Units to add, closest first. */
  ready: BenchSetupCandidateRead[];
  /** Every ready unit matching the line. */
  ready_count: number;
  /** A few matching units with a problem. */
  with_problems: BenchSetupCandidateRead[];
  with_problems_count: number;
};
export type BenchSetupCheckRead = {
  template: LabsNamedReferenceRead;
  bench: LabsNamedReferenceRead | null;
  /** Every required line is on the bench or can be filled from the inventory. */
  is_ready: boolean;
  lines: BenchSetupLineCheckRead[];
};
export type BenchSetupTemplateCheckSetupTemplatesBenchSetupCheckDetailResponse =
  {
    data: BenchSetupCheck;
  };
export type BenchSetupTemplateCheckSetupTemplatesBenchSetupCheckDetailResponseRead =
  {
    data: BenchSetupCheckRead;
  };
export type BenchSlotWatchListSerializersBenchSlotWatchPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type BenchSlotWatchListSerializersBenchSlotWatchPaginationMeta = {
  pagination: BenchSlotWatchListSerializersBenchSlotWatchPagination;
};
export type BenchSlotWatchListSerializersBenchSlotWatchPaginatedResponse = {
  meta: BenchSlotWatchListSerializersBenchSlotWatchPaginationMeta;
  data: BenchSlotWatch[];
};
export type BenchSlotWatchListSerializersBenchSlotWatchPaginatedResponseRead = {
  meta: BenchSlotWatchListSerializersBenchSlotWatchPaginationMeta;
  data: BenchSlotWatchRead[];
};
export type BenchSlotWatchCreateSerializersBenchSlotWatchDetailResponse = {
  data: BenchSlotWatch;
};
export type BenchSlotWatchCreateSerializersBenchSlotWatchDetailResponseRead = {
  data: BenchSlotWatchRead;
};
export type BenchSlotWatchCreate = {
  bench_id: number;
  starts_at: string;
  ends_at: string;
};
export type BenchSlotWatchDetailSerializersBenchSlotWatchDetailResponse = {
  data: BenchSlotWatch;
};
export type BenchSlotWatchDetailSerializersBenchSlotWatchDetailResponseRead = {
  data: BenchSlotWatchRead;
};
export type BenchSlotWatchCancelActionSerializersBenchSlotWatchDetailResponse =
  {
    data: BenchSlotWatch;
  };
export type BenchSlotWatchCancelActionSerializersBenchSlotWatchDetailResponseRead =
  {
    data: BenchSlotWatchRead;
  };
export type BenchTypeCreateSerializersBenchTypeDetailResponse = {
  data: BenchType;
};
export type BenchTypeCreateSerializersBenchTypeDetailResponseRead = {
  data: BenchTypeRead;
};
export type BenchTypeDetailSerializersBenchTypeDetailResponse = {
  data: BenchType;
};
export type BenchTypeDetailSerializersBenchTypeDetailResponseRead = {
  data: BenchTypeRead;
};
export type BenchTypeUpdateSerializersBenchTypeDetailResponse = {
  data: BenchType;
};
export type BenchTypeUpdateSerializersBenchTypeDetailResponseRead = {
  data: BenchTypeRead;
};
export type BenchListSerializersBenchPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type BenchListSerializersBenchPaginationMeta = {
  pagination: BenchListSerializersBenchPagination;
};
export type Bench = {};
export type ResourceLastAudit = {};
export type ResourceLastAuditRead = {
  audited_at: string;
  result: ChoiceRead;
};
export type LabsBenchRoomReference = {};
export type LabsBenchRoomReferenceRead = {
  id: number;
  uid: string;
  name: string;
  sku: string;
};
export type LabsAvailability = {};
export type LabsAvailabilitySource = {};
export type LabsAvailabilitySourceTypeEnum = "bench" | "station" | "room";
export type LabsAvailabilitySourceRead = {
  id: number;
  name: string;
  type: LabsAvailabilitySourceTypeEnum;
};
export type LabsAvailabilityRead = {
  status: ChoiceRead;
  /** The resource that blocks. */
  blocked_by: LabsAvailabilitySourceRead | null;
  condition: ChoiceRead | null;
  /** Lifecycle status, or the downtime reason, of blocked_by. */
  reason: ChoiceRead | null;
  /** Who may still book while unavailable: lab_operators (coordinators and administrators, every blocker is downtime open to lab operators) or closed. Empty when available. */
  booking_access: ChoiceRead | null;
};
export type BenchRead = {
  id: number;
  uid: string;
  sku: string;
  name: string;
  group: LabsNamedReferenceRead | null;
  department: LabsNamedReferenceRead | null;
  owner: UserReferenceRead | null;
  remark: string;
  image_url: string | null;
  /** Most recent audit (date and result); null when the resource has never been audited. */
  last_audit: ResourceLastAuditRead | null;
  type: LabsNamedReferenceRead | null;
  bench_group: LabsNamedReferenceRead | null;
  description: string;
  documentation_url: string;
  setup_location: LabsUidNamedReferenceRead | null;
  station_slot: LabsNamedReferenceRead | null;
  surface_width_mm: number | null;
  surface_depth_mm: number | null;
  shelf_count: number;
  layout_version: number;
  /** Room of the station the bench is set up on; null when the bench is unplaced or the station has no room. */
  room: LabsBenchRoomReferenceRead | null;
  lifecycle_status: LabsChoiceReferenceRead;
  condition: LabsChoiceReferenceRead;
  availability: LabsAvailabilityRead;
  activity_status: LabsChoiceReferenceRead;
  criticality: string;
  requested_power_w: number | null;
  requested_load_kg: number | null;
  requested_cooling_w: number | null;
  required_utilities: any;
  commissioning_date: string | null;
  rack_unit: number | null;
  rack_unit_height: number | null;
  /** front or rear; blank when not a shelf. */
  rack_face: string;
  created_at: string;
  updated_at: string;
  setup_location_path: string;
  is_favorite: boolean;
  equipment_count: number;
  equipment_url: string;
};
export type BenchListSerializersBenchPaginatedResponse = {
  meta: BenchListSerializersBenchPaginationMeta;
  data: Bench[];
};
export type BenchListSerializersBenchPaginatedResponseRead = {
  meta: BenchListSerializersBenchPaginationMeta;
  data: BenchRead[];
};
export type BenchCreateSerializersBenchDetailResponse = {
  data: Bench;
};
export type BenchCreateSerializersBenchDetailResponseRead = {
  data: BenchRead;
};
export type RackFaceEnum = "front" | "rear";
export type BlankEnum = "";
export type BenchCreate = {
  sku: string;
  name?: string;
  department_id?: number | null;
  group_id?: number | null;
  owner_id?: number | null;
  remark?: string;
  type_id?: number | null;
  bench_group_id?: number | null;
  description?: string;
  documentation_url?: string;
  setup_location_id?: number | null;
  station_slot_id?: number | null;
  surface_width_mm?: number | null;
  surface_depth_mm?: number | null;
  shelf_count?: number;
  criticality?: string;
  requested_power_w?: number | null;
  requested_load_kg?: number | null;
  requested_cooling_w?: number | null;
  required_utilities?: {
    [key: string]: any;
  };
  commissioning_date?: string | null;
  /** Lowest rack unit (1 = bottom) when the bench is a shelf in a rack station. Set with height and face. */
  rack_unit?: number | null;
  rack_unit_height?: number | null;
  rack_face?: RackFaceEnum | BlankEnum;
};
export type BenchResourceDetail = {};
export type BenchResourceDetailRead = {
  id: number;
  uid: string;
  sku: string;
  name: string;
  group: LabsNamedReferenceRead | null;
  department: LabsNamedReferenceRead | null;
  owner: UserReferenceRead | null;
  remark: string;
  image_url: string | null;
  /** Most recent audit (date and result); null when the resource has never been audited. */
  last_audit: ResourceLastAuditRead | null;
  type: LabsNamedReferenceRead | null;
  bench_group: LabsNamedReferenceRead | null;
  description: string;
  documentation_url: string;
  setup_location: LabsUidNamedReferenceRead | null;
  station_slot: LabsNamedReferenceRead | null;
  surface_width_mm: number | null;
  surface_depth_mm: number | null;
  shelf_count: number;
  layout_version: number;
  /** Room of the station the bench is set up on; null when the bench is unplaced or the station has no room. */
  room: LabsBenchRoomReferenceRead | null;
  lifecycle_status: LabsChoiceReferenceRead;
  condition: LabsChoiceReferenceRead;
  availability: LabsAvailabilityRead;
  activity_status: LabsChoiceReferenceRead;
  criticality: string;
  requested_power_w: number | null;
  requested_load_kg: number | null;
  requested_cooling_w: number | null;
  required_utilities: any;
  commissioning_date: string | null;
  rack_unit: number | null;
  rack_unit_height: number | null;
  /** front or rear; blank when not a shelf. */
  rack_face: string;
  created_at: string;
  updated_at: string;
  setup_location_path: string;
  is_favorite: boolean;
  equipment_count: number;
  equipment_url: string;
};
export type BenchDetailSerializersBenchResourceDetailDetailResponse = {
  data: BenchResourceDetail;
};
export type BenchDetailSerializersBenchResourceDetailDetailResponseRead = {
  data: BenchResourceDetailRead;
};
export type BenchReplaceSerializersBenchDetailResponse = {
  data: Bench;
};
export type BenchReplaceSerializersBenchDetailResponseRead = {
  data: BenchRead;
};
export type BenchUpdate = {
  sku: string;
  name?: string;
  department_id?: number | null;
  group_id?: number | null;
  owner_id?: number | null;
  remark?: string;
  type_id?: number | null;
  bench_group_id?: number | null;
  description?: string;
  documentation_url?: string;
  setup_location_id?: number | null;
  station_slot_id?: number | null;
  surface_width_mm?: number | null;
  surface_depth_mm?: number | null;
  shelf_count?: number;
  criticality?: string;
  requested_power_w?: number | null;
  requested_load_kg?: number | null;
  requested_cooling_w?: number | null;
  required_utilities?: {
    [key: string]: any;
  };
  commissioning_date?: string | null;
  /** Lowest rack unit (1 = bottom) when the bench is a shelf in a rack station. Set with height and face. */
  rack_unit?: number | null;
  rack_unit_height?: number | null;
  rack_face?: RackFaceEnum | BlankEnum;
};
export type BenchUpdateSerializersBenchDetailResponse = {
  data: Bench;
};
export type BenchUpdateSerializersBenchDetailResponseRead = {
  data: BenchRead;
};
export type PatchedBenchUpdate = {
  sku?: string;
  name?: string;
  department_id?: number | null;
  group_id?: number | null;
  owner_id?: number | null;
  remark?: string;
  type_id?: number | null;
  bench_group_id?: number | null;
  description?: string;
  documentation_url?: string;
  setup_location_id?: number | null;
  station_slot_id?: number | null;
  surface_width_mm?: number | null;
  surface_depth_mm?: number | null;
  shelf_count?: number;
  criticality?: string;
  requested_power_w?: number | null;
  requested_load_kg?: number | null;
  requested_cooling_w?: number | null;
  required_utilities?: {
    [key: string]: any;
  };
  commissioning_date?: string | null;
  /** Lowest rack unit (1 = bottom) when the bench is a shelf in a rack station. Set with height and face. */
  rack_unit?: number | null;
  rack_unit_height?: number | null;
  rack_face?: RackFaceEnum | BlankEnum;
};
export type BenchLifecycleChangeSerializersBenchDetailResponse = {
  data: Bench;
};
export type BenchLifecycleChangeSerializersBenchDetailResponseRead = {
  data: BenchRead;
};
export type LifecycleStatusEnum = "planned" | "in_service" | "retired";
export type BenchLifecycleWrite = {
  lifecycle_status: LifecycleStatusEnum;
};
export type BenchFavorite = {};
export type BenchFavoriteRead = {
  id: number;
  bench: LabsUidNamedReferenceRead;
  created_at: string;
};
export type BenchFavoriteSerializersBenchFavoriteDetailResponse = {
  data: BenchFavorite;
};
export type BenchFavoriteSerializersBenchFavoriteDetailResponseRead = {
  data: BenchFavoriteRead;
};
export type BenchForceDeleteResult = {};
export type BenchForceDeleteReleased = {};
export type BenchForceDeleteReleasedRead = {
  equipment: number;
  bookings: number;
};
export type BenchForceDeleteResultRead = {
  id: number;
  released: BenchForceDeleteReleasedRead;
};
export type BenchForceDeletedSerializersBenchForceDeleteResultDetailResponse = {
  data: BenchForceDeleteResult;
};
export type BenchForceDeletedSerializersBenchForceDeleteResultDetailResponseRead =
  {
    data: BenchForceDeleteResultRead;
  };
export type BenchForceDelete = {
  /** Operator reason for force-deleting this bench, unassigning equipment, and cancelling active bookings. */
  reason: string;
  /** Must be true to confirm force deletion. */
  confirm: boolean;
};
export type BenchPlaceActionSerializersBenchDetailResponse = {
  data: Bench;
};
export type BenchPlaceActionSerializersBenchDetailResponseRead = {
  data: BenchRead;
};
export type BenchPlacement = {
  setup_location_id?: number | null;
  station_slot_id?: number | null;
};
export type BenchPlacementSerializersBenchDetailResponse = {
  data: Bench;
};
export type BenchPlacementSerializersBenchDetailResponseRead = {
  data: BenchRead;
};
export type PatchedBenchPlacement = {
  setup_location_id?: number | null;
  station_slot_id?: number | null;
};
export type BenchEquipmentListSerializersBenchSetupEquipmentPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type BenchEquipmentListSerializersBenchSetupEquipmentPaginationMeta = {
  pagination: BenchEquipmentListSerializersBenchSetupEquipmentPagination;
};
export type BenchSetupEquipment = {};
export type BenchSetupEquipmentRead = {
  id: number;
  equipment: LabsUidNamedReferenceRead;
  equipment_kind: LabsNamedReferenceRead | null;
  role: string;
  position: number;
  is_monitored: boolean;
  assigned_at: string;
};
export type BenchEquipmentListSerializersBenchSetupEquipmentPaginatedResponse =
  {
    meta: BenchEquipmentListSerializersBenchSetupEquipmentPaginationMeta;
    data: BenchSetupEquipment[];
  };
export type BenchEquipmentListSerializersBenchSetupEquipmentPaginatedResponseRead =
  {
    meta: BenchEquipmentListSerializersBenchSetupEquipmentPaginationMeta;
    data: BenchSetupEquipmentRead[];
  };
export type BenchEquipmentCandidateListSerializersBenchEquipmentCandidatePagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type BenchEquipmentCandidateListSerializersBenchEquipmentCandidatePaginationMeta =
  {
    pagination: BenchEquipmentCandidateListSerializersBenchEquipmentCandidatePagination;
  };
export type BenchEquipmentCandidate = {};
export type BenchEquipmentCandidateRead = {
  id: number;
  uid: string;
  sku: string;
  name: string;
  category: LabsNamedReferenceRead;
  kind: LabsNamedReferenceRead;
  type: LabsNamedReferenceRead | null;
  manufacturer: LabsNamedReferenceRead | null;
  product_model: LabsNamedReferenceRead | null;
  serial_number: string;
  display_status: LabsChoiceReferenceRead;
  /** same_station, same_room, elsewhere or unknown (no recorded place). */
  proximity: LabsChoiceReferenceRead;
  resting_place: BenchCandidateRestingPlaceRead | null;
  reservation_starts_at: string | null;
  warnings: BenchCandidateWarningRead[];
};
export type BenchEquipmentCandidateListSerializersBenchEquipmentCandidatePaginatedResponse =
  {
    meta: BenchEquipmentCandidateListSerializersBenchEquipmentCandidatePaginationMeta;
    data: BenchEquipmentCandidate[];
  };
export type BenchEquipmentCandidateListSerializersBenchEquipmentCandidatePaginatedResponseRead =
  {
    meta: BenchEquipmentCandidateListSerializersBenchEquipmentCandidatePaginationMeta;
    data: BenchEquipmentCandidateRead[];
  };
export type ResourceImage = {};
export type ResourceImageRead = {
  image_url: string | null;
};
export type ResourceImageResourceImagesResourceImageDetailResponse = {
  data: ResourceImage;
};
export type ResourceImageResourceImagesResourceImageDetailResponseRead = {
  data: ResourceImageRead;
};
export type ResourceImageUpload = {
  /** JPEG, PNG, GIF or WebP, at most 5 MB. The type is detected from the content. */
  file: Blob;
};
export type BenchLayoutSurface = {
  level: number;
  name: string;
  width_mm: number;
  depth_mm: number;
  origin_x_mm: number;
  origin_y_mm: number;
  height_mm: number;
  source: string;
  compartment_id: string | null;
  holds: string | null;
  clear_height_mm: number | null;
  mount_visual_model_id: number | null;
};
export type BenchLayoutPosition = {
  x_mm: number;
  y_mm: number;
  level: number;
  rotation_deg: number;
};
export type BenchLayoutFootprint = {
  width: number;
  depth: number;
};
export type BenchLayoutItem = {
  equipment_id: number;
  assignment_id: number;
  position: BenchLayoutPosition | null;
  category: string | null;
  footprint_mm: BenchLayoutFootprint;
  height_mm: number | null;
  is_out_of_bounds: boolean;
};
export type BenchLayoutItemRead = {
  equipment_id: number;
  assignment_id: number;
  position: BenchLayoutPosition | null;
  category: string | null;
  footprint_mm: BenchLayoutFootprint;
  height_mm: number | null;
  dimensions_source: ChoiceRead;
  is_out_of_bounds: boolean;
};
export type BenchLayoutWarning = {
  code: string;
  equipment_ids: number[];
};
export type BenchLayoutActor = {
  id: number;
  name: string;
};
export type BenchLayout = {
  bench_id: number;
  version: number;
  revision: string;
  surfaces: BenchLayoutSurface[];
  items: BenchLayoutItem[];
  warnings: BenchLayoutWarning[];
  updated_at: string | null;
  updated_by: BenchLayoutActor | null;
  can_edit: boolean;
};
export type BenchLayoutRead = {
  bench_id: number;
  version: number;
  revision: string;
  surfaces: BenchLayoutSurface[];
  items: BenchLayoutItemRead[];
  warnings: BenchLayoutWarning[];
  updated_at: string | null;
  updated_by: BenchLayoutActor | null;
  can_edit: boolean;
};
export type BenchLayoutReadLayoutBenchLayoutDetailResponse = {
  data: BenchLayout;
};
export type BenchLayoutReadLayoutBenchLayoutDetailResponseRead = {
  data: BenchLayoutRead;
};
export type BenchLayoutSaveLayoutBenchLayoutDetailResponse = {
  data: BenchLayout;
};
export type BenchLayoutSaveLayoutBenchLayoutDetailResponseRead = {
  data: BenchLayoutRead;
};
export type BenchLayoutPlacement = {
  equipment_id: number;
  assignment_id: number;
  position: BenchLayoutPosition | null;
};
export type BenchLayoutWrite = {
  version: number;
  revision: string;
  items: BenchLayoutPlacement[];
};
export type LeaderboardAssessmentPeriod = {
  /** Start of the period (included). */
  starts_at: string;
  /** End of the period (excluded). */
  ends_at: string;
};
export type LeaderboardAssessmentKpi = {
  /** 0-1; null when the KPI does not apply. */
  value: number | null;
  /** Same KPI in the previous period. */
  previous_value: number | null;
  /** 0-1 target; a ceiling when is_higher_better is false. */
  target: number;
  is_higher_better: boolean;
  /** Weight in the overall score. */
  weight: number;
};
export type LeaderboardAssessmentKpiRead = {
  kpi: ChoiceRead;
  /** 0-1; null when the KPI does not apply. */
  value: number | null;
  /** Same KPI in the previous period. */
  previous_value: number | null;
  /** 0-1 target; a ceiling when is_higher_better is false. */
  target: number;
  is_higher_better: boolean;
  /** Weight in the overall score. */
  weight: number;
  status: ChoiceRead;
};
export type LeaderboardAssessmentStrength = {
  text: string;
};
export type LeaderboardAssessmentStrengthRead = {
  kpi: ChoiceRead;
  text: string;
};
export type LeaderboardAssessmentDevelopmentArea = {
  /** The finding, with the figure behind it. */
  text: string;
  /** The recommended action. */
  recommendation: string;
};
export type LeaderboardAssessmentDevelopmentAreaRead = {
  kpi: ChoiceRead;
  severity: ChoiceRead;
  /** The finding, with the figure behind it. */
  text: string;
  /** The recommended action. */
  recommendation: string;
};
export type LeaderboardAssessment = {
  period: LeaderboardAssessmentPeriod;
  previous_period: LeaderboardAssessmentPeriod;
  /** Weighted KPI score 0-100; null with too little data. */
  score: number | null;
  /** Score of the previous period. */
  previous_score: number | null;
  summary: string;
  total_sessions: number;
  total_bookings: number;
  kpis: LeaderboardAssessmentKpi[];
  strengths: LeaderboardAssessmentStrength[];
  development_areas: LeaderboardAssessmentDevelopmentArea[];
};
export type LeaderboardAssessmentRead = {
  period: LeaderboardAssessmentPeriod;
  previous_period: LeaderboardAssessmentPeriod;
  rating: ChoiceRead;
  /** Weighted KPI score 0-100; null with too little data. */
  score: number | null;
  /** Score of the previous period. */
  previous_score: number | null;
  summary: string;
  total_sessions: number;
  total_bookings: number;
  kpis: LeaderboardAssessmentKpiRead[];
  strengths: LeaderboardAssessmentStrengthRead[];
  development_areas: LeaderboardAssessmentDevelopmentAreaRead[];
};
export type BenchAssessmentSerializersAssessmentDetailResponse = {
  data: LeaderboardAssessment;
};
export type BenchAssessmentSerializersAssessmentDetailResponseRead = {
  data: LeaderboardAssessmentRead;
};
export type LabProfile = {
  id: number;
  name: string;
  sku?: string;
  total_sessions: number;
  active_users: number;
  top_projects?: string[];
};
export type LabProfileSerializersLabProfileDetailResponse = {
  data: LabProfile;
};
export type Selection = {
  id: number;
  name: string;
  /** Model stored on this resource. */
  visual_model_id: number | null;
  /** Model shown on the 3D dashboard after inheriting catalog defaults. */
  effective_visual_model_id: number | null;
  /** 'own', or the catalog the shown model is inherited from (station_type, product_model, equipment_category); null when no model applies. */
  origin: string | null;
  /** Problems with the shown model that do not block saving, e.g. a cabinet model on a rack station. */
  warnings?: string[];
};
export type VisualModelSelectionSerializersSelectionDetailResponse = {
  data: Selection;
};
export type SelectionWrite = {
  /** Library model to show, or null to inherit or show none. */
  visual_model_id: number | null;
};
export type WeeklyUsageSlot = {
  day: number;
  hour: number;
  usage: number;
};
export type LabWeeklyUsageSerializersWeeklyUsageSlotListResponse = {
  data: WeeklyUsageSlot[];
};
export type MappingConditions = {
  /** Mean of current temperature channels. */
  temperature_c: number | null;
  /** Mean of current humidity channels. */
  humidity_percent: number | null;
  /** Sum of current power channels. */
  power_w: number | null;
  /** Newest reading included. */
  observed_at: string | null;
  channel_count: number;
};
export type MappingRoom = {
  id: number;
  uid: string;
  sku: string;
  name: string;
  layout_rows: number | null;
  layout_columns: number | null;
  length_m?: string | null;
  width_m?: string | null;
  /** Clear height to the ceiling. */
  usable_height_m?: string | null;
  /** Rated floor load in kN/m². */
  floor_load_kn_m2?: string | null;
  /** Walls, door and window openings and columns in mm; {} if not recorded. */
  geometry?: any;
  /** Raised-floor tiles that are not solid; {} if not recorded. */
  floor_tiles?: any;
  conditions?: MappingConditions | null;
};
export type MappingRoomSlot = {
  id: number;
  room_id: number;
  row_index: number;
  col_index: number;
  slot_code: string;
  x_mm: number | null;
  y_mm: number | null;
  width_mm: number | null;
  depth_mm: number | null;
  orientation_degrees: number;
  /** Who holds the slot (team or project); empty if free. */
  reserved_for?: string;
  /** Last day of the reservation. */
  reserved_until_date?: string | null;
};
export type MappingRoomSlotRead = {
  id: number;
  room_id: number;
  row_index: number;
  col_index: number;
  slot_code: string;
  x_mm: number | null;
  y_mm: number | null;
  width_mm: number | null;
  depth_mm: number | null;
  orientation_degrees: number;
  slot_type: ChoiceRead;
  status: ChoiceRead;
  /** Who holds the slot (team or project); empty if free. */
  reserved_for?: string;
  /** Last day of the reservation. */
  reserved_until_date?: string | null;
};
export type MappingStationType = {
  id: number;
  name: string;
  default_rack_units?: number | null;
};
export type MappingStationTypeRead = {
  id: number;
  name: string;
  kind: ChoiceRead;
  default_rack_units?: number | null;
};
export type MappingStationLayout = {
  width_mm: number | null;
  depth_mm: number | null;
  height_mm: number | null;
  orientation_degrees: number | null;
};
export type MappingStationCapacity = {
  bench_capacity: number | null;
  rack_units: number | null;
  rack_units_used?: number;
  power_capacity_w: number | null;
  power_reserved_w: number | null;
  /** Rated draw of equipment installed here. */
  power_installed_w?: number;
  max_load_kg: number | null;
  load_installed_kg?: number;
  network_port_capacity: number | null;
  installed_units?: number;
};
export type MappingRackItem = {
  equipment_id: number;
  sku: string;
  name: string;
  category: string | null;
  power_draw_w: number | null;
  rack_unit: number;
  rack_unit_height: number;
  /** Depth from the mounting face, when known. */
  depth_mm: number | null;
  /** A unit on a shelf: how far behind the mounting face its front sits. */
  shelf_offset_mm: number | null;
  /** 3D library model of the unit (equipment, then product model, then category). Its asset is in visual_models on a room read. */
  visual_model_id: number | null;
};
export type MappingRackItemRead = {
  equipment_id: number;
  sku: string;
  name: string;
  category: string | null;
  power_draw_w: number | null;
  rack_unit: number;
  rack_unit_height: number;
  rack_face: ChoiceRead;
  mount_type: ChoiceRead;
  zero_u_side: ChoiceRead | null;
  /** Depth from the mounting face, when known. */
  depth_mm: number | null;
  /** A unit on a shelf: how far behind the mounting face its front sits. */
  shelf_offset_mm: number | null;
  /** 3D library model of the unit (equipment, then product model, then category). Its asset is in visual_models on a room read. */
  visual_model_id: number | null;
};
export type MappingStation = {
  id: number;
  uid: string;
  sku: string;
  name: string;
  room_id: number | null;
  slot_id: number | null;
  /** 3D library model shown for this resource, after catalog defaults. */
  visual_model_id?: number | null;
  type?: MappingStationType | null;
  layout?: MappingStationLayout;
  capacity?: MappingStationCapacity;
  conditions?: MappingConditions | null;
  /** Rack-mounted equipment, bottom unit first. */
  rack?: MappingRackItem[];
  /** Non-rack equipment currently placed in this station (cabinets, drawers, shelves). */
  storage_items_count?: number;
};
export type MappingStationRead = {
  id: number;
  uid: string;
  sku: string;
  name: string;
  room_id: number | null;
  slot_id: number | null;
  /** 3D library model shown for this resource, after catalog defaults. */
  visual_model_id?: number | null;
  type?: MappingStationTypeRead | null;
  layout?: MappingStationLayout;
  capacity?: MappingStationCapacity;
  conditions?: MappingConditions | null;
  /** Rack-mounted equipment, bottom unit first. */
  rack?: MappingRackItemRead[];
  /** Non-rack equipment currently placed in this station (cabinets, drawers, shelves). */
  storage_items_count?: number;
};
export type MappingStationSlot = {
  id: number;
  station_id: number;
  position_index: number;
  slot_code: string;
  label: string;
  width_mm?: number | null;
};
export type Surface = {
  level: number;
  name: string;
  width_mm: number;
  depth_mm: number;
  height_mm: number;
  origin_x_mm: number;
  origin_y_mm: number;
  source: string;
  compartment_id: string | null;
  holds: string | null;
  clear_height_mm: number | null;
  mount_visual_model_id: number | null;
};
export type MappingBenchRack = {
  /** Lowest unit of the shelf, 1 = bottom. */
  rack_unit: number;
  rack_unit_height: number;
};
export type MappingBenchRackRead = {
  /** Lowest unit of the shelf, 1 = bottom. */
  rack_unit: number;
  rack_unit_height: number;
  rack_face: ChoiceRead;
};
export type MappingBench = {
  id: number;
  uid: string;
  sku: string;
  name: string;
  setup_location_id: number | null;
  station_slot_id: number | null;
  /** 3D library model shown for this resource, after catalog defaults. */
  visual_model_id?: number | null;
  surfaces: Surface[];
  layout_version: number;
  /** Unit position when the bench is a shelf in a rack station; null when not set. */
  rack?: MappingBenchRack | null;
};
export type MappingBenchRead = {
  id: number;
  uid: string;
  sku: string;
  name: string;
  setup_location_id: number | null;
  station_slot_id: number | null;
  /** 3D library model shown for this resource, after catalog defaults. */
  visual_model_id?: number | null;
  surfaces: Surface[];
  layout_version: number;
  /** Unit position when the bench is a shelf in a rack station; null when not set. */
  rack?: MappingBenchRackRead | null;
};
export type MappingEquipmentCategory = {
  id: number;
  name: string;
};
export type SurfacePosition = {
  x_mm: number;
  y_mm: number;
  level: number;
  rotation_deg: number;
};
export type MappingEquipmentAssignment = {
  id: number;
  role: string;
  position: number;
  is_monitored: boolean;
  assigned_at: string;
  layout: SurfacePosition | null;
};
export type EquipmentFootprint = {
  width: number;
  depth: number;
};
export type MappingEquipment = {
  id: number;
  uid: string;
  sku: string;
  name: string;
  category: MappingEquipmentCategory | null;
  product_model?: MappingEquipmentCategory | null;
  bench_id: number | null;
  bench_assignment: MappingEquipmentAssignment | null;
  /** 3D library model shown for this resource, after catalog defaults. */
  visual_model_id?: number | null;
  footprint_mm: EquipmentFootprint;
};
export type MappingVisualModel = {
  id: number;
  sha256: string;
  rotation: number;
  surface: number;
  /** Interactive compartment and actuator metadata for 3D storage cabinets and shelves. */
  storage_spec?: any;
};
export type MappingVisualModelRead = {
  id: number;
  url: string;
  /** Close-up GLB with smoother curves, or an empty string: then use url for close-ups too. */
  detail_url: string;
  sha256: string;
  rotation: number;
  surface: number;
  /** Interactive compartment and actuator metadata for 3D storage cabinets and shelves. */
  storage_spec?: any;
};
export type MappingLicenseCategory = {
  id: number;
  name: string | null;
};
export type MappingLicense = {
  id: number;
  uid: string;
  sku: string;
  name: string;
  category: MappingLicenseCategory | null;
};
export type MappingLicenseAssignment = {
  id: number;
  equipment_id: number;
  license_id: number;
  assigned_at: string;
};
export type ResourceMappingData = {
  rooms: MappingRoom[];
  room_slots: MappingRoomSlot[];
  stations: MappingStation[];
  station_slots: MappingStationSlot[];
  benches: MappingBench[];
  equipment: MappingEquipment[];
  visual_models?: MappingVisualModel[];
  licenses: MappingLicense[];
  license_assignments: MappingLicenseAssignment[];
};
export type ResourceMappingDataRead = {
  rooms: MappingRoom[];
  room_slots: MappingRoomSlotRead[];
  stations: MappingStationRead[];
  station_slots: MappingStationSlot[];
  benches: MappingBenchRead[];
  equipment: MappingEquipment[];
  visual_models?: MappingVisualModelRead[];
  licenses: MappingLicense[];
  license_assignments: MappingLicenseAssignment[];
};
export type MappingPagination = {
  count: number;
  page_size: number;
  next_cursor: string | null;
  previous_cursor: string | null;
};
export type ResourceMappingPagination = {
  rooms: MappingPagination;
  room_slots: MappingPagination;
  stations: MappingPagination;
  station_slots: MappingPagination;
  benches: MappingPagination;
  equipment: MappingPagination;
  licenses: MappingPagination;
  license_assignments: MappingPagination;
};
export type ResourceMappingMeta = {
  pagination: ResourceMappingPagination;
};
export type ResourceMappingResponse = {
  data: ResourceMappingData;
  meta: ResourceMappingMeta;
};
export type ResourceMappingResponseRead = {
  data: ResourceMappingDataRead;
  meta: ResourceMappingMeta;
};
export type BenchAvailabilityResult = {};
export type BenchAvailability = {};
export type AvailabilityPeriod = {};
export type AvailabilityPeriodRead = {
  starts_at: string;
  ends_at: string;
};
export type AvailabilityBusyPeriod = {};
export type AvailabilityBusyPeriodRead = {
  starts_at: string;
  ends_at: string;
  /** booking or downtime. Holders are never shown. */
  reason: LabsChoiceReferenceRead;
};
export type BenchAvailabilityRead = {
  bench: LabsUidNamedReferenceRead;
  station: LabsUidNamedReferenceRead | null;
  room: LabsUidNamedReferenceRead | null;
  type: LabsNamedReferenceRead | null;
  has_computing: boolean;
  is_fully_free: boolean;
  is_favorite: boolean;
  next_free_at: string | null;
  free_periods: AvailabilityPeriodRead[];
  busy_periods: AvailabilityBusyPeriodRead[];
};
export type BenchAvailabilityResultRead = {
  window_starts_at: string;
  window_ends_at: string;
  /** More benches matched than were returned. */
  is_truncated: boolean;
  benches: BenchAvailabilityRead[];
};
export type BenchAvailabilitySerializersBenchAvailabilityResultDetailResponse =
  {
    data: BenchAvailabilityResult;
  };
export type BenchAvailabilitySerializersBenchAvailabilityResultDetailResponseRead =
  {
    data: BenchAvailabilityResultRead;
  };
export type BookingBenchChoices = {};
export type BookingBenchChoice = {};
export type BenchComputer = {};
export type BenchComputerRead = {
  id: number;
  sku: string;
  name: string;
  /** Empty when not reported yet. */
  hostname: string;
};
export type BookingBenchChoiceRead = {
  id: number;
  sku: string;
  name: string;
  /** Computers on the bench now. */
  computers: BenchComputerRead[];
};
export type BookingBenchChoicesRead = {
  data: BookingBenchChoiceRead[];
};
export type FilterMetadata = {
  filters: {
    [key: string]: any;
  }[];
  combination: string;
  multi_value_combination: string;
  separator: string;
  search: {
    [key: string]: any;
  } | null;
  ordering: string[];
  default_ordering: string[];
};
export type BenchFiltersFilteringFilterMetadataDetailResponse = {
  data: FilterMetadata;
};
export type BenchReferenceDataSerializersBenchReferenceDataDetailResponse = {
  data: BenchReferenceData;
};
export type BenchReferenceDataSerializersBenchReferenceDataDetailResponseRead =
  {
    data: BenchReferenceDataRead;
  };
export type BenchGroupReferenceListSerializersBenchGroupCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type BenchGroupReferenceListSerializersBenchGroupCatalogRecordPaginationMeta =
  {
    pagination: BenchGroupReferenceListSerializersBenchGroupCatalogRecordPagination;
  };
export type BenchGroupCatalogRecord = {};
export type BenchGroupCatalogRecordRead = {
  id: number;
  name: string;
  is_active: boolean;
};
export type BenchGroupReferenceListSerializersBenchGroupCatalogRecordPaginatedResponse =
  {
    meta: BenchGroupReferenceListSerializersBenchGroupCatalogRecordPaginationMeta;
    data: BenchGroupCatalogRecord[];
  };
export type BenchGroupReferenceListSerializersBenchGroupCatalogRecordPaginatedResponseRead =
  {
    meta: BenchGroupReferenceListSerializersBenchGroupCatalogRecordPaginationMeta;
    data: BenchGroupCatalogRecordRead[];
  };
export type BenchGroupReferenceCreateSerializersBenchGroupCatalogRecordDetailResponse =
  {
    data: BenchGroupCatalogRecord;
  };
export type BenchGroupReferenceCreateSerializersBenchGroupCatalogRecordDetailResponseRead =
  {
    data: BenchGroupCatalogRecordRead;
  };
export type BenchGroupCatalogCreate = {
  name: string;
  is_active?: boolean;
};
export type BenchGroupReferenceDetailSerializersBenchGroupCatalogRecordDetailResponse =
  {
    data: BenchGroupCatalogRecord;
  };
export type BenchGroupReferenceDetailSerializersBenchGroupCatalogRecordDetailResponseRead =
  {
    data: BenchGroupCatalogRecordRead;
  };
export type BenchTypeReferenceListSerializersBenchTypeCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type BenchTypeReferenceListSerializersBenchTypeCatalogRecordPaginationMeta =
  {
    pagination: BenchTypeReferenceListSerializersBenchTypeCatalogRecordPagination;
  };
export type BenchTypeCatalogRecord = {};
export type BenchTypeCatalogRecordRead = {
  id: number;
  name: string;
  is_active: boolean;
};
export type BenchTypeReferenceListSerializersBenchTypeCatalogRecordPaginatedResponse =
  {
    meta: BenchTypeReferenceListSerializersBenchTypeCatalogRecordPaginationMeta;
    data: BenchTypeCatalogRecord[];
  };
export type BenchTypeReferenceListSerializersBenchTypeCatalogRecordPaginatedResponseRead =
  {
    meta: BenchTypeReferenceListSerializersBenchTypeCatalogRecordPaginationMeta;
    data: BenchTypeCatalogRecordRead[];
  };
export type BenchTypeReferenceCreateSerializersBenchTypeCatalogRecordDetailResponse =
  {
    data: BenchTypeCatalogRecord;
  };
export type BenchTypeReferenceCreateSerializersBenchTypeCatalogRecordDetailResponseRead =
  {
    data: BenchTypeCatalogRecordRead;
  };
export type BenchTypeCatalogCreate = {
  name: string;
  is_active?: boolean;
};
export type BenchTypeReferenceDetailSerializersBenchTypeCatalogRecordDetailResponse =
  {
    data: BenchTypeCatalogRecord;
  };
export type BenchTypeReferenceDetailSerializersBenchTypeCatalogRecordDetailResponseRead =
  {
    data: BenchTypeCatalogRecordRead;
  };
export type SummaryStatus = {
  value: string;
  label: string;
};
export type SummaryStatusCount = {
  status: SummaryStatus;
  resource_count: number;
};
export type BenchStatusSummary = {
  total_count: number;
  /** Resources without a recorded status or with an unrecognized status. */
  unknown_status_count: number;
  /** All code-defined states, including zero counts. Values are extensible. */
  statuses: SummaryStatusCount[];
};
export type BenchStatusSummaryDataSerializersBenchStatusSummaryDetailResponse =
  {
    data: BenchStatusSummary;
  };
export type BuildingCatalogListGeoSerializersBuildingPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type BuildingCatalogListGeoSerializersBuildingPaginationMeta = {
  pagination: BuildingCatalogListGeoSerializersBuildingPagination;
};
export type BuildingCatalogItem = {
  name: string;
  address?: string;
};
export type BuildingCatalogItemRead = {
  id: number;
  name: string;
  address?: string;
  city: LabsNamedReferenceRead | null;
};
export type BuildingCatalogItemWrite = {
  name: string;
  address?: string;
  city_id?: number;
};
export type BuildingCatalogListGeoSerializersBuildingPaginatedResponse = {
  meta: BuildingCatalogListGeoSerializersBuildingPaginationMeta;
  data: BuildingCatalogItem[];
};
export type BuildingCatalogListGeoSerializersBuildingPaginatedResponseRead = {
  meta: BuildingCatalogListGeoSerializersBuildingPaginationMeta;
  data: BuildingCatalogItemRead[];
};
export type BuildingCatalogListGeoSerializersBuildingPaginatedResponseWrite = {
  meta: BuildingCatalogListGeoSerializersBuildingPaginationMeta;
  data: BuildingCatalogItemWrite[];
};
export type BuildingCatalogDetailGeoSerializersBuildingDetailResponse = {
  data: BuildingCatalogItem;
};
export type BuildingCatalogDetailGeoSerializersBuildingDetailResponseRead = {
  data: BuildingCatalogItemRead;
};
export type BuildingCatalogDetailGeoSerializersBuildingDetailResponseWrite = {
  data: BuildingCatalogItemWrite;
};
export type CityCatalogListGeoSerializersCityPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type CityCatalogListGeoSerializersCityPaginationMeta = {
  pagination: CityCatalogListGeoSerializersCityPagination;
};
export type CityCatalogItem = {
  name: string;
};
export type CityCatalogItemRead = {
  id: number;
  name: string;
  country: LabsNamedReferenceRead | null;
};
export type CityCatalogItemWrite = {
  name: string;
  country_id?: number;
};
export type CityCatalogListGeoSerializersCityPaginatedResponse = {
  meta: CityCatalogListGeoSerializersCityPaginationMeta;
  data: CityCatalogItem[];
};
export type CityCatalogListGeoSerializersCityPaginatedResponseRead = {
  meta: CityCatalogListGeoSerializersCityPaginationMeta;
  data: CityCatalogItemRead[];
};
export type CityCatalogListGeoSerializersCityPaginatedResponseWrite = {
  meta: CityCatalogListGeoSerializersCityPaginationMeta;
  data: CityCatalogItemWrite[];
};
export type CityCatalogDetailGeoSerializersCityDetailResponse = {
  data: CityCatalogItem;
};
export type CityCatalogDetailGeoSerializersCityDetailResponseRead = {
  data: CityCatalogItemRead;
};
export type CityCatalogDetailGeoSerializersCityDetailResponseWrite = {
  data: CityCatalogItemWrite;
};
export type CountryCatalogListGeoSerializersCountryPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type CountryCatalogListGeoSerializersCountryPaginationMeta = {
  pagination: CountryCatalogListGeoSerializersCountryPagination;
};
export type CountryCatalogItem = {
  code: string;
  name: string;
};
export type CountryCatalogItemRead = {
  id: number;
  code: string;
  name: string;
};
export type CountryCatalogListGeoSerializersCountryPaginatedResponse = {
  meta: CountryCatalogListGeoSerializersCountryPaginationMeta;
  data: CountryCatalogItem[];
};
export type CountryCatalogListGeoSerializersCountryPaginatedResponseRead = {
  meta: CountryCatalogListGeoSerializersCountryPaginationMeta;
  data: CountryCatalogItemRead[];
};
export type CountryCatalogDetailGeoSerializersCountryDetailResponse = {
  data: CountryCatalogItem;
};
export type CountryCatalogDetailGeoSerializersCountryDetailResponseRead = {
  data: CountryCatalogItemRead;
};
export type CurrencyOption = {};
export type CurrencyOptionRead = {
  /** ISO 4217 code, uppercase. */
  code: string;
  name: string;
  /** Display symbol; may be empty. */
  symbol: string;
  /** Decimal places to show for amounts in this currency (0 for JPY and VND). */
  minor_units: number;
  /** Units of this currency per 1 unit of the default currency, entered by an administrator. For showing amounts in another currency only (approximate); null when no rate is set. */
  exchange_rate: string | null;
  rate_source: ChoiceRead;
  rate_updated_at: string | null;
  is_active: boolean;
  /** Used when a record is created without a currency. */
  is_default: boolean;
};
export type CurrencyOptionsSerializersCurrencyOptionListResponse = {
  data: CurrencyOption[];
};
export type CurrencyOptionsSerializersCurrencyOptionListResponseRead = {
  data: CurrencyOptionRead[];
};
export type DashboardBenchListSerializersDashboardBenchPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type DashboardBenchListSerializersDashboardBenchPaginationMeta = {
  pagination: DashboardBenchListSerializersDashboardBenchPagination;
};
export type DashboardBenchGroup = {
  id: number;
  name: string;
};
export type DashboardBenchType = {
  id: number;
  name: string;
};
export type DashboardLocation = {
  station: LabsNamedReference | null;
  room: LabsNamedReference | null;
  building: LabsNamedReference | null;
  slot_label: string | null;
};
export type DashboardLocationRead = {
  station: LabsNamedReferenceRead | null;
  room: LabsNamedReferenceRead | null;
  building: LabsNamedReferenceRead | null;
  slot_label: string | null;
};
export type DashboardUser = {
  id: number;
  username: string;
  display_name: string;
};
export type DashboardBooking = {
  id: number;
  booking_code: string;
  starts_at: string;
  ends_at: string;
  status: string;
  user: DashboardUser | null;
};
export type DashboardComputing = {
  id: number;
  sku?: string;
  name?: string;
  ip_address: string | null;
  os_name: string;
  rdp_file_url: string | null;
  /** Reported activity; maintaining while the computer or its bench has a current in_maintenance Downtime. */
  activity_status: string;
  remote_user: string;
  remote_user_display_name: string;
  /** Client computer of the remote session. */
  remote_computer: string;
  remote_ip: string | null;
  /** When the current offline or inactive status began; null for any other status. */
  status_started_at: string | null;
};
export type DashboardEquipmentReference = {
  id: number;
  sku?: string;
  name?: string;
};
export type DashboardBench = {
  id: number;
  sku: string;
  name: string;
  bench_group: DashboardBenchGroup | null;
  bench_type: DashboardBenchType | null;
  location: DashboardLocation | null;
  is_favorite?: boolean;
  current_booking: DashboardBooking | null;
  computing: DashboardComputing | null;
  samples: DashboardEquipmentReference[];
  licenses: DashboardEquipmentReference[];
  assigned_equipment_count: number;
  image_url: string | null;
  updated_at: string;
};
export type DashboardBenchRead = {
  id: number;
  sku: string;
  name: string;
  lifecycle_status: LabsChoiceReferenceRead;
  condition: LabsChoiceReferenceRead;
  bench_group: DashboardBenchGroup | null;
  bench_type: DashboardBenchType | null;
  location: DashboardLocationRead | null;
  is_favorite?: boolean;
  current_booking: DashboardBooking | null;
  computing: DashboardComputing | null;
  samples: DashboardEquipmentReference[];
  licenses: DashboardEquipmentReference[];
  assigned_equipment_count: number;
  image_url: string | null;
  updated_at: string;
};
export type DashboardBenchListSerializersDashboardBenchPaginatedResponse = {
  meta: DashboardBenchListSerializersDashboardBenchPaginationMeta;
  data: DashboardBench[];
};
export type DashboardBenchListSerializersDashboardBenchPaginatedResponseRead = {
  meta: DashboardBenchListSerializersDashboardBenchPaginationMeta;
  data: DashboardBenchRead[];
};
export type DashboardBookingDetail = {
  id: number;
  booking_code: string;
  starts_at: string;
  ends_at: string;
  status: string;
};
export type DashboardComputingDetail = {
  id: number;
  sku?: string;
  name?: string;
  /** Reported activity; maintaining while the computer or its bench has a current in_maintenance Downtime. */
  activity_status: string;
  last_agent_report_at: string | null;
  is_stale: boolean | null;
  /** When the current offline or inactive status began; null for any other status. */
  status_started_at: string | null;
};
export type DashboardEquipmentItem = {
  id: number;
  sku: string;
  name: string;
  role: string;
  position: number;
  assigned_at: string;
  licenses: DashboardEquipmentReference[];
};
export type DashboardEquipmentCategoryReference = {
  id: number;
  name: string;
};
export type DashboardEquipmentActivity = {
  /** Reported activity; maintaining while the computer or its bench has a current in_maintenance Downtime. */
  status: string;
  last_agent_report_at: string | null;
  is_stale: boolean | null;
};
export type DashboardEquipmentItemRead = {
  id: number;
  sku: string;
  name: string;
  category: DashboardEquipmentCategoryReference | null;
  role: string;
  position: number;
  assigned_at: string;
  computing_activity: DashboardEquipmentActivity | null;
  licenses: DashboardEquipmentReference[];
};
export type DashboardEquipmentCategoryGroup = {
  id: number | null;
  name: string;
  equipment: DashboardEquipmentItem[];
};
export type DashboardEquipmentCategoryGroupRead = {
  id: number | null;
  name: string;
  equipment: DashboardEquipmentItemRead[];
};
export type DashboardBenchDetail = {
  id: number;
  sku: string;
  name: string;
  bench_group: DashboardBenchGroup | null;
  bench_type: DashboardBenchType | null;
  location: DashboardLocation | null;
  is_favorite?: boolean;
  current_booking: DashboardBookingDetail | null;
  computing: DashboardComputingDetail | null;
  samples: DashboardEquipmentReference[];
  licenses: DashboardEquipmentReference[];
  assigned_equipment_count: number;
  image_url: string | null;
  updated_at: string;
  description?: string;
  documentation_url?: string;
  criticality?: string;
  equipment_by_category: DashboardEquipmentCategoryGroup[];
  upcoming_bookings: DashboardBookingDetail[];
};
export type DashboardBenchDetailRead = {
  id: number;
  sku: string;
  name: string;
  lifecycle_status: LabsChoiceReferenceRead;
  condition: LabsChoiceReferenceRead;
  bench_group: DashboardBenchGroup | null;
  bench_type: DashboardBenchType | null;
  location: DashboardLocationRead | null;
  is_favorite?: boolean;
  current_booking: DashboardBookingDetail | null;
  computing: DashboardComputingDetail | null;
  samples: DashboardEquipmentReference[];
  licenses: DashboardEquipmentReference[];
  assigned_equipment_count: number;
  image_url: string | null;
  updated_at: string;
  description?: string;
  documentation_url?: string;
  criticality?: string;
  equipment_by_category: DashboardEquipmentCategoryGroupRead[];
  upcoming_bookings: DashboardBookingDetail[];
};
export type DashboardBenchDetailDataSerializersDashboardBenchDetailDetailResponse =
  {
    data: DashboardBenchDetail;
  };
export type DashboardBenchDetailDataSerializersDashboardBenchDetailDetailResponseRead =
  {
    data: DashboardBenchDetailRead;
  };
export type DashboardRoomListSerializersNamedReferencePagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type DashboardRoomListSerializersNamedReferencePaginationMeta = {
  pagination: DashboardRoomListSerializersNamedReferencePagination;
};
export type DashboardRoomListSerializersNamedReferencePaginatedResponse = {
  meta: DashboardRoomListSerializersNamedReferencePaginationMeta;
  data: LabsNamedReference[];
};
export type DashboardRoomListSerializersNamedReferencePaginatedResponseRead = {
  meta: DashboardRoomListSerializersNamedReferencePaginationMeta;
  data: LabsNamedReferenceRead[];
};
export type FloorplanData = {
  rooms: MappingRoom[];
  room_slots: MappingRoomSlot[];
  stations: MappingStation[];
  station_slots: MappingStationSlot[];
  benches: MappingBench[];
  equipment: MappingEquipment[];
  visual_models?: MappingVisualModel[];
};
export type FloorplanDataRead = {
  rooms: MappingRoom[];
  room_slots: MappingRoomSlotRead[];
  stations: MappingStationRead[];
  station_slots: MappingStationSlot[];
  benches: MappingBenchRead[];
  equipment: MappingEquipment[];
  visual_models?: MappingVisualModelRead[];
};
export type FloorplanPagination = {
  rooms: MappingPagination;
  room_slots: MappingPagination;
  stations: MappingPagination;
  station_slots: MappingPagination;
  benches: MappingPagination;
  equipment: MappingPagination;
};
export type FloorplanMeta = {
  pagination: FloorplanPagination;
};
export type FloorplanResponse = {
  data: FloorplanData;
  meta: FloorplanMeta;
};
export type FloorplanResponseRead = {
  data: FloorplanDataRead;
  meta: FloorplanMeta;
};
export type DashboardOperationalSummary = {
  /** Total number of active, non-deleted laboratory benches. */
  total_benches: number;
  /** Total number of currently active bench bookings. */
  active_bookings_count: number;
  /** Number of benches favorited by the current user. */
  favorited_benches_count: number;
  /** Breakdown of bench counts by lifecycle status. */
  lifecycle_distribution: {
    [key: string]: number;
  };
  /** Breakdown of bench counts by condition. */
  condition_distribution: {
    [key: string]: number;
  };
  /** Breakdown of computing equipment counts by operational activity status. */
  activity_distribution: {
    [key: string]: number;
  };
  /** Percentage of benches currently reserved or in-progress. */
  utilization_rate: number;
};
export type DashboardOperationalSummaryDataSerializersDashboardOperationalSummaryDetailResponse =
  {
    data: DashboardOperationalSummary;
  };
export type DcimContainmentZone = {};
export type DcimContainmentZoneRead = {
  id: number;
  room_id: number;
  code: string;
  name: string;
  zone_type: ChoiceRead;
  ashrae_class: ChoiceRead;
  x_mm: number;
  y_mm: number;
  width_mm: number;
  depth_mm: number;
  height_mm: number;
  target_temp_min_c: string;
  target_temp_max_c: string;
  is_enclosed: boolean;
  created_at: string;
  updated_at: string;
};
export type DcimContainmentZoneUpdateSerializersDcimContainmentZoneDetailResponse =
  {
    data: DcimContainmentZone;
  };
export type DcimContainmentZoneUpdateSerializersDcimContainmentZoneDetailResponseRead =
  {
    data: DcimContainmentZoneRead;
  };
export type ZoneTypeEnum = "cold_aisle" | "hot_aisle" | "ambient";
export type AshraeClassEnum = "recommended" | "a1" | "a2" | "a3" | "a4" | "h1";
export type PatchedDcimContainmentZoneUpdate = {
  code?: string;
  name?: string;
  zone_type?: ZoneTypeEnum;
  ashrae_class?: AshraeClassEnum;
  x_mm?: number;
  y_mm?: number;
  width_mm?: number;
  depth_mm?: number;
  height_mm?: number;
  target_temp_min_c?: string;
  target_temp_max_c?: string;
  is_enclosed?: boolean;
};
export type DcimLink = {};
export type DcimLinkRead = {
  id: number;
  room_id: number;
  label: string;
  link_type: ChoiceRead;
  power_feed: ChoiceRead;
  pathway: ChoiceRead;
  source_node_id: number | null;
  source_station_id: number | null;
  target_node_id: number | null;
  target_station_id: number | null;
  rated_capacity_w: number | null;
  bandwidth_gbps: string | null;
  source_port: string;
  target_port: string;
  waypoints_mm: number[][];
  created_at: string;
  updated_at: string;
};
export type DcimLinkUpdateSerializersDcimLinkDetailResponse = {
  data: DcimLink;
};
export type DcimLinkUpdateSerializersDcimLinkDetailResponseRead = {
  data: DcimLinkRead;
};
export type DcimLinkTypeEnum = "power" | "fiber" | "copper" | "cooling";
export type PowerFeedEnum = "none" | "feed_a" | "feed_b" | "dual";
export type PathwayEnum = "overhead" | "underfloor" | "direct";
export type PatchedDcimLinkUpdate = {
  label?: string;
  link_type?: DcimLinkTypeEnum;
  power_feed?: PowerFeedEnum;
  pathway?: PathwayEnum;
  source_node_id?: number | null;
  source_station_id?: number | null;
  target_node_id?: number | null;
  target_station_id?: number | null;
  rated_capacity_w?: number | null;
  bandwidth_gbps?: string | null;
  source_port?: string;
  target_port?: string;
  waypoints_mm?: number[][];
};
export type DcimNode = {};
export type DcimNodeRead = {
  id: number;
  room_id: number;
  code: string;
  name: string;
  kind: ChoiceRead;
  power_feed: ChoiceRead;
  position_x_mm: number;
  position_y_mm: number;
  elevation_mm: number;
  width_mm: number;
  depth_mm: number;
  height_mm: number;
  orientation_degrees: number;
  rated_power_w: number | null;
  rated_cooling_w: number | null;
  supply_air_temp_c: string | null;
  airflow_cfm: number | null;
  is_redundant: boolean;
  metadata: {
    [key: string]: any;
  };
  visual_model_id: number | null;
  created_at: string;
  updated_at: string;
};
export type DcimNodeUpdateSerializersDcimNodeDetailResponse = {
  data: DcimNode;
};
export type DcimNodeUpdateSerializersDcimNodeDetailResponseRead = {
  data: DcimNodeRead;
};
export type DcimNodeKindEnum =
  | "ups"
  | "pdu"
  | "busway"
  | "crac"
  | "crah"
  | "cable_tray"
  | "patch_panel"
  | "in_row_cooler"
  | "rear_door_hx"
  | "fire_panel"
  | "leak_sensor";
export type PatchedDcimNodeUpdate = {
  code?: string;
  name?: string;
  kind?: DcimNodeKindEnum;
  power_feed?: PowerFeedEnum;
  position_x_mm?: number;
  position_y_mm?: number;
  elevation_mm?: number;
  width_mm?: number;
  depth_mm?: number;
  height_mm?: number;
  orientation_degrees?: number;
  rated_power_w?: number | null;
  rated_cooling_w?: number | null;
  supply_air_temp_c?: string | null;
  airflow_cfm?: number | null;
  is_redundant?: boolean;
  metadata?: {
    [key: string]: any;
  };
  visual_model_id?: number | null;
};
export type DepartmentCatalogListSerializersDepartmentPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type DepartmentCatalogListSerializersDepartmentPaginationMeta = {
  pagination: DepartmentCatalogListSerializersDepartmentPagination;
};
export type DepartmentCatalogItem = {
  name: string;
  is_active?: boolean;
};
export type DepartmentCatalogItemRead = {
  id: number;
  name: string;
  is_active?: boolean;
  created_at: string;
  updated_at: string;
};
export type DepartmentCatalogListSerializersDepartmentPaginatedResponse = {
  meta: DepartmentCatalogListSerializersDepartmentPaginationMeta;
  data: DepartmentCatalogItem[];
};
export type DepartmentCatalogListSerializersDepartmentPaginatedResponseRead = {
  meta: DepartmentCatalogListSerializersDepartmentPaginationMeta;
  data: DepartmentCatalogItemRead[];
};
export type DepartmentCatalogDetailSerializersDepartmentDetailResponse = {
  data: DepartmentCatalogItem;
};
export type DepartmentCatalogDetailSerializersDepartmentDetailResponseRead = {
  data: DepartmentCatalogItemRead;
};
export type DeviceConnectionListConnectionsDeviceConnectionPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type DeviceConnectionListConnectionsDeviceConnectionPaginationMeta = {
  pagination: DeviceConnectionListConnectionsDeviceConnectionPagination;
};
export type ReportedHardwareId = {
  kind: string;
  value: string;
};
export type DeviceConnection = {
  id: number;
  computing: LabsUidNamedReference;
  equipment: LabsUidNamedReference | null;
  interface: LabsNamedReference | null;
  interface_name: string;
  collector_key: string;
  observation_key: string;
  name: string;
  /** Reported evidence only; not used for matching. */
  serial_number: string;
  /** IDs the agent read from the device; Link registers them on the chosen unit. */
  hardware_ids: ReportedHardwareId[];
  is_attention_required: boolean;
  expected_device_id: number | null;
};
export type DeviceConnectionRead = {
  id: number;
  computing: LabsUidNamedReferenceRead;
  bench: LabsNamedReferenceRead | null;
  equipment: LabsUidNamedReferenceRead | null;
  interface: LabsNamedReferenceRead | null;
  interface_name: string;
  collector_key: string;
  observation_key: string;
  name: string;
  /** Reported evidence only; not used for matching. */
  serial_number: string;
  /** IDs the agent read from the device; Link registers them on the chosen unit. */
  hardware_ids: ReportedHardwareId[];
  state: ChoiceRead;
  match_status: ChoiceRead;
  freshness: ChoiceRead;
  is_attention_required: boolean;
  expected_device_id: number | null;
  observed_at: string;
  received_at: string;
};
export type DeviceConnectionListConnectionsDeviceConnectionPaginatedResponse = {
  meta: DeviceConnectionListConnectionsDeviceConnectionPaginationMeta;
  data: DeviceConnection[];
};
export type DeviceConnectionListConnectionsDeviceConnectionPaginatedResponseRead =
  {
    meta: DeviceConnectionListConnectionsDeviceConnectionPaginationMeta;
    data: DeviceConnectionRead[];
  };
export type DeviceConnectionChange = {
  sequence: number;
  is_complete: boolean;
};
export type DeviceConnectionChangeRead = {
  state: ChoiceRead;
  observed_at: string;
  sequence: number;
  is_complete: boolean;
};
export type DeviceConnectionDetail = {
  id: number;
  computing: LabsUidNamedReference;
  equipment: LabsUidNamedReference | null;
  interface: LabsNamedReference | null;
  interface_name: string;
  collector_key: string;
  observation_key: string;
  name: string;
  /** Reported evidence only; not used for matching. */
  serial_number: string;
  /** IDs the agent read from the device; Link registers them on the chosen unit. */
  hardware_ids: ReportedHardwareId[];
  is_attention_required: boolean;
  expected_device_id: number | null;
  history: DeviceConnectionChange[];
};
export type DeviceConnectionDetailRead = {
  id: number;
  computing: LabsUidNamedReferenceRead;
  bench: LabsNamedReferenceRead | null;
  equipment: LabsUidNamedReferenceRead | null;
  interface: LabsNamedReferenceRead | null;
  interface_name: string;
  collector_key: string;
  observation_key: string;
  name: string;
  /** Reported evidence only; not used for matching. */
  serial_number: string;
  /** IDs the agent read from the device; Link registers them on the chosen unit. */
  hardware_ids: ReportedHardwareId[];
  state: ChoiceRead;
  match_status: ChoiceRead;
  freshness: ChoiceRead;
  is_attention_required: boolean;
  expected_device_id: number | null;
  observed_at: string;
  received_at: string;
  first_seen_at: string;
  history: DeviceConnectionChangeRead[];
};
export type DeviceConnectionDetailConnectionsDeviceConnectionDetailDetailResponse =
  {
    data: DeviceConnectionDetail;
  };
export type DeviceConnectionDetailConnectionsDeviceConnectionDetailDetailResponseRead =
  {
    data: DeviceConnectionDetailRead;
  };
export type DeviceConnectionLinkActionConnectionsDeviceConnectionDetailResponse =
  {
    data: DeviceConnection;
  };
export type DeviceConnectionLinkActionConnectionsDeviceConnectionDetailResponseRead =
  {
    data: DeviceConnectionRead;
  };
export type LinkDeviceConnectionRequest = {
  equipment_id: number;
};
export type DeviceConnectionSummary = {
  connected: number;
  needs_matching: number;
  unconfirmed: number;
  missing: number;
  computing_units: number;
};
export type DeviceConnectionSummaryConnectionsDeviceConnectionSummaryDetailResponse =
  {
    data: DeviceConnectionSummary;
  };
export type DowntimeListSerializersDowntimePagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type DowntimeListSerializersDowntimePaginationMeta = {
  pagination: DowntimeListSerializersDowntimePagination;
};
export type Downtime = {};
export type LabsDowntimeResource = {};
export type DowntimeResourceTypeEnum =
  "room" | "station" | "bench" | "equipment";
export type LabsDowntimeResourceRead = {
  id: number;
  name: string;
  type: DowntimeResourceTypeEnum;
};
export type DowntimeRead = {
  id: number;
  resource: LabsDowntimeResourceRead;
  condition: LabsChoiceReferenceRead;
  kind: LabsChoiceReferenceRead;
  reason: LabsChoiceReferenceRead;
  /** Who may still book the covered benches: closed (no one) or lab_operators (Lab Coordinators and Lab Administrators). */
  booking_access: LabsChoiceReferenceRead;
  state: ChoiceRead;
  starts_at: string;
  /** Empty while the end is not known. */
  ends_at: string | null;
  cancelled_at: string | null;
  notes: string;
  actor: UserReferenceRead | null;
  ended_by: UserReferenceRead | null;
  created_at: string;
  updated_at: string;
};
export type DowntimeListSerializersDowntimePaginatedResponse = {
  meta: DowntimeListSerializersDowntimePaginationMeta;
  data: Downtime[];
};
export type DowntimeListSerializersDowntimePaginatedResponseRead = {
  meta: DowntimeListSerializersDowntimePaginationMeta;
  data: DowntimeRead[];
};
export type DowntimeCreateSerializersDowntimeDetailResponse = {
  data: Downtime;
};
export type DowntimeCreateSerializersDowntimeDetailResponseRead = {
  data: DowntimeRead;
};
export type DowntimeCreateConditionEnum = "in_maintenance" | "out_of_service";
export type ReasonEnum =
  | "maintenance"
  | "fault"
  | "calibration"
  | "safety_hold"
  | "renovation"
  | "other";
export type KindEnum = "planned" | "unplanned";
export type NullEnum = null;
export type BookingAccessEnum = "closed" | "lab_operators";
export type DowntimeCreate = {
  resource_type: DowntimeResourceTypeEnum;
  resource_id: number;
  condition: DowntimeCreateConditionEnum;
  reason?: ReasonEnum;
  /** Defaults to planned for a window that starts later, otherwise unplanned.
    
    * `planned` - Planned
    * `unplanned` - Unplanned */
  kind?: (KindEnum | NullEnum) | null;
  /** Default: now. */
  starts_at?: string | null;
  /** Empty while the end is not known. */
  ends_at?: string | null;
  notes?: string;
  /** Cancel reserved and in-progress bookings that overlap the window, in the same transaction. */
  cancel_conflicting_bookings?: boolean;
  /** closed (default): no one can book the covered benches. lab_operators: lab coordinators and administrators can still book them; their overlapping bookings are kept. Not for equipment.
    
    * `closed` - Closed to all bookings
    * `lab_operators` - Lab operators only */
  booking_access?: BookingAccessEnum;
};
export type DowntimeDetailSerializersDowntimeDetailResponse = {
  data: Downtime;
};
export type DowntimeDetailSerializersDowntimeDetailResponseRead = {
  data: DowntimeRead;
};
export type DowntimeCancelSerializersDowntimeDetailResponse = {
  data: Downtime;
};
export type DowntimeCancelSerializersDowntimeDetailResponseRead = {
  data: DowntimeRead;
};
export type DowntimeChangeBookingAccessSerializersDowntimeDetailResponse = {
  data: Downtime;
};
export type DowntimeChangeBookingAccessSerializersDowntimeDetailResponseRead = {
  data: DowntimeRead;
};
export type DowntimeChangeBookingAccess = {
  booking_access: BookingAccessEnum;
  /** When closing a window, cancel the reserved and in-progress bookings that overlap the rest of it, in the same transaction. */
  cancel_conflicting_bookings?: boolean;
};
export type DowntimeEndSerializersDowntimeDetailResponse = {
  data: Downtime;
};
export type DowntimeEndSerializersDowntimeDetailResponseRead = {
  data: DowntimeRead;
};
export type EquipmentCollectionApiViewCollectionEquipmentItemPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type EquipmentCollectionApiViewCollectionEquipmentItemPaginationMeta = {
  pagination: EquipmentCollectionApiViewCollectionEquipmentItemPagination;
};
export type EquipmentItem = {};
export type EquipmentPlacement = {};
export type EquipmentPlacementRead = {
  id: number;
  /** Which target is set; ``note`` means an untracked place described by location_note. */
  target_type: ChoiceRead;
  bench: LabsUidNamedReferenceRead | null;
  station: LabsUidNamedReferenceRead | null;
  room: LabsUidNamedReferenceRead | null;
  location_note: string;
  role: string;
  position: number;
  /** Compartment ID (drawer, shelf, locker, tray) within a storage station. */
  storage_compartment: string;
  /** Lowest rack unit (1 = bottom). */
  rack_unit: number | null;
  rack_unit_height: number | null;
  rack_face: ChoiceRead | null;
  mount_type: ChoiceRead | null;
  zero_u_side: ChoiceRead | null;
  /** Depth from the mounting face. */
  depth_mm: number | null;
  /** For a unit on a shelf: how far behind the mounting face its front sits. */
  shelf_offset_mm: number | null;
  placed_at: string;
};
export type EquipmentLoan = {};
export type EquipmentLoanRead = {
  id: number;
  batch_id: number;
  equipment: LabsUidNamedReferenceRead;
  borrower: UserReferenceRead | null;
  borrower_name: string;
  borrower_contact: string;
  purpose: string;
  booking_id: number | null;
  handed_over_at: string;
  due_at: string;
  is_overdue: boolean;
  condition_out: string;
  returned_at: string | null;
  condition_in: string;
  close_reason: ChoiceRead | null;
};
export type EquipmentReservation = {};
export type EquipmentReservationRead = {
  id: number;
  booking_code: string;
  batch_id: number | null;
  equipment: LabsUidNamedReferenceRead;
  borrower_name: string;
  starts_at: string;
  ends_at: string;
  status: ChoiceRead;
  cancellation_reason: string;
};
export type LabsMoney = {};
export type LabsMoneyRead = {
  amount: string;
  currency: string;
};
export type EquipmentDisplaySizeReference = {};
export type EquipmentDisplaySizeReferenceRead = {
  id: number;
  name: string;
};
export type EquipmentDisplayResolutionReference = {};
export type EquipmentDisplayResolutionReferenceRead = {
  id: number;
  name: string;
};
export type EquipmentComputingProfile = {};
export type TechnicalUserReference = {};
export type TechnicalUserReferenceRead = {
  id: number;
  name: string;
};
export type EquipmentComputingProfileRead = {
  /** DNS name used for remote access; falls back to the SKU when empty. */
  hostname: string;
  ip_address: string | null;
  os_name: string;
  disk_usage: any;
  system_info: any;
  rdp_file: string | null;
  technical_user: TechnicalUserReferenceRead | null;
};
export type EquipmentItemRead = {
  id: number;
  uid: string;
  category: LabsNamedReferenceRead;
  kind: LabsNamedReferenceRead;
  type: LabsNamedReferenceRead | null;
  sku: string;
  name: string;
  image_url: string | null;
  /** Most recent audit (date and result); null when the resource has never been audited. */
  last_audit: ResourceLastAuditRead | null;
  manufacturer: LabsNamedReferenceRead | null;
  product_model: LabsNamedReferenceRead | null;
  serial_number: string;
  /** Label that already existed on the asset before it was registered. */
  log_label: string;
  owner: UserReferenceRead | null;
  department: LabsNamedReferenceRead | null;
  group: LabsNamedReferenceRead | null;
  placement: EquipmentPlacementRead | null;
  loan: EquipmentLoanRead | null;
  reservations: EquipmentReservationRead[];
  /** Firmware currently installed on this unit. */
  firmware_version: string;
  /** Nameplate power consumption in watts. */
  power_draw_w: number | null;
  weight_kg: string | null;
  warranty_end_date: string | null;
  is_calibration_required: boolean;
  /** Months between calibrations; null when calibrated only when needed or not required. */
  calibration_interval_months: number | null;
  last_calibrated_at: string | null;
  next_calibration_due_at: string | null;
  is_calibration_overdue: boolean;
  /** not_required, needed (no calibration on record, or the latest failed), overdue (next due date passed), due_soon (due within 30 days) or ok. Only overdue limits lending and bench readiness; the rest warn. */
  calibration_status: LabsChoiceReferenceRead;
  metadata: any;
  /** Planned date when the equipment should be replaced. */
  replacement_date: string | null;
  display_status: LabsChoiceReferenceRead | null;
  lifecycle_state: LabsChoiceReferenceRead;
  condition: LabsChoiceReferenceRead;
  acquisition_price: LabsMoneyRead | null;
  created_at: string;
  updated_at: string;
  mac_address: string;
  /** Output channels (power). */
  channels: number | null;
  /** Output capacity in watts (power). */
  power_rating: number | null;
  /** Keys length_mm, width_mm, height_mm (mechanical, furniture). */
  dimensions: any;
  material: LabsNamedReferenceRead | null;
  size: EquipmentDisplaySizeReferenceRead | null;
  resolution: EquipmentDisplayResolutionReferenceRead | null;
  protocol: LabsNamedReferenceRead | null;
  customer: LabsNamedReferenceRead | null;
  interfaces: LabsNamedReferenceRead[];
  characteristics: LabsNamedReferenceRead[];
  computing: EquipmentComputingProfileRead | null;
};
export type EquipmentCollectionApiViewCollectionEquipmentItemPaginatedResponse =
  {
    meta: EquipmentCollectionApiViewCollectionEquipmentItemPaginationMeta;
    data: EquipmentItem[];
  };
export type EquipmentCollectionApiViewCollectionEquipmentItemPaginatedResponseRead =
  {
    meta: EquipmentCollectionApiViewCollectionEquipmentItemPaginationMeta;
    data: EquipmentItemRead[];
  };
export type EquipmentDetail = {};
export type ComputingActivity = {};
export type ComputingActivityRead = {
  status: ChoiceRead;
  remote_user: string;
  remote_user_display_name: string;
  remote_computer: string;
  remote_ip: string | null;
  booking_code: string;
  offline_at: string | null;
  inactive_at: string | null;
  inactive_reminder_count: number;
  updated_at: string;
};
export type EquipmentDetailRead = {
  id: number;
  uid: string;
  category: LabsNamedReferenceRead;
  kind: LabsNamedReferenceRead;
  type: LabsNamedReferenceRead | null;
  sku: string;
  name: string;
  image_url: string | null;
  /** Most recent audit (date and result); null when the resource has never been audited. */
  last_audit: ResourceLastAuditRead | null;
  manufacturer: LabsNamedReferenceRead | null;
  product_model: LabsNamedReferenceRead | null;
  serial_number: string;
  /** Label that already existed on the asset before it was registered. */
  log_label: string;
  owner: UserReferenceRead | null;
  department: LabsNamedReferenceRead | null;
  group: LabsNamedReferenceRead | null;
  placement: EquipmentPlacementRead | null;
  loan: EquipmentLoanRead | null;
  reservations: EquipmentReservationRead[];
  /** Firmware currently installed on this unit. */
  firmware_version: string;
  /** Nameplate power consumption in watts. */
  power_draw_w: number | null;
  weight_kg: string | null;
  warranty_end_date: string | null;
  is_calibration_required: boolean;
  /** Months between calibrations; null when calibrated only when needed or not required. */
  calibration_interval_months: number | null;
  last_calibrated_at: string | null;
  next_calibration_due_at: string | null;
  is_calibration_overdue: boolean;
  /** not_required, needed (no calibration on record, or the latest failed), overdue (next due date passed), due_soon (due within 30 days) or ok. Only overdue limits lending and bench readiness; the rest warn. */
  calibration_status: LabsChoiceReferenceRead;
  metadata: any;
  /** Planned date when the equipment should be replaced. */
  replacement_date: string | null;
  display_status: LabsChoiceReferenceRead | null;
  lifecycle_state: LabsChoiceReferenceRead;
  condition: LabsChoiceReferenceRead;
  acquisition_price: LabsMoneyRead | null;
  created_at: string;
  updated_at: string;
  mac_address: string;
  /** Output channels (power). */
  channels: number | null;
  /** Output capacity in watts (power). */
  power_rating: number | null;
  /** Keys length_mm, width_mm, height_mm (mechanical, furniture). */
  dimensions: any;
  material: LabsNamedReferenceRead | null;
  size: EquipmentDisplaySizeReferenceRead | null;
  resolution: EquipmentDisplayResolutionReferenceRead | null;
  protocol: LabsNamedReferenceRead | null;
  customer: LabsNamedReferenceRead | null;
  interfaces: LabsNamedReferenceRead[];
  characteristics: LabsNamedReferenceRead[];
  computing: EquipmentComputingProfileRead | null;
  activity: ComputingActivityRead | null;
  details: string;
};
export type EquipmentCollectionApiViewCollectionEquipmentDetailDetailResponse =
  {
    data: EquipmentDetail;
  };
export type EquipmentCollectionApiViewCollectionEquipmentDetailDetailResponseRead =
  {
    data: EquipmentDetailRead;
  };
export type EquipmentLifecycleStateEnum =
  "planned" | "in_service" | "transferred_out" | "retired" | "lost";
export type EquipmentComputingProfileCreate = {
  hostname?: string;
};
export type EquipmentCreate = {
  sku: string;
  name?: string;
  serial_number?: string;
  /** Label that already existed on the asset before it was registered. */
  log_label?: string;
  details?: string;
  metadata?: any;
  /** Planned date when the equipment should be replaced. */
  replacement_date?: string | null;
  /** Firmware currently installed on this unit. */
  firmware_version?: string;
  /** Nameplate power consumption in watts. */
  power_draw_w?: number | null;
  weight_kg?: string | null;
  /** How often the unit is calibrated; proposes the next due date when a calibration is recorded. Empty: calibrated when needed. Only set while calibration is required. */
  calibration_interval_months?: number | null;
  /** Changed only by the change_lifecycle command; history is in EquipmentEvent.
    
    * `planned` - Planned
    * `in_service` - In service
    * `transferred_out` - Transferred out
    * `retired` - Retired
    * `lost` - Lost */
  lifecycle_state?: EquipmentLifecycleStateEnum;
  mac_address?: string;
  /** Output channels (power). */
  channels?: number | null;
  /** Output capacity in watts (power). */
  power_rating?: number | null;
  /** Keys length_mm, width_mm, height_mm (mechanical, furniture). */
  dimensions?: any;
  computing?: EquipmentComputingProfileCreate;
  kind_id: number;
  type_id?: number | null;
  manufacturer_id?: number | null;
  product_model_id?: number | null;
  owner_id?: number | null;
  /** Owning department. */
  department_id?: number | null;
  /** Owning team; must belong to the selected department. */
  group_id?: number | null;
  warranty_end_date?: string | null;
  /** History and due dates are kept as ResourceServiceRecord (kind=calibration). */
  is_calibration_required?: boolean;
  material_id?: number | null;
  size_id?: number | null;
  resolution_id?: number | null;
  protocol_id?: number | null;
  customer_id?: number | null;
  interfaces_ids?: number[];
  characteristics_ids?: number[];
};
export type EquipmentCategoriesCatalogListSerializersEquipmentCategoryPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type EquipmentCategoriesCatalogListSerializersEquipmentCategoryPaginationMeta =
  {
    pagination: EquipmentCategoriesCatalogListSerializersEquipmentCategoryPagination;
  };
export type EquipmentCategory = {
  /** Stable code used by the code base (e.g. 'computing'). Filled from the name when empty. Renaming the category never changes it. */
  key?: ((string | null) | (string | null)) | null;
  name: string;
  definition: string;
};
export type EquipmentCategoryRead = {
  id: number;
  /** Stable code used by the code base (e.g. 'computing'). Filled from the name when empty. Renaming the category never changes it. */
  key?: ((string | null) | (string | null)) | null;
  name: string;
  definition: string;
  capabilities: ChoiceRead[];
};
export type EquipmentCategoriesCatalogListSerializersEquipmentCategoryPaginatedResponse =
  {
    meta: EquipmentCategoriesCatalogListSerializersEquipmentCategoryPaginationMeta;
    data: EquipmentCategory[];
  };
export type EquipmentCategoriesCatalogListSerializersEquipmentCategoryPaginatedResponseRead =
  {
    meta: EquipmentCategoriesCatalogListSerializersEquipmentCategoryPaginationMeta;
    data: EquipmentCategoryRead[];
  };
export type EquipmentCategoriesCatalogDetailSerializersEquipmentCategoryDetailResponse =
  {
    data: EquipmentCategory;
  };
export type EquipmentCategoriesCatalogDetailSerializersEquipmentCategoryDetailResponseRead =
  {
    data: EquipmentCategoryRead;
  };
export type EquipmentKindCatalogListSerializersEquipmentKindPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type EquipmentKindCatalogListSerializersEquipmentKindPaginationMeta = {
  pagination: EquipmentKindCatalogListSerializersEquipmentKindPagination;
};
export type EquipmentKind = {
  name: string;
};
export type EquipmentKindRead = {
  id: number;
  category_id: number;
  name: string;
};
export type EquipmentKindCatalogListSerializersEquipmentKindPaginatedResponse =
  {
    meta: EquipmentKindCatalogListSerializersEquipmentKindPaginationMeta;
    data: EquipmentKind[];
  };
export type EquipmentKindCatalogListSerializersEquipmentKindPaginatedResponseRead =
  {
    meta: EquipmentKindCatalogListSerializersEquipmentKindPaginationMeta;
    data: EquipmentKindRead[];
  };
export type EquipmentKindCatalogDetailSerializersEquipmentKindDetailResponse = {
  data: EquipmentKind;
};
export type EquipmentKindCatalogDetailSerializersEquipmentKindDetailResponseRead =
  {
    data: EquipmentKindRead;
  };
export type EquipmentLoanBatch = {};
export type EquipmentLoanReminder = {};
export type EquipmentLoanReminderRead = {
  slot: number;
  state: ChoiceRead;
  recipient_email: string;
  created_at: string;
  finished_at: string | null;
};
export type EquipmentLoanBatchRead = {
  id: number;
  borrower: UserReferenceRead | null;
  borrower_name: string;
  borrower_contact: string;
  purpose: string;
  created_at: string;
  open_count: number;
  loans: EquipmentLoanRead[];
  reservations: EquipmentReservationRead[];
  reminders: EquipmentLoanReminderRead[];
};
export type EquipmentLoanBatchDetailSerializersEquipmentLoanBatchDetailResponse =
  {
    data: EquipmentLoanBatch;
  };
export type EquipmentLoanBatchDetailSerializersEquipmentLoanBatchDetailResponseRead =
  {
    data: EquipmentLoanBatchRead;
  };
export type EquipmentLoanListSerializersEquipmentLoanPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type EquipmentLoanListSerializersEquipmentLoanPaginationMeta = {
  pagination: EquipmentLoanListSerializersEquipmentLoanPagination;
};
export type EquipmentLoanListSerializersEquipmentLoanPaginatedResponse = {
  meta: EquipmentLoanListSerializersEquipmentLoanPaginationMeta;
  data: EquipmentLoan[];
};
export type EquipmentLoanListSerializersEquipmentLoanPaginatedResponseRead = {
  meta: EquipmentLoanListSerializersEquipmentLoanPaginationMeta;
  data: EquipmentLoanRead[];
};
export type EquipmentLoanBatchCreatedSerializersEquipmentLoanBatchDetailResponse =
  {
    data: EquipmentLoanBatch;
  };
export type EquipmentLoanBatchCreatedSerializersEquipmentLoanBatchDetailResponseRead =
  {
    data: EquipmentLoanBatchRead;
  };
export type LoanItemOut = {
  equipment_id: number;
  condition_out?: string;
};
export type EquipmentLendBatch = {
  borrower_id?: number | null;
  borrower_name?: string;
  /** Email or phone; for borrowers without an account. */
  borrower_contact?: string;
  purpose?: string;
  equipment_ids: number[];
  /** When the equipment must be back; in the future. */
  due_at: string;
  /** Optional per-item condition notes. */
  items?: LoanItemOut[];
};
export type EquipmentLoansExtendedSerializersEquipmentLoanListResponse = {
  data: EquipmentLoan[];
};
export type EquipmentLoansExtendedSerializersEquipmentLoanListResponseRead = {
  data: EquipmentLoanRead[];
};
export type EquipmentExtendLoans = {
  due_at: string;
  equipment_ids?: number[];
  batch_id?: number | null;
};
export type EquipmentLoansReturnedSerializersEquipmentLoanListResponse = {
  data: EquipmentLoan[];
};
export type EquipmentLoansReturnedSerializersEquipmentLoanListResponseRead = {
  data: EquipmentLoanRead[];
};
export type EquipmentConditionEnum =
  "operational" | "in_maintenance" | "out_of_service";
export type LoanItemIn = {
  /** What is wrong with it; required when condition is in_maintenance or out_of_service. */
  condition_in?: string;
  /** The condition it came back in. in_maintenance or out_of_service takes it out of use now.
    
    * `operational` - Operational
    * `in_maintenance` - In maintenance
    * `out_of_service` - Out of service */
  condition: EquipmentConditionEnum;
  /** Returned not working: cancel the reservations the downtime overlaps (409 lists them otherwise). */
  cancel_conflicting_bookings?: boolean;
  bench_id?: number | null;
  station_id?: number | null;
  room_id?: number | null;
  location_note?: string;
  equipment_id: number;
};
export type EquipmentReturnBatch = {
  items: LoanItemIn[];
};
export type EquipmentManufacturerCatalogListSerializersEquipmentManufacturerPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type EquipmentManufacturerCatalogListSerializersEquipmentManufacturerPaginationMeta =
  {
    pagination: EquipmentManufacturerCatalogListSerializersEquipmentManufacturerPagination;
  };
export type EquipmentManufacturer = {
  name: string;
};
export type EquipmentManufacturerRead = {
  id: number;
  name: string;
};
export type EquipmentManufacturerCatalogListSerializersEquipmentManufacturerPaginatedResponse =
  {
    meta: EquipmentManufacturerCatalogListSerializersEquipmentManufacturerPaginationMeta;
    data: EquipmentManufacturer[];
  };
export type EquipmentManufacturerCatalogListSerializersEquipmentManufacturerPaginatedResponseRead =
  {
    meta: EquipmentManufacturerCatalogListSerializersEquipmentManufacturerPaginationMeta;
    data: EquipmentManufacturerRead[];
  };
export type EquipmentManufacturerCatalogDetailSerializersEquipmentManufacturerDetailResponse =
  {
    data: EquipmentManufacturer;
  };
export type EquipmentManufacturerCatalogDetailSerializersEquipmentManufacturerDetailResponseRead =
  {
    data: EquipmentManufacturerRead;
  };
export type EquipmentProductModelCatalogListSerializersEquipmentProductModelPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type EquipmentProductModelCatalogListSerializersEquipmentProductModelPaginationMeta =
  {
    pagination: EquipmentProductModelCatalogListSerializersEquipmentProductModelPagination;
  };
export type EquipmentProductModel = {
  name: string;
  /** Copied to new assets of this model when empty. */
  default_power_draw_w?: number | null;
  /** Copied to new assets of this model when empty. */
  default_weight_kg?: string | null;
  /** Published width, side to side (mm). */
  width_mm?: number | null;
  /** Published depth, front to back (mm). */
  depth_mm?: number | null;
  /** Published height (mm). */
  height_mm?: number | null;
};
export type ProductModelSpecification = {
  value: string;
};
export type ProductModelSpecificationRead = {
  id: number;
  definition: LabsNamedReferenceRead;
  unit: string;
  value_type: ChoiceRead;
  value: string;
};
export type EquipmentProductModelRead = {
  id: number;
  manufacturer_id: number;
  name: string;
  /** Copied to new assets of this model when empty. */
  default_power_draw_w?: number | null;
  /** Copied to new assets of this model when empty. */
  default_weight_kg?: string | null;
  /** Published width, side to side (mm). */
  width_mm?: number | null;
  /** Published depth, front to back (mm). */
  depth_mm?: number | null;
  /** Published height (mm). */
  height_mm?: number | null;
  /** Datasheet or manufacturer page the published size comes from; empty when unknown. */
  size_reference: string;
  specifications: ProductModelSpecificationRead[];
};
export type EquipmentProductModelCatalogListSerializersEquipmentProductModelPaginatedResponse =
  {
    meta: EquipmentProductModelCatalogListSerializersEquipmentProductModelPaginationMeta;
    data: EquipmentProductModel[];
  };
export type EquipmentProductModelCatalogListSerializersEquipmentProductModelPaginatedResponseRead =
  {
    meta: EquipmentProductModelCatalogListSerializersEquipmentProductModelPaginationMeta;
    data: EquipmentProductModelRead[];
  };
export type EquipmentProductModelCatalogDetailSerializersEquipmentProductModelDetailResponse =
  {
    data: EquipmentProductModel;
  };
export type EquipmentProductModelCatalogDetailSerializersEquipmentProductModelDetailResponseRead =
  {
    data: EquipmentProductModelRead;
  };
export type EquipmentReservationListSerializersEquipmentLoanBatchPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type EquipmentReservationListSerializersEquipmentLoanBatchPaginationMeta =
  {
    pagination: EquipmentReservationListSerializersEquipmentLoanBatchPagination;
  };
export type EquipmentReservationListSerializersEquipmentLoanBatchPaginatedResponse =
  {
    meta: EquipmentReservationListSerializersEquipmentLoanBatchPaginationMeta;
    data: EquipmentLoanBatch[];
  };
export type EquipmentReservationListSerializersEquipmentLoanBatchPaginatedResponseRead =
  {
    meta: EquipmentReservationListSerializersEquipmentLoanBatchPaginationMeta;
    data: EquipmentLoanBatchRead[];
  };
export type EquipmentReservationCreatedSerializersEquipmentLoanBatchDetailResponse =
  {
    data: EquipmentLoanBatch;
  };
export type EquipmentReservationCreatedSerializersEquipmentLoanBatchDetailResponseRead =
  {
    data: EquipmentLoanBatchRead;
  };
export type EquipmentReserve = {
  borrower_id?: number | null;
  borrower_name?: string;
  /** Email or phone; for borrowers without an account. */
  borrower_contact?: string;
  purpose?: string;
  equipment_ids: number[];
  starts_at: string;
  ends_at: string;
};
export type EquipmentReservationDetailSerializersEquipmentLoanBatchDetailResponse =
  {
    data: EquipmentLoanBatch;
  };
export type EquipmentReservationDetailSerializersEquipmentLoanBatchDetailResponseRead =
  {
    data: EquipmentLoanBatchRead;
  };
export type EquipmentReservationUpdatedSerializersEquipmentLoanBatchDetailResponse =
  {
    data: EquipmentLoanBatch;
  };
export type EquipmentReservationUpdatedSerializersEquipmentLoanBatchDetailResponseRead =
  {
    data: EquipmentLoanBatchRead;
  };
export type PatchedEquipmentReservationUpdate = {
  starts_at?: string;
  ends_at?: string;
  /** Every item the slip keeps reserved after the change; to drop all, cancel the slip. */
  equipment_ids?: number[];
};
export type EquipmentReservationCancelledSerializersEquipmentLoanBatchDetailResponse =
  {
    data: EquipmentLoanBatch;
  };
export type EquipmentReservationCancelledSerializersEquipmentLoanBatchDetailResponseRead =
  {
    data: EquipmentLoanBatchRead;
  };
export type EquipmentReservationCancel = {
  reason: string;
  /** Cancel only these items; all reserved items when empty. */
  equipment_ids?: number[];
};
export type EquipmentReservationHandedOverSerializersEquipmentLoanBatchDetailResponse =
  {
    data: EquipmentLoanBatch;
  };
export type EquipmentReservationHandedOverSerializersEquipmentLoanBatchDetailResponseRead =
  {
    data: EquipmentLoanBatchRead;
  };
export type EquipmentReservationHandOver = {
  /** Hand over only these items; every open line when empty. */
  equipment_ids?: number[];
  /** Optional per-item condition notes. */
  items?: LoanItemOut[];
};
export type EquipmentTypeCatalogListSerializersEquipmentTypePagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type EquipmentTypeCatalogListSerializersEquipmentTypePaginationMeta = {
  pagination: EquipmentTypeCatalogListSerializersEquipmentTypePagination;
};
export type EquipmentType = {
  name: string;
};
export type EquipmentTypeRead = {
  id: number;
  kind_id: number;
  name: string;
};
export type EquipmentTypeCatalogListSerializersEquipmentTypePaginatedResponse =
  {
    meta: EquipmentTypeCatalogListSerializersEquipmentTypePaginationMeta;
    data: EquipmentType[];
  };
export type EquipmentTypeCatalogListSerializersEquipmentTypePaginatedResponseRead =
  {
    meta: EquipmentTypeCatalogListSerializersEquipmentTypePaginationMeta;
    data: EquipmentTypeRead[];
  };
export type EquipmentTypeCatalogDetailSerializersEquipmentTypeDetailResponse = {
  data: EquipmentType;
};
export type EquipmentTypeCatalogDetailSerializersEquipmentTypeDetailResponseRead =
  {
    data: EquipmentTypeRead;
  };
export type EquipmentDetailAfterConditionChangeCollectionEquipmentDetailDetailResponse =
  {
    data: EquipmentDetail;
  };
export type EquipmentDetailAfterConditionChangeCollectionEquipmentDetailDetailResponseRead =
  {
    data: EquipmentDetailRead;
  };
export type DowntimeReasonEnum =
  | "maintenance"
  | "fault"
  | "calibration"
  | "safety_hold"
  | "renovation"
  | "other";
export type EquipmentChangeCondition = {
  condition: EquipmentConditionEnum;
  /** What is wrong or being serviced; back to operational, what was done. Kept in the downtime record. */
  reason: string;
  /** Required for in_maintenance and out_of_service.
    
    * `maintenance` - Maintenance
    * `fault` - Fault
    * `calibration` - Calibration
    * `safety_hold` - Safety hold
    * `renovation` - Renovation
    * `other` - Other */
  downtime_reason?: (DowntimeReasonEnum | NullEnum) | null;
  /** When the unit is expected back in use; empty while not known. */
  ends_at?: string | null;
  /** Cancel the reservations the downtime overlaps (409 downtime_booking_conflict lists them otherwise). */
  cancel_conflicting_bookings?: boolean;
};
export type EquipmentDetailAfterLifecycleChangeCollectionEquipmentDetailDetailResponse =
  {
    data: EquipmentDetail;
  };
export type EquipmentDetailAfterLifecycleChangeCollectionEquipmentDetailDetailResponseRead =
  {
    data: EquipmentDetailRead;
  };
export type EquipmentChangeLifecycle = {
  lifecycle_state: EquipmentLifecycleStateEnum;
  /** Why: last seen (lost), how it was found, why it is retired or transferred. Kept in the history. */
  reason: string;
  /** Required when lifecycle_state is transferred_out. */
  receiving_organisation?: string;
  /** Defaults to today for transferred_out. */
  transfer_date?: string | null;
};
export type EquipmentLoanExtendedSerializersEquipmentLoanDetailResponse = {
  data: EquipmentLoan;
};
export type EquipmentLoanExtendedSerializersEquipmentLoanDetailResponseRead = {
  data: EquipmentLoanRead;
};
export type EquipmentExtendLoan = {
  due_at: string;
};
export type EquipmentForceDeleteResult = {};
export type EquipmentForceDeleteReleased = {};
export type EquipmentForceDeleteReleasedRead = {
  bench_assignments: number;
  loans: number;
  license_assignments: number;
  bookings: number;
};
export type EquipmentForceDeleteResultRead = {
  id: number;
  released: EquipmentForceDeleteReleasedRead;
};
export type EquipmentForceDeletedSerializersEquipmentForceDeleteResultDetailResponse =
  {
    data: EquipmentForceDeleteResult;
  };
export type EquipmentForceDeletedSerializersEquipmentForceDeleteResultDetailResponseRead =
  {
    data: EquipmentForceDeleteResultRead;
  };
export type EquipmentForceDelete = {
  /** Operator reason for force-deleting this equipment and releasing active dependents. */
  reason: string;
  /** Must be true to confirm force deletion. */
  confirm: boolean;
};
export type EquipmentLoanOpenedSerializersEquipmentLoanDetailResponse = {
  data: EquipmentLoan;
};
export type EquipmentLoanOpenedSerializersEquipmentLoanDetailResponseRead = {
  data: EquipmentLoanRead;
};
export type EquipmentHandOver = {
  borrower_id?: number | null;
  borrower_name?: string;
  /** Email or phone; for borrowers without an account. */
  borrower_contact?: string;
  purpose?: string;
  /** When the equipment must be back; in the future. */
  due_at: string;
  condition_out?: string;
};
export type EquipmentLoanClosedSerializersEquipmentLoanDetailResponse = {
  data: EquipmentLoan;
};
export type EquipmentLoanClosedSerializersEquipmentLoanDetailResponseRead = {
  data: EquipmentLoanRead;
};
export type EquipmentReturn = {
  /** What is wrong with it; required when condition is in_maintenance or out_of_service. */
  condition_in?: string;
  /** The condition it came back in. in_maintenance or out_of_service takes it out of use now.
    
    * `operational` - Operational
    * `in_maintenance` - In maintenance
    * `out_of_service` - Out of service */
  condition: EquipmentConditionEnum;
  /** Returned not working: cancel the reservations the downtime overlaps (409 lists them otherwise). */
  cancel_conflicting_bookings?: boolean;
  bench_id?: number | null;
  station_id?: number | null;
  room_id?: number | null;
  location_note?: string;
};
export type ComputingActivityDetailApiComputingActivityDetailResponse = {
  data: ComputingActivity;
};
export type ComputingActivityDetailApiComputingActivityDetailResponseRead = {
  data: ComputingActivityRead;
};
export type EquipmentHardwareIdListHardwareIdsEquipmentHardwareIdPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type EquipmentHardwareIdListHardwareIdsEquipmentHardwareIdPaginationMeta =
  {
    pagination: EquipmentHardwareIdListHardwareIdsEquipmentHardwareIdPagination;
  };
export type EquipmentHardwareId = {
  id: number;
  value: string;
  /** Set only for IDs valid on one computer. */
  computing: LabsUidNamedReference | null;
  created_at: string;
};
export type EquipmentHardwareIdRead = {
  id: number;
  kind: ChoiceRead;
  value: string;
  /** Set only for IDs valid on one computer. */
  computing: LabsUidNamedReferenceRead | null;
  /** Read from a USB port, not from the device. */
  is_port_bound: boolean;
  created_at: string;
};
export type EquipmentHardwareIdListHardwareIdsEquipmentHardwareIdPaginatedResponse =
  {
    meta: EquipmentHardwareIdListHardwareIdsEquipmentHardwareIdPaginationMeta;
    data: EquipmentHardwareId[];
  };
export type EquipmentHardwareIdListHardwareIdsEquipmentHardwareIdPaginatedResponseRead =
  {
    meta: EquipmentHardwareIdListHardwareIdsEquipmentHardwareIdPaginationMeta;
    data: EquipmentHardwareIdRead[];
  };
export type EquipmentHardwareIdCreatedHardwareIdsEquipmentHardwareIdDetailResponse =
  {
    data: EquipmentHardwareId;
  };
export type EquipmentHardwareIdCreatedHardwareIdsEquipmentHardwareIdDetailResponseRead =
  {
    data: EquipmentHardwareIdRead;
  };
export type RegisterHardwareIdRequest = {
  kind: EquipmentHardwareIdKindEnum;
  value: string;
  /** Required for a port-bound PnP ID. */
  computing_id?: number | null;
};
export type EquipmentLoanDetailSerializersEquipmentLoanDetailResponse = {
  data: EquipmentLoan;
};
export type EquipmentLoanDetailSerializersEquipmentLoanDetailResponseRead = {
  data: EquipmentLoanRead;
};
export type EquipmentPlacementDetailSerializersEquipmentPlacementDetailResponse =
  {
    data: EquipmentPlacement;
  };
export type EquipmentPlacementDetailSerializersEquipmentPlacementDetailResponseRead =
  {
    data: EquipmentPlacementRead;
  };
export type EquipmentPlacementUpdatedSerializersEquipmentPlacementDetailResponse =
  {
    data: EquipmentPlacement;
  };
export type EquipmentPlacementUpdatedSerializersEquipmentPlacementDetailResponseRead =
  {
    data: EquipmentPlacementRead;
  };
export type MountTypeEnum = "rails" | "shelf" | "ears" | "zero_u";
export type ZeroUSideEnum = "left" | "right";
export type EquipmentPlacementWrite = {
  bench_id?: number | null;
  station_id?: number | null;
  room_id?: number | null;
  /** Required when no target is set; otherwise an optional detail such as a shelf. Trimmed. */
  location_note?: string;
  role?: string;
  position?: number;
  /** Station placements in a rack: lowest occupied unit (1 = bottom). */
  rack_unit?: number | null;
  rack_unit_height?: number | null;
  rack_face?: RackFaceEnum | BlankEnum;
  /** Rack placements: how the unit is held. Defaults to rails.
    
    * `rails` - rails
    * `shelf` - shelf
    * `ears` - ears
    * `zero_u` - zero_u */
  mount_type?: MountTypeEnum | BlankEnum;
  /** Required for a 0U unit: its side channel.
    
    * `left` - left
    * `right` - right */
  zero_u_side?: ZeroUSideEnum | BlankEnum;
  /** Rack placements: depth from the mounting face. Needed for units on both faces of a unit. */
  depth_mm?: number | null;
  /** A unit on a shelf: how far behind the mounting face its front sits. */
  shelf_offset_mm?: number | null;
  /** Non-rack station placements: compartment ID (drawer, shelf, locker, tray). */
  storage_compartment?: string;
};
export type EquipmentStatusChangeListSerializersEquipmentStatusChangePagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type EquipmentStatusChangeListSerializersEquipmentStatusChangePaginationMeta =
  {
    pagination: EquipmentStatusChangeListSerializersEquipmentStatusChangePagination;
  };
export type EquipmentStatusChange = {};
export type EquipmentStatusChangeRead = {
  display_status: LabsChoiceReferenceRead;
  previous_display_status: LabsChoiceReferenceRead | null;
  occurred_at: string;
  actor: UserReferenceRead | null;
  reason: string;
  details: {
    [key: string]: any;
  };
};
export type EquipmentStatusChangeListSerializersEquipmentStatusChangePaginatedResponse =
  {
    meta: EquipmentStatusChangeListSerializersEquipmentStatusChangePaginationMeta;
    data: EquipmentStatusChange[];
  };
export type EquipmentStatusChangeListSerializersEquipmentStatusChangePaginatedResponseRead =
  {
    meta: EquipmentStatusChangeListSerializersEquipmentStatusChangePaginationMeta;
    data: EquipmentStatusChangeRead[];
  };
export type EquipmentDetailApiViewResponseCollectionEquipmentDetailDetailResponse =
  {
    data: EquipmentDetail;
  };
export type EquipmentDetailApiViewResponseCollectionEquipmentDetailDetailResponseRead =
  {
    data: EquipmentDetailRead;
  };
export type EquipmentComputingProfileUpdate = {
  technical_user_id?: number | null;
};
export type PatchedEquipmentUpdate = {
  /** Immutable after creation. Leave it out or send the current value; another value returns 409 resource_field_immutable. */
  sku?: string;
  name?: string;
  serial_number?: string;
  /** Label that already existed on the asset before it was registered. */
  log_label?: string;
  details?: string;
  metadata?: any;
  /** Planned date when the equipment should be replaced. */
  replacement_date?: string | null;
  /** Firmware currently installed on this unit. */
  firmware_version?: string;
  /** Nameplate power consumption in watts. */
  power_draw_w?: number | null;
  weight_kg?: string | null;
  /** How often the unit is calibrated; proposes the next due date when a calibration is recorded. Empty: calibrated when needed. Only set while calibration is required. */
  calibration_interval_months?: number | null;
  mac_address?: string;
  /** Output channels (power). */
  channels?: number | null;
  /** Output capacity in watts (power). */
  power_rating?: number | null;
  /** Keys length_mm, width_mm, height_mm (mechanical, furniture). */
  dimensions?: any;
  computing?: EquipmentComputingProfileUpdate;
  kind_id?: number;
  type_id?: number | null;
  manufacturer_id?: number | null;
  product_model_id?: number | null;
  owner_id?: number | null;
  /** Owning department. */
  department_id?: number | null;
  /** Owning team; must belong to the selected department. */
  group_id?: number | null;
  warranty_end_date?: string | null;
  /** History and due dates are kept as ResourceServiceRecord (kind=calibration). */
  is_calibration_required?: boolean;
  material_id?: number | null;
  size_id?: number | null;
  resolution_id?: number | null;
  protocol_id?: number | null;
  customer_id?: number | null;
  interfaces_ids?: number[];
  characteristics_ids?: number[];
};
export type EquipmentMatchResult = {};
export type EquipmentMatch = {};
export type RequirementResult = {};
export type RequirementResultRead = {
  spec_definition_id: number;
  name: string;
  /** matched, missed, or unknown (no value for this model). */
  status: LabsChoiceReferenceRead;
  actual: string | null;
};
export type EquipmentMatchRead = {
  equipment: LabsUidNamedReferenceRead;
  product_model: LabsNamedReferenceRead;
  /** Share of requirements met, 0 to 1. */
  score: string;
  /** Every required requirement is met. */
  is_full_match: boolean;
  requirements: RequirementResultRead[];
  /** Current bench, station, room or note; may be empty. */
  location: string;
  condition: LabsChoiceReferenceRead;
  is_on_loan: boolean;
};
export type EquipmentMatchResultRead = {
  /** More units matched than were returned. */
  is_truncated: boolean;
  matches: EquipmentMatchRead[];
};
export type EquipmentMatchActionMatchingEquipmentMatchResultDetailResponse = {
  data: EquipmentMatchResult;
};
export type EquipmentMatchActionMatchingEquipmentMatchResultDetailResponseRead =
  {
    data: EquipmentMatchResultRead;
  };
export type SpecRequirementOpEnum =
  "eq" | "neq" | "gte" | "lte" | "between" | "in" | "contains";
export type SpecRequirement = {
  spec_definition_id: number;
  /** Numbers: eq, neq, gte, lte, between ([min, max]), in. Text: eq, neq, in, contains. Yes/no: eq, neq.
    
    * `eq` - eq
    * `neq` - neq
    * `gte` - gte
    * `lte` - lte
    * `between` - between
    * `in` - in
    * `contains` - contains */
  op: SpecRequirementOpEnum;
  /** A number, text or yes/no; a list for in and between. */
  value: any;
  /** Converted with SI prefixes, e.g. GHz to MHz. */
  unit?: string;
  /** False: only raises the rank. */
  required?: boolean;
};
export type EquipmentMatchRequest = {
  requirements?: SpecRequirement[];
  category_id?: number;
  kind_id?: number;
  type_id?: number;
  manufacturer_id?: number;
  product_model_id?: number;
  department_id?: number;
  /** Placed in this room now. */
  room_id?: number;
  available_from?: string;
  /** At most 31 days after available_from. */
  available_until?: string;
  /** Also units missing exactly one required requirement. */
  include_near_matches?: boolean;
  limit?: number;
};
export type ComputingActivitySummary = {
  total_count: number;
  /** Resources without a recorded status or with an unrecognized status. */
  unknown_status_count: number;
  /** All code-defined states, including zero counts. Values are extensible. */
  statuses: SummaryStatusCount[];
};
export type ComputingActivitySummaryDataSerializersComputingActivitySummaryDetailResponse =
  {
    data: ComputingActivitySummary;
  };
export type EquipmentFacetsFacetsEquipmentFacetPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type EquipmentFacetsFacetsEquipmentFacetPaginationMeta = {
  pagination: EquipmentFacetsFacetsEquipmentFacetPagination;
};
export type EquipmentFacet = {};
export type FacetValue = {};
export type FacetValueRead = {
  id: number;
  name: string;
};
export type EquipmentFacetRead = {
  value: FacetValueRead | null;
  equipment_count: number;
};
export type EquipmentFacetsFacetsEquipmentFacetPaginatedResponse = {
  meta: EquipmentFacetsFacetsEquipmentFacetPaginationMeta;
  data: EquipmentFacet[];
};
export type EquipmentFacetsFacetsEquipmentFacetPaginatedResponseRead = {
  meta: EquipmentFacetsFacetsEquipmentFacetPaginationMeta;
  data: EquipmentFacetRead[];
};
export type EquipmentFiltersFilteringFilterMetadataDetailResponse = {
  data: FilterMetadata;
};
export type EquipmentReferenceData = {};
export type LabsGroupReference = {};
export type LabsGroupReferenceRead = {
  id: number;
  name: string;
};
export type EquipmentMaterialOption = {};
export type EquipmentMaterialOptionRead = {
  id: number;
  name: string;
};
export type EquipmentDisplaySizeOption = {};
export type EquipmentDisplaySizeOptionRead = {
  id: number;
  /** Label shown in the select, e.g. 27". */
  size: string;
};
export type EquipmentDisplayResolutionOption = {};
export type EquipmentDisplayResolutionOptionRead = {
  id: number;
  /** Label shown in the select, e.g. QHD. */
  resolution: string;
};
export type EquipmentNetworkingProtocolOption = {};
export type EquipmentNetworkingProtocolOptionRead = {
  id: number;
  name: string;
};
export type EquipmentSampleCustomerOption = {};
export type EquipmentSampleCustomerOptionRead = {
  id: number;
  name: string;
};
export type EquipmentInterfaceOption = {};
export type EquipmentInterfaceOptionRead = {
  id: number;
  name: string;
};
export type EquipmentSampleCharacteristicOption = {};
export type EquipmentSampleCharacteristicOptionRead = {
  id: number;
  name: string;
};
export type EquipmentTechnicalUserOption = {};
export type EquipmentTechnicalUserOptionRead = {
  id: number;
  username: string;
};
export type EquipmentReferenceDataRead = {
  kinds: EquipmentKindRead[];
  types: EquipmentTypeRead[];
  manufacturers: EquipmentManufacturerRead[];
  product_models: EquipmentProductModelRead[];
  groups: LabsGroupReferenceRead[];
  owners: UserReferenceRead[];
  categories: EquipmentCategoryRead[];
  materials: EquipmentMaterialOptionRead[];
  sizes: EquipmentDisplaySizeOptionRead[];
  resolutions: EquipmentDisplayResolutionOptionRead[];
  protocols: EquipmentNetworkingProtocolOptionRead[];
  customers: EquipmentSampleCustomerOptionRead[];
  interfaces: EquipmentInterfaceOptionRead[];
  characteristics: EquipmentSampleCharacteristicOptionRead[];
  technical_users: EquipmentTechnicalUserOptionRead[];
};
export type EquipmentReferenceDataCollectionEquipmentReferenceDataDetailResponse =
  {
    data: EquipmentReferenceData;
  };
export type EquipmentReferenceDataCollectionEquipmentReferenceDataDetailResponseRead =
  {
    data: EquipmentReferenceDataRead;
  };
export type EquipmentCategoryReferenceListSerializersEquipmentCategoryCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type EquipmentCategoryReferenceListSerializersEquipmentCategoryCatalogRecordPaginationMeta =
  {
    pagination: EquipmentCategoryReferenceListSerializersEquipmentCategoryCatalogRecordPagination;
  };
export type EquipmentCategoryCatalogRecord = {};
export type EquipmentCategoryCatalogRecordRead = {
  id: number;
  name: string;
  /** Stable code used by the code base (e.g. 'computing'). Filled from the name when empty. Renaming the category never changes it. */
  key: string | null;
  definition: string;
  /** Units can be lent and reserved. */
  is_bookable: boolean;
  /** Units can be assigned to a bench. */
  is_placeable_on_bench: boolean;
  /** Units may require calibration. */
  is_calibratable: boolean;
  /** Units carry computing columns and may run the monitoring agent (ComputingProfile). */
  is_monitored: boolean;
  is_active: boolean;
};
export type EquipmentCategoryReferenceListSerializersEquipmentCategoryCatalogRecordPaginatedResponse =
  {
    meta: EquipmentCategoryReferenceListSerializersEquipmentCategoryCatalogRecordPaginationMeta;
    data: EquipmentCategoryCatalogRecord[];
  };
export type EquipmentCategoryReferenceListSerializersEquipmentCategoryCatalogRecordPaginatedResponseRead =
  {
    meta: EquipmentCategoryReferenceListSerializersEquipmentCategoryCatalogRecordPaginationMeta;
    data: EquipmentCategoryCatalogRecordRead[];
  };
export type EquipmentCategoryReferenceDetailSerializersEquipmentCategoryCatalogRecordDetailResponse =
  {
    data: EquipmentCategoryCatalogRecord;
  };
export type EquipmentCategoryReferenceDetailSerializersEquipmentCategoryCatalogRecordDetailResponseRead =
  {
    data: EquipmentCategoryCatalogRecordRead;
  };
export type DepartmentReferenceListSerializersDepartmentCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type DepartmentReferenceListSerializersDepartmentCatalogRecordPaginationMeta =
  {
    pagination: DepartmentReferenceListSerializersDepartmentCatalogRecordPagination;
  };
export type DepartmentCatalogRecord = {};
export type DepartmentCatalogRecordRead = {
  id: number;
  name: string;
  description: string;
  is_active: boolean;
};
export type DepartmentReferenceListSerializersDepartmentCatalogRecordPaginatedResponse =
  {
    meta: DepartmentReferenceListSerializersDepartmentCatalogRecordPaginationMeta;
    data: DepartmentCatalogRecord[];
  };
export type DepartmentReferenceListSerializersDepartmentCatalogRecordPaginatedResponseRead =
  {
    meta: DepartmentReferenceListSerializersDepartmentCatalogRecordPaginationMeta;
    data: DepartmentCatalogRecordRead[];
  };
export type DepartmentReferenceCreateSerializersDepartmentCatalogRecordDetailResponse =
  {
    data: DepartmentCatalogRecord;
  };
export type DepartmentReferenceCreateSerializersDepartmentCatalogRecordDetailResponseRead =
  {
    data: DepartmentCatalogRecordRead;
  };
export type DepartmentCatalogCreate = {
  name: string;
  description?: string;
  is_active?: boolean;
};
export type DepartmentReferenceDetailSerializersDepartmentCatalogRecordDetailResponse =
  {
    data: DepartmentCatalogRecord;
  };
export type DepartmentReferenceDetailSerializersDepartmentCatalogRecordDetailResponseRead =
  {
    data: DepartmentCatalogRecordRead;
  };
export type DisplayResolutionReferenceListSerializersDisplayResolutionCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type DisplayResolutionReferenceListSerializersDisplayResolutionCatalogRecordPaginationMeta =
  {
    pagination: DisplayResolutionReferenceListSerializersDisplayResolutionCatalogRecordPagination;
  };
export type DisplayResolutionCatalogRecord = {};
export type DisplayResolutionCatalogRecordRead = {
  id: number;
  /** Label shown in the select, e.g. QHD. */
  resolution: string;
  width_px: number | null;
  height_px: number | null;
};
export type DisplayResolutionReferenceListSerializersDisplayResolutionCatalogRecordPaginatedResponse =
  {
    meta: DisplayResolutionReferenceListSerializersDisplayResolutionCatalogRecordPaginationMeta;
    data: DisplayResolutionCatalogRecord[];
  };
export type DisplayResolutionReferenceListSerializersDisplayResolutionCatalogRecordPaginatedResponseRead =
  {
    meta: DisplayResolutionReferenceListSerializersDisplayResolutionCatalogRecordPaginationMeta;
    data: DisplayResolutionCatalogRecordRead[];
  };
export type DisplayResolutionReferenceCreateSerializersDisplayResolutionCatalogRecordDetailResponse =
  {
    data: DisplayResolutionCatalogRecord;
  };
export type DisplayResolutionReferenceCreateSerializersDisplayResolutionCatalogRecordDetailResponseRead =
  {
    data: DisplayResolutionCatalogRecordRead;
  };
export type DisplayResolutionCatalogCreate = {
  /** Label shown in the select, e.g. QHD. */
  resolution: string;
  width_px?: number | null;
  height_px?: number | null;
};
export type DisplayResolutionReferenceDetailSerializersDisplayResolutionCatalogRecordDetailResponse =
  {
    data: DisplayResolutionCatalogRecord;
  };
export type DisplayResolutionReferenceDetailSerializersDisplayResolutionCatalogRecordDetailResponseRead =
  {
    data: DisplayResolutionCatalogRecordRead;
  };
export type DisplaySizeReferenceListSerializersDisplaySizeCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type DisplaySizeReferenceListSerializersDisplaySizeCatalogRecordPaginationMeta =
  {
    pagination: DisplaySizeReferenceListSerializersDisplaySizeCatalogRecordPagination;
  };
export type DisplaySizeCatalogRecord = {};
export type DisplaySizeCatalogRecordRead = {
  id: number;
  /** Label shown in the select, e.g. 27". */
  size: string;
  /** Diagonal in inches. */
  diagonal_in: string | null;
};
export type DisplaySizeReferenceListSerializersDisplaySizeCatalogRecordPaginatedResponse =
  {
    meta: DisplaySizeReferenceListSerializersDisplaySizeCatalogRecordPaginationMeta;
    data: DisplaySizeCatalogRecord[];
  };
export type DisplaySizeReferenceListSerializersDisplaySizeCatalogRecordPaginatedResponseRead =
  {
    meta: DisplaySizeReferenceListSerializersDisplaySizeCatalogRecordPaginationMeta;
    data: DisplaySizeCatalogRecordRead[];
  };
export type DisplaySizeReferenceCreateSerializersDisplaySizeCatalogRecordDetailResponse =
  {
    data: DisplaySizeCatalogRecord;
  };
export type DisplaySizeReferenceCreateSerializersDisplaySizeCatalogRecordDetailResponseRead =
  {
    data: DisplaySizeCatalogRecordRead;
  };
export type DisplaySizeCatalogCreate = {
  /** Label shown in the select, e.g. 27". */
  size: string;
  /** Diagonal in inches. */
  diagonal_in?: string | null;
};
export type DisplaySizeReferenceDetailSerializersDisplaySizeCatalogRecordDetailResponse =
  {
    data: DisplaySizeCatalogRecord;
  };
export type DisplaySizeReferenceDetailSerializersDisplaySizeCatalogRecordDetailResponseRead =
  {
    data: DisplaySizeCatalogRecordRead;
  };
export type GroupReferenceListSerializersGroupCatalogRecordPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type GroupReferenceListSerializersGroupCatalogRecordPaginationMeta = {
  pagination: GroupReferenceListSerializersGroupCatalogRecordPagination;
};
export type GroupCatalogRecord = {};
export type GroupCatalogRecordRead = {
  id: number;
  name: string;
  description: string;
  department_id: number | null;
  is_active: boolean;
};
export type GroupReferenceListSerializersGroupCatalogRecordPaginatedResponse = {
  meta: GroupReferenceListSerializersGroupCatalogRecordPaginationMeta;
  data: GroupCatalogRecord[];
};
export type GroupReferenceListSerializersGroupCatalogRecordPaginatedResponseRead =
  {
    meta: GroupReferenceListSerializersGroupCatalogRecordPaginationMeta;
    data: GroupCatalogRecordRead[];
  };
export type GroupReferenceCreateSerializersGroupCatalogRecordDetailResponse = {
  data: GroupCatalogRecord;
};
export type GroupReferenceCreateSerializersGroupCatalogRecordDetailResponseRead =
  {
    data: GroupCatalogRecordRead;
  };
export type GroupCatalogCreate = {
  name: string;
  description?: string;
  department_id?: number | null;
  is_active?: boolean;
};
export type GroupReferenceDetailSerializersGroupCatalogRecordDetailResponse = {
  data: GroupCatalogRecord;
};
export type GroupReferenceDetailSerializersGroupCatalogRecordDetailResponseRead =
  {
    data: GroupCatalogRecordRead;
  };
export type EquipmentInterfaceReferenceListSerializersEquipmentInterfaceCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type EquipmentInterfaceReferenceListSerializersEquipmentInterfaceCatalogRecordPaginationMeta =
  {
    pagination: EquipmentInterfaceReferenceListSerializersEquipmentInterfaceCatalogRecordPagination;
  };
export type EquipmentInterfaceCatalogRecord = {};
export type EquipmentInterfaceCatalogRecordRead = {
  id: number;
  name: string;
};
export type EquipmentInterfaceReferenceListSerializersEquipmentInterfaceCatalogRecordPaginatedResponse =
  {
    meta: EquipmentInterfaceReferenceListSerializersEquipmentInterfaceCatalogRecordPaginationMeta;
    data: EquipmentInterfaceCatalogRecord[];
  };
export type EquipmentInterfaceReferenceListSerializersEquipmentInterfaceCatalogRecordPaginatedResponseRead =
  {
    meta: EquipmentInterfaceReferenceListSerializersEquipmentInterfaceCatalogRecordPaginationMeta;
    data: EquipmentInterfaceCatalogRecordRead[];
  };
export type EquipmentInterfaceReferenceCreateSerializersEquipmentInterfaceCatalogRecordDetailResponse =
  {
    data: EquipmentInterfaceCatalogRecord;
  };
export type EquipmentInterfaceReferenceCreateSerializersEquipmentInterfaceCatalogRecordDetailResponseRead =
  {
    data: EquipmentInterfaceCatalogRecordRead;
  };
export type EquipmentInterfaceCatalogCreate = {
  name: string;
};
export type EquipmentInterfaceReferenceDetailSerializersEquipmentInterfaceCatalogRecordDetailResponse =
  {
    data: EquipmentInterfaceCatalogRecord;
  };
export type EquipmentInterfaceReferenceDetailSerializersEquipmentInterfaceCatalogRecordDetailResponseRead =
  {
    data: EquipmentInterfaceCatalogRecordRead;
  };
export type EquipmentKindReferenceListSerializersEquipmentKindCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type EquipmentKindReferenceListSerializersEquipmentKindCatalogRecordPaginationMeta =
  {
    pagination: EquipmentKindReferenceListSerializersEquipmentKindCatalogRecordPagination;
  };
export type EquipmentKindCatalogRecord = {};
export type EquipmentKindCatalogRecordRead = {
  id: number;
  name: string;
  category_id: number;
  is_active: boolean;
};
export type EquipmentKindReferenceListSerializersEquipmentKindCatalogRecordPaginatedResponse =
  {
    meta: EquipmentKindReferenceListSerializersEquipmentKindCatalogRecordPaginationMeta;
    data: EquipmentKindCatalogRecord[];
  };
export type EquipmentKindReferenceListSerializersEquipmentKindCatalogRecordPaginatedResponseRead =
  {
    meta: EquipmentKindReferenceListSerializersEquipmentKindCatalogRecordPaginationMeta;
    data: EquipmentKindCatalogRecordRead[];
  };
export type EquipmentKindReferenceCreateSerializersEquipmentKindCatalogRecordDetailResponse =
  {
    data: EquipmentKindCatalogRecord;
  };
export type EquipmentKindReferenceCreateSerializersEquipmentKindCatalogRecordDetailResponseRead =
  {
    data: EquipmentKindCatalogRecordRead;
  };
export type EquipmentKindCatalogCreate = {
  name: string;
  category_id: number;
  is_active?: boolean;
};
export type EquipmentKindReferenceDetailSerializersEquipmentKindCatalogRecordDetailResponse =
  {
    data: EquipmentKindCatalogRecord;
  };
export type EquipmentKindReferenceDetailSerializersEquipmentKindCatalogRecordDetailResponseRead =
  {
    data: EquipmentKindCatalogRecordRead;
  };
export type EquipmentManufacturerReferenceListSerializersEquipmentManufacturerCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type EquipmentManufacturerReferenceListSerializersEquipmentManufacturerCatalogRecordPaginationMeta =
  {
    pagination: EquipmentManufacturerReferenceListSerializersEquipmentManufacturerCatalogRecordPagination;
  };
export type EquipmentManufacturerCatalogRecord = {};
export type EquipmentManufacturerCatalogRecordRead = {
  id: number;
  name: string;
  category_ids: number[];
  is_active: boolean;
};
export type EquipmentManufacturerReferenceListSerializersEquipmentManufacturerCatalogRecordPaginatedResponse =
  {
    meta: EquipmentManufacturerReferenceListSerializersEquipmentManufacturerCatalogRecordPaginationMeta;
    data: EquipmentManufacturerCatalogRecord[];
  };
export type EquipmentManufacturerReferenceListSerializersEquipmentManufacturerCatalogRecordPaginatedResponseRead =
  {
    meta: EquipmentManufacturerReferenceListSerializersEquipmentManufacturerCatalogRecordPaginationMeta;
    data: EquipmentManufacturerCatalogRecordRead[];
  };
export type EquipmentManufacturerReferenceCreateSerializersEquipmentManufacturerCatalogRecordDetailResponse =
  {
    data: EquipmentManufacturerCatalogRecord;
  };
export type EquipmentManufacturerReferenceCreateSerializersEquipmentManufacturerCatalogRecordDetailResponseRead =
  {
    data: EquipmentManufacturerCatalogRecordRead;
  };
export type EquipmentManufacturerCatalogCreate = {
  name: string;
  category_ids?: number[];
  is_active?: boolean;
};
export type EquipmentManufacturerReferenceDetailSerializersEquipmentManufacturerCatalogRecordDetailResponse =
  {
    data: EquipmentManufacturerCatalogRecord;
  };
export type EquipmentManufacturerReferenceDetailSerializersEquipmentManufacturerCatalogRecordDetailResponseRead =
  {
    data: EquipmentManufacturerCatalogRecordRead;
  };
export type MaterialReferenceListSerializersMaterialCatalogRecordPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type MaterialReferenceListSerializersMaterialCatalogRecordPaginationMeta =
  {
    pagination: MaterialReferenceListSerializersMaterialCatalogRecordPagination;
  };
export type MaterialCatalogRecord = {};
export type MaterialCatalogRecordRead = {
  id: number;
  name: string;
};
export type MaterialReferenceListSerializersMaterialCatalogRecordPaginatedResponse =
  {
    meta: MaterialReferenceListSerializersMaterialCatalogRecordPaginationMeta;
    data: MaterialCatalogRecord[];
  };
export type MaterialReferenceListSerializersMaterialCatalogRecordPaginatedResponseRead =
  {
    meta: MaterialReferenceListSerializersMaterialCatalogRecordPaginationMeta;
    data: MaterialCatalogRecordRead[];
  };
export type MaterialReferenceCreateSerializersMaterialCatalogRecordDetailResponse =
  {
    data: MaterialCatalogRecord;
  };
export type MaterialReferenceCreateSerializersMaterialCatalogRecordDetailResponseRead =
  {
    data: MaterialCatalogRecordRead;
  };
export type MaterialCatalogCreate = {
  name: string;
};
export type MaterialReferenceDetailSerializersMaterialCatalogRecordDetailResponse =
  {
    data: MaterialCatalogRecord;
  };
export type MaterialReferenceDetailSerializersMaterialCatalogRecordDetailResponseRead =
  {
    data: MaterialCatalogRecordRead;
  };
export type NetworkingProtocolReferenceListSerializersNetworkingProtocolCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type NetworkingProtocolReferenceListSerializersNetworkingProtocolCatalogRecordPaginationMeta =
  {
    pagination: NetworkingProtocolReferenceListSerializersNetworkingProtocolCatalogRecordPagination;
  };
export type NetworkingProtocolCatalogRecord = {};
export type NetworkingProtocolCatalogRecordRead = {
  id: number;
  name: string;
};
export type NetworkingProtocolReferenceListSerializersNetworkingProtocolCatalogRecordPaginatedResponse =
  {
    meta: NetworkingProtocolReferenceListSerializersNetworkingProtocolCatalogRecordPaginationMeta;
    data: NetworkingProtocolCatalogRecord[];
  };
export type NetworkingProtocolReferenceListSerializersNetworkingProtocolCatalogRecordPaginatedResponseRead =
  {
    meta: NetworkingProtocolReferenceListSerializersNetworkingProtocolCatalogRecordPaginationMeta;
    data: NetworkingProtocolCatalogRecordRead[];
  };
export type NetworkingProtocolReferenceCreateSerializersNetworkingProtocolCatalogRecordDetailResponse =
  {
    data: NetworkingProtocolCatalogRecord;
  };
export type NetworkingProtocolReferenceCreateSerializersNetworkingProtocolCatalogRecordDetailResponseRead =
  {
    data: NetworkingProtocolCatalogRecordRead;
  };
export type NetworkingProtocolCatalogCreate = {
  name: string;
};
export type NetworkingProtocolReferenceDetailSerializersNetworkingProtocolCatalogRecordDetailResponse =
  {
    data: NetworkingProtocolCatalogRecord;
  };
export type NetworkingProtocolReferenceDetailSerializersNetworkingProtocolCatalogRecordDetailResponseRead =
  {
    data: NetworkingProtocolCatalogRecordRead;
  };
export type ProductModelSpecificationReferenceListSerializersProductModelSpecificationCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type ProductModelSpecificationReferenceListSerializersProductModelSpecificationCatalogRecordPaginationMeta =
  {
    pagination: ProductModelSpecificationReferenceListSerializersProductModelSpecificationCatalogRecordPagination;
  };
export type ProductModelSpecificationCatalogRecord = {};
export type ProductModelSpecificationCatalogRecordRead = {
  id: number;
  product_model_id: number;
  definition_id: number;
  value: string;
};
export type ProductModelSpecificationReferenceListSerializersProductModelSpecificationCatalogRecordPaginatedResponse =
  {
    meta: ProductModelSpecificationReferenceListSerializersProductModelSpecificationCatalogRecordPaginationMeta;
    data: ProductModelSpecificationCatalogRecord[];
  };
export type ProductModelSpecificationReferenceListSerializersProductModelSpecificationCatalogRecordPaginatedResponseRead =
  {
    meta: ProductModelSpecificationReferenceListSerializersProductModelSpecificationCatalogRecordPaginationMeta;
    data: ProductModelSpecificationCatalogRecordRead[];
  };
export type ProductModelSpecificationReferenceCreateSerializersProductModelSpecificationCatalogRecordDetailResponse =
  {
    data: ProductModelSpecificationCatalogRecord;
  };
export type ProductModelSpecificationReferenceCreateSerializersProductModelSpecificationCatalogRecordDetailResponseRead =
  {
    data: ProductModelSpecificationCatalogRecordRead;
  };
export type ProductModelSpecificationCatalogCreate = {
  product_model_id: number;
  definition_id: number;
  value: string;
};
export type ProductModelSpecificationReferenceDetailSerializersProductModelSpecificationCatalogRecordDetailResponse =
  {
    data: ProductModelSpecificationCatalogRecord;
  };
export type ProductModelSpecificationReferenceDetailSerializersProductModelSpecificationCatalogRecordDetailResponseRead =
  {
    data: ProductModelSpecificationCatalogRecordRead;
  };
export type EquipmentProductModelReferenceListSerializersEquipmentProductModelCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type EquipmentProductModelReferenceListSerializersEquipmentProductModelCatalogRecordPaginationMeta =
  {
    pagination: EquipmentProductModelReferenceListSerializersEquipmentProductModelCatalogRecordPagination;
  };
export type EquipmentProductModelCatalogRecord = {};
export type EquipmentProductModelCatalogRecordRead = {
  id: number;
  name: string;
  manufacturer_id: number;
  equipment_type_id: number;
  /** Copied to new assets of this model when empty. */
  default_power_draw_w: number | null;
  /** Copied to new assets of this model when empty. */
  default_weight_kg: string | null;
  /** Published width, side to side (mm). */
  width_mm: number | null;
  /** Published depth, front to back (mm). */
  depth_mm: number | null;
  /** Published height (mm). */
  height_mm: number | null;
  /** Datasheet or manufacturer page the size comes from. */
  size_reference: string;
  is_active: boolean;
};
export type EquipmentProductModelReferenceListSerializersEquipmentProductModelCatalogRecordPaginatedResponse =
  {
    meta: EquipmentProductModelReferenceListSerializersEquipmentProductModelCatalogRecordPaginationMeta;
    data: EquipmentProductModelCatalogRecord[];
  };
export type EquipmentProductModelReferenceListSerializersEquipmentProductModelCatalogRecordPaginatedResponseRead =
  {
    meta: EquipmentProductModelReferenceListSerializersEquipmentProductModelCatalogRecordPaginationMeta;
    data: EquipmentProductModelCatalogRecordRead[];
  };
export type EquipmentProductModelReferenceCreateSerializersEquipmentProductModelCatalogRecordDetailResponse =
  {
    data: EquipmentProductModelCatalogRecord;
  };
export type EquipmentProductModelReferenceCreateSerializersEquipmentProductModelCatalogRecordDetailResponseRead =
  {
    data: EquipmentProductModelCatalogRecordRead;
  };
export type EquipmentProductModelCatalogCreate = {
  name: string;
  manufacturer_id: number;
  equipment_type_id: number;
  /** Copied to new assets of this model when empty. */
  default_power_draw_w?: number | null;
  /** Copied to new assets of this model when empty. */
  default_weight_kg?: string | null;
  /** Published width, side to side (mm). */
  width_mm?: number | null;
  /** Published depth, front to back (mm). */
  depth_mm?: number | null;
  /** Published height (mm). */
  height_mm?: number | null;
  /** Datasheet or manufacturer page the size comes from. */
  size_reference?: string;
  is_active?: boolean;
};
export type EquipmentProductModelReferenceDetailSerializersEquipmentProductModelCatalogRecordDetailResponse =
  {
    data: EquipmentProductModelCatalogRecord;
  };
export type EquipmentProductModelReferenceDetailSerializersEquipmentProductModelCatalogRecordDetailResponseRead =
  {
    data: EquipmentProductModelCatalogRecordRead;
  };
export type SampleCharacteristicReferenceListSerializersSampleCharacteristicCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type SampleCharacteristicReferenceListSerializersSampleCharacteristicCatalogRecordPaginationMeta =
  {
    pagination: SampleCharacteristicReferenceListSerializersSampleCharacteristicCatalogRecordPagination;
  };
export type SampleCharacteristicCatalogRecord = {};
export type SampleCharacteristicCatalogRecordRead = {
  id: number;
  name: string;
};
export type SampleCharacteristicReferenceListSerializersSampleCharacteristicCatalogRecordPaginatedResponse =
  {
    meta: SampleCharacteristicReferenceListSerializersSampleCharacteristicCatalogRecordPaginationMeta;
    data: SampleCharacteristicCatalogRecord[];
  };
export type SampleCharacteristicReferenceListSerializersSampleCharacteristicCatalogRecordPaginatedResponseRead =
  {
    meta: SampleCharacteristicReferenceListSerializersSampleCharacteristicCatalogRecordPaginationMeta;
    data: SampleCharacteristicCatalogRecordRead[];
  };
export type SampleCharacteristicReferenceCreateSerializersSampleCharacteristicCatalogRecordDetailResponse =
  {
    data: SampleCharacteristicCatalogRecord;
  };
export type SampleCharacteristicReferenceCreateSerializersSampleCharacteristicCatalogRecordDetailResponseRead =
  {
    data: SampleCharacteristicCatalogRecordRead;
  };
export type SampleCharacteristicCatalogCreate = {
  name: string;
};
export type SampleCharacteristicReferenceDetailSerializersSampleCharacteristicCatalogRecordDetailResponse =
  {
    data: SampleCharacteristicCatalogRecord;
  };
export type SampleCharacteristicReferenceDetailSerializersSampleCharacteristicCatalogRecordDetailResponseRead =
  {
    data: SampleCharacteristicCatalogRecordRead;
  };
export type SampleCustomerReferenceListSerializersSampleCustomerCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type SampleCustomerReferenceListSerializersSampleCustomerCatalogRecordPaginationMeta =
  {
    pagination: SampleCustomerReferenceListSerializersSampleCustomerCatalogRecordPagination;
  };
export type SampleCustomerCatalogRecord = {};
export type SampleCustomerCatalogRecordRead = {
  id: number;
  name: string;
};
export type SampleCustomerReferenceListSerializersSampleCustomerCatalogRecordPaginatedResponse =
  {
    meta: SampleCustomerReferenceListSerializersSampleCustomerCatalogRecordPaginationMeta;
    data: SampleCustomerCatalogRecord[];
  };
export type SampleCustomerReferenceListSerializersSampleCustomerCatalogRecordPaginatedResponseRead =
  {
    meta: SampleCustomerReferenceListSerializersSampleCustomerCatalogRecordPaginationMeta;
    data: SampleCustomerCatalogRecordRead[];
  };
export type SampleCustomerReferenceCreateSerializersSampleCustomerCatalogRecordDetailResponse =
  {
    data: SampleCustomerCatalogRecord;
  };
export type SampleCustomerReferenceCreateSerializersSampleCustomerCatalogRecordDetailResponseRead =
  {
    data: SampleCustomerCatalogRecordRead;
  };
export type SampleCustomerCatalogCreate = {
  name: string;
};
export type SampleCustomerReferenceDetailSerializersSampleCustomerCatalogRecordDetailResponse =
  {
    data: SampleCustomerCatalogRecord;
  };
export type SampleCustomerReferenceDetailSerializersSampleCustomerCatalogRecordDetailResponseRead =
  {
    data: SampleCustomerCatalogRecordRead;
  };
export type SpecificationDefinitionReferenceListSerializersSpecificationDefinitionCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type SpecificationDefinitionReferenceListSerializersSpecificationDefinitionCatalogRecordPaginationMeta =
  {
    pagination: SpecificationDefinitionReferenceListSerializersSpecificationDefinitionCatalogRecordPagination;
  };
export type SpecificationDefinitionCatalogRecord = {};
export type SpecificationDefinitionCatalogRecordRead = {
  id: number;
  name: string;
  category_id: number | null;
  unit: string;
  value_type: ChoiceRead;
  is_active: boolean;
};
export type SpecificationDefinitionReferenceListSerializersSpecificationDefinitionCatalogRecordPaginatedResponse =
  {
    meta: SpecificationDefinitionReferenceListSerializersSpecificationDefinitionCatalogRecordPaginationMeta;
    data: SpecificationDefinitionCatalogRecord[];
  };
export type SpecificationDefinitionReferenceListSerializersSpecificationDefinitionCatalogRecordPaginatedResponseRead =
  {
    meta: SpecificationDefinitionReferenceListSerializersSpecificationDefinitionCatalogRecordPaginationMeta;
    data: SpecificationDefinitionCatalogRecordRead[];
  };
export type SpecificationDefinitionReferenceCreateSerializersSpecificationDefinitionCatalogRecordDetailResponse =
  {
    data: SpecificationDefinitionCatalogRecord;
  };
export type SpecificationDefinitionReferenceCreateSerializersSpecificationDefinitionCatalogRecordDetailResponseRead =
  {
    data: SpecificationDefinitionCatalogRecordRead;
  };
export type ValueTypeEnum = "text" | "number" | "boolean";
export type SpecificationDefinitionCatalogCreate = {
  name: string;
  category_id?: number | null;
  unit?: string;
  value_type?: ValueTypeEnum;
  is_active?: boolean;
};
export type SpecificationDefinitionReferenceDetailSerializersSpecificationDefinitionCatalogRecordDetailResponse =
  {
    data: SpecificationDefinitionCatalogRecord;
  };
export type SpecificationDefinitionReferenceDetailSerializersSpecificationDefinitionCatalogRecordDetailResponseRead =
  {
    data: SpecificationDefinitionCatalogRecordRead;
  };
export type TechnicalUserReferenceListSerializersTechnicalUserCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type TechnicalUserReferenceListSerializersTechnicalUserCatalogRecordPaginationMeta =
  {
    pagination: TechnicalUserReferenceListSerializersTechnicalUserCatalogRecordPagination;
  };
export type TechnicalUserCatalogRecord = {};
export type TechnicalUserCatalogRecordRead = {
  id: number;
  username: string;
};
export type TechnicalUserReferenceListSerializersTechnicalUserCatalogRecordPaginatedResponse =
  {
    meta: TechnicalUserReferenceListSerializersTechnicalUserCatalogRecordPaginationMeta;
    data: TechnicalUserCatalogRecord[];
  };
export type TechnicalUserReferenceListSerializersTechnicalUserCatalogRecordPaginatedResponseRead =
  {
    meta: TechnicalUserReferenceListSerializersTechnicalUserCatalogRecordPaginationMeta;
    data: TechnicalUserCatalogRecordRead[];
  };
export type TechnicalUserReferenceCreateSerializersTechnicalUserCatalogRecordDetailResponse =
  {
    data: TechnicalUserCatalogRecord;
  };
export type TechnicalUserReferenceCreateSerializersTechnicalUserCatalogRecordDetailResponseRead =
  {
    data: TechnicalUserCatalogRecordRead;
  };
export type TechnicalUserCatalogCreate = {
  username: string;
};
export type TechnicalUserReferenceDetailSerializersTechnicalUserCatalogRecordDetailResponse =
  {
    data: TechnicalUserCatalogRecord;
  };
export type TechnicalUserReferenceDetailSerializersTechnicalUserCatalogRecordDetailResponseRead =
  {
    data: TechnicalUserCatalogRecordRead;
  };
export type EquipmentTypeReferenceListSerializersEquipmentTypeCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type EquipmentTypeReferenceListSerializersEquipmentTypeCatalogRecordPaginationMeta =
  {
    pagination: EquipmentTypeReferenceListSerializersEquipmentTypeCatalogRecordPagination;
  };
export type EquipmentTypeCatalogRecord = {};
export type EquipmentTypeCatalogRecordRead = {
  id: number;
  name: string;
  kind_id: number;
  is_active: boolean;
};
export type EquipmentTypeReferenceListSerializersEquipmentTypeCatalogRecordPaginatedResponse =
  {
    meta: EquipmentTypeReferenceListSerializersEquipmentTypeCatalogRecordPaginationMeta;
    data: EquipmentTypeCatalogRecord[];
  };
export type EquipmentTypeReferenceListSerializersEquipmentTypeCatalogRecordPaginatedResponseRead =
  {
    meta: EquipmentTypeReferenceListSerializersEquipmentTypeCatalogRecordPaginationMeta;
    data: EquipmentTypeCatalogRecordRead[];
  };
export type EquipmentTypeReferenceCreateSerializersEquipmentTypeCatalogRecordDetailResponse =
  {
    data: EquipmentTypeCatalogRecord;
  };
export type EquipmentTypeReferenceCreateSerializersEquipmentTypeCatalogRecordDetailResponseRead =
  {
    data: EquipmentTypeCatalogRecordRead;
  };
export type EquipmentTypeCatalogCreate = {
  name: string;
  kind_id: number;
  is_active?: boolean;
};
export type EquipmentTypeReferenceDetailSerializersEquipmentTypeCatalogRecordDetailResponse =
  {
    data: EquipmentTypeCatalogRecord;
  };
export type EquipmentTypeReferenceDetailSerializersEquipmentTypeCatalogRecordDetailResponseRead =
  {
    data: EquipmentTypeCatalogRecordRead;
  };
export type EquipmentInventoryStatusSummary = {
  total_count: number;
  /** Resources without a recorded status or with an unrecognized status. */
  unknown_status_count: number;
  /** All code-defined states, including zero counts. Values are extensible. */
  statuses: SummaryStatusCount[];
};
export type EquipmentStatusSummaryDataSerializersEquipmentStatusSummaryDetailResponse =
  {
    data: EquipmentInventoryStatusSummary;
  };
export type ExpectedDeviceListConnectionsExpectedDevicePagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type ExpectedDeviceListConnectionsExpectedDevicePaginationMeta = {
  pagination: ExpectedDeviceListConnectionsExpectedDevicePagination;
};
export type ExpectedDevice = {
  id: number;
  computing: LabsUidNamedReference;
  equipment: LabsUidNamedReference;
  is_disconnect_alert_enabled: boolean;
};
export type ExpectedDeviceRead = {
  id: number;
  computing: LabsUidNamedReferenceRead;
  bench: LabsNamedReferenceRead | null;
  equipment: LabsUidNamedReferenceRead;
  presence: ChoiceRead;
  last_seen_at: string | null;
  is_disconnect_alert_enabled: boolean;
  created_at: string;
};
export type ExpectedDeviceListConnectionsExpectedDevicePaginatedResponse = {
  meta: ExpectedDeviceListConnectionsExpectedDevicePaginationMeta;
  data: ExpectedDevice[];
};
export type ExpectedDeviceListConnectionsExpectedDevicePaginatedResponseRead = {
  meta: ExpectedDeviceListConnectionsExpectedDevicePaginationMeta;
  data: ExpectedDeviceRead[];
};
export type ExpectedDeviceCreateConnectionsExpectedDeviceDetailResponse = {
  data: ExpectedDevice;
};
export type ExpectedDeviceCreateConnectionsExpectedDeviceDetailResponseRead = {
  data: ExpectedDeviceRead;
};
export type CreateExpectedDeviceRequest = {
  computing_id: number;
  equipment_id: number;
  is_disconnect_alert_enabled?: boolean;
};
export type ExpectedDeviceUpdateConnectionsExpectedDeviceDetailResponse = {
  data: ExpectedDevice;
};
export type ExpectedDeviceUpdateConnectionsExpectedDeviceDetailResponseRead = {
  data: ExpectedDeviceRead;
};
export type PatchedUpdateExpectedDeviceRequest = {
  is_disconnect_alert_enabled?: boolean;
};
export type ExpenseListSerializersExpensePagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type ExpenseListSerializersExpensePaginationMeta = {
  pagination: ExpenseListSerializersExpensePagination;
};
export type Expense = {};
export type Money = {
  /** Decimal string; never a float. */
  amount: string;
  /** ISO 4217 code, uppercase. */
  currency: string;
};
export type ExpenseRead = {
  id: number;
  resource_kind: ChoiceRead;
  resource: LabsNamedReferenceRead;
  room: LabsNamedReferenceRead | null;
  name: string;
  expense_type: ChoiceRead;
  supplier: string;
  reference: string;
  cost: Money;
  billing_period: ChoiceRead;
  start_date: string;
  end_date: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
};
export type ExpenseListSerializersExpensePaginatedResponse = {
  meta: ExpenseListSerializersExpensePaginationMeta;
  data: Expense[];
};
export type ExpenseListSerializersExpensePaginatedResponseRead = {
  meta: ExpenseListSerializersExpensePaginationMeta;
  data: ExpenseRead[];
};
export type ExpenseSerializersExpenseDetailResponse = {
  data: Expense;
};
export type ExpenseSerializersExpenseDetailResponseRead = {
  data: ExpenseRead;
};
export type ExpenseTypeEnum =
  | "rent"
  | "utilities"
  | "maintenance"
  | "calibration"
  | "repair"
  | "service_contract"
  | "license_fee"
  | "insurance"
  | "other";
export type BillingPeriodEnum = "one_time" | "monthly" | "quarterly" | "annual";
export type ExpenseCreate = {
  /** Target resource kind (room, station, bench, equipment, or license).
    
    * `room` - Room
    * `station` - Station
    * `bench` - Bench
    * `equipment` - Equipment
    * `license` - License */
  resource_kind: ResourceTypeEnum;
  /** Primary key of the target resource. */
  resource_id: number;
  name: string;
  expense_type: ExpenseTypeEnum;
  supplier?: string;
  reference?: string;
  /** What the expense costs (FMT-2, FMT-7). */
  cost: Money;
  billing_period?: BillingPeriodEnum;
  start_date: string;
  end_date?: string | null;
  notes?: string;
};
export type ExpensePaymentListSerializersExpensePaymentPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type ExpensePaymentListSerializersExpensePaymentPaginationMeta = {
  pagination: ExpensePaymentListSerializersExpensePaymentPagination;
};
export type ExpensePayment = {};
export type ExpensePaymentRead = {
  id: number;
  transaction_type: ChoiceRead;
  total: Money;
  paid_date: string;
  reference: string;
  notes: string;
  created_at: string;
  updated_at: string;
};
export type ExpensePaymentListSerializersExpensePaymentPaginatedResponse = {
  meta: ExpensePaymentListSerializersExpensePaymentPaginationMeta;
  data: ExpensePayment[];
};
export type ExpensePaymentListSerializersExpensePaymentPaginatedResponseRead = {
  meta: ExpensePaymentListSerializersExpensePaymentPaginationMeta;
  data: ExpensePaymentRead[];
};
export type ExpensePaymentSerializersExpensePaymentDetailResponse = {
  data: ExpensePayment;
};
export type ExpensePaymentSerializersExpensePaymentDetailResponseRead = {
  data: ExpensePaymentRead;
};
export type TransactionTypeEnum = "payment" | "refund";
export type ExpensePaymentWrite = {
  transaction_type?: TransactionTypeEnum;
  /** In the expense's currency. */
  total: Money;
  paid_date: string;
  reference?: string;
  notes?: string;
};
export type FinancialReportSummary = {
  expense_count: number;
  payment_count: number;
};
export type FinancialReportSummaryRead = {
  budgeted: Money;
  paid: Money;
  pending: Money;
  refunded: Money;
  expense_count: number;
  payment_count: number;
};
export type FinancialReportTypeBreakdown = {
  count: number;
};
export type FinancialReportTypeBreakdownRead = {
  expense_type: ChoiceRead;
  count: number;
  cost: Money;
  paid: Money;
  pending: Money;
};
export type FinancialReportRoomBreakdown = {
  count: number;
};
export type FinancialReportRoomBreakdownRead = {
  room: LabsNamedReferenceRead;
  count: number;
  cost: Money;
  paid: Money;
  pending: Money;
};
export type FinancialReportStatusBreakdown = {
  count: number;
};
export type FinancialReportStatusBreakdownRead = {
  status: ChoiceRead;
  count: number;
  cost: Money;
};
export type FinancialReportPeriodBreakdown = {
  count: number;
};
export type FinancialReportPeriodBreakdownRead = {
  billing_period: ChoiceRead;
  count: number;
  cost: Money;
  paid: Money;
};
export type FinancialReportItem = {
  id: number;
  name: string;
  supplier: string;
  reference: string;
  start_date: string;
  end_date: string | null;
};
export type FinancialReportItemRead = {
  id: number;
  name: string;
  expense_type: ChoiceRead;
  cost: Money;
  paid: Money;
  pending: Money;
  payment_status: ChoiceRead;
  billing_period: ChoiceRead;
  supplier: string;
  reference: string;
  start_date: string;
  end_date: string | null;
  resource_kind: ChoiceRead;
  resource: LabsNamedReferenceRead;
  room: LabsNamedReferenceRead | null;
};
export type FinancialReportResponse = {
  currency: string;
  summary: FinancialReportSummary;
  by_expense_type: FinancialReportTypeBreakdown[];
  by_room: FinancialReportRoomBreakdown[];
  by_status: FinancialReportStatusBreakdown[];
  by_billing_period: FinancialReportPeriodBreakdown[];
  items: FinancialReportItem[];
};
export type FinancialReportResponseRead = {
  currency: string;
  summary: FinancialReportSummaryRead;
  by_expense_type: FinancialReportTypeBreakdownRead[];
  by_room: FinancialReportRoomBreakdownRead[];
  by_status: FinancialReportStatusBreakdownRead[];
  by_billing_period: FinancialReportPeriodBreakdownRead[];
  items: FinancialReportItemRead[];
};
export type FinancialReportSerializersFinancialReportResponseDetailResponse = {
  data: FinancialReportResponse;
};
export type FinancialReportSerializersFinancialReportResponseDetailResponseRead =
  {
    data: FinancialReportResponseRead;
  };
export type GoodsReceiptRegisterSerializersGoodsReceiptRegisterPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type GoodsReceiptRegisterSerializersGoodsReceiptRegisterPaginationMeta =
  {
    pagination: GoodsReceiptRegisterSerializersGoodsReceiptRegisterPagination;
  };
export type GoodsReceiptRegister = {};
export type GoodsReceiptLine = {};
export type GoodsReceiptLineRead = {
  id: number;
  item: {
    id: number;
    name: string;
  } | null;
  quantity_accepted: number;
  quantity_rejected: number;
  serial_numbers: any;
  condition_notes: string;
  discrepancy: ChoiceRead;
  /** What actually arrived (brand, model, specification) when it differs from the ordered line. */
  received_description: string;
};
export type RequisitionRelation = {};
export type RequisitionRelationRead = {
  id: number;
  name: string;
};
export type GoodsReceiptRegisterRead = {
  id: number;
  receipt_number: string;
  /** Receipt number within the requisition (1, 2, ...). */
  sequence: number;
  /** When the goods physically arrived. */
  received_at: string;
  /** Person who physically took delivery, if not the recording user. */
  received_by_name: string;
  carrier: string;
  delivery_note_number: string;
  notes: string;
  recorded_by: UserReferenceRead | null;
  recorded_at: string;
  is_voided: boolean;
  voided_at: string | null;
  voided_by: UserReferenceRead | null;
  void_reason: string;
  lines: GoodsReceiptLineRead[];
  document_ids: number[];
  /** SHA-256 of the printed receipt record; printed on every page of the PDF. */
  record_fingerprint: string;
  signed_record_count: number;
  record_url: string;
  requisition: RequisitionRelationRead;
  /** Whether the caller may receive on this requisition (upload the signed record, void the receipt). */
  can_receive: boolean;
};
export type GoodsReceiptRegisterSerializersGoodsReceiptRegisterPaginatedResponse =
  {
    meta: GoodsReceiptRegisterSerializersGoodsReceiptRegisterPaginationMeta;
    data: GoodsReceiptRegister[];
  };
export type GoodsReceiptRegisterSerializersGoodsReceiptRegisterPaginatedResponseRead =
  {
    meta: GoodsReceiptRegisterSerializersGoodsReceiptRegisterPaginationMeta;
    data: GoodsReceiptRegisterRead[];
  };
export type GoodsDeliveryReceiptsSerializersGoodsReceiptRegisterListResponse = {
  data: GoodsReceiptRegister[];
};
export type GoodsDeliveryReceiptsSerializersGoodsReceiptRegisterListResponseRead =
  {
    data: GoodsReceiptRegisterRead[];
  };
export type DeliveryUploadDocumentTypeEnum =
  | "delivery_note"
  | "goods_receipt"
  | "handover_record"
  | "inspection_report"
  | "photo";
export type DeliveryUpload = {
  /** The delivery as JSON text: `received_at`, `parts` (`requisition_id`, `if_match`, `lines`, optional `document_ids`) and optional `received_by_name`, `carrier`, `delivery_note_number`, `notes`; the fields of `DeliveryInput`. */
  delivery: string;
  /** Proof of delivery (PDF, image, Office or text document; at most 25 MB). */
  file: Blob;
  document_type?: DeliveryUploadDocumentTypeEnum;
};
export type GroupCatalogListSerializersGroupCatalogPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type GroupCatalogListSerializersGroupCatalogPaginationMeta = {
  pagination: GroupCatalogListSerializersGroupCatalogPagination;
};
export type GroupCatalogItem = {
  name: string;
  is_active?: boolean;
};
export type GroupCatalogItemRead = {
  id: number;
  name: string;
  department: LabsNamedReferenceRead | null;
  is_active?: boolean;
  created_at: string;
  updated_at: string;
};
export type GroupCatalogItemWrite = {
  name: string;
  department_id?: number;
  is_active?: boolean;
};
export type GroupCatalogListSerializersGroupCatalogPaginatedResponse = {
  meta: GroupCatalogListSerializersGroupCatalogPaginationMeta;
  data: GroupCatalogItem[];
};
export type GroupCatalogListSerializersGroupCatalogPaginatedResponseRead = {
  meta: GroupCatalogListSerializersGroupCatalogPaginationMeta;
  data: GroupCatalogItemRead[];
};
export type GroupCatalogListSerializersGroupCatalogPaginatedResponseWrite = {
  meta: GroupCatalogListSerializersGroupCatalogPaginationMeta;
  data: GroupCatalogItemWrite[];
};
export type GroupCatalogDetailSerializersGroupCatalogDetailResponse = {
  data: GroupCatalogItem;
};
export type GroupCatalogDetailSerializersGroupCatalogDetailResponseRead = {
  data: GroupCatalogItemRead;
};
export type GroupCatalogDetailSerializersGroupCatalogDetailResponseWrite = {
  data: GroupCatalogItemWrite;
};
export type KeyBookingListSerializersKeyBookingPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type KeyBookingListSerializersKeyBookingPaginationMeta = {
  pagination: KeyBookingListSerializersKeyBookingPagination;
};
export type KeyBooking = {
  id: number;
  key_code: string;
  slot_number: number;
  starts_at: string;
  ends_at: string;
  cancelled_at: string | null;
  created_at: string;
};
export type KeyRelation = {
  id: number;
  name: string;
};
export type KeyBookingRead = {
  id: number;
  key: KeyRelation;
  key_code: string;
  locker: KeyRelation;
  slot_number: number;
  starts_at: string;
  ends_at: string;
  cancelled_at: string | null;
  is_mine: boolean;
  /** Empty unless the viewer owns it or operates the lab. */
  owner_name: string;
  is_collected: boolean;
  created_at: string;
};
export type KeyBookingListSerializersKeyBookingPaginatedResponse = {
  meta: KeyBookingListSerializersKeyBookingPaginationMeta;
  data: KeyBooking[];
};
export type KeyBookingListSerializersKeyBookingPaginatedResponseRead = {
  meta: KeyBookingListSerializersKeyBookingPaginationMeta;
  data: KeyBookingRead[];
};
export type KeyBookingCreateSerializersKeyBookingDetailResponse = {
  data: KeyBooking;
};
export type KeyBookingCreateSerializersKeyBookingDetailResponseRead = {
  data: KeyBookingRead;
};
export type KeyBookingCreate = {
  key_id: number;
  starts_at: string;
  ends_at: string;
};
export type KeyBookingDetailSerializersKeyBookingDetailResponse = {
  data: KeyBooking;
};
export type KeyBookingDetailSerializersKeyBookingDetailResponseRead = {
  data: KeyBookingRead;
};
export type KeyBookingCancelActionSerializersKeyBookingDetailResponse = {
  data: KeyBooking;
};
export type KeyBookingCancelActionSerializersKeyBookingDetailResponseRead = {
  data: KeyBookingRead;
};
export type KeyBookingPolicy = {
  min_duration_minutes: number;
  max_duration_minutes: number;
  max_horizon_days: number;
  max_active_bookings: number;
  max_walk_in_minutes: number;
  early_pickup_minutes: number;
  overdue_hold_minutes: number;
  can_manage: boolean;
};
export type KeyBookingPolicySerializersKeyBookingPolicyDetailResponse = {
  data: KeyBookingPolicy;
};
export type KeyDeviceObservationListSerializersKeyDeviceObservationPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type KeyDeviceObservationListSerializersKeyDeviceObservationPaginationMeta =
  {
    pagination: KeyDeviceObservationListSerializersKeyDeviceObservationPagination;
  };
export type KeyDeviceObservation = {
  id: number;
  device_id: number;
  locker_name: string;
  external_event_id: string;
  sequence: number | null;
  external_slot: string;
  tag: string;
  external_person: string;
  occurred_at: string;
  received_at: string;
  outcome: string;
  loan_id: number | null;
  processed_at: string | null;
  resolution_note: string;
};
export type KeyDeviceObservationRead = {
  id: number;
  device_id: number;
  locker_name: string;
  external_event_id: string;
  sequence: number | null;
  kind: ChoiceRead;
  external_slot: string;
  tag: string;
  external_person: string;
  occurred_at: string;
  received_at: string;
  status: ChoiceRead;
  outcome: string;
  loan_id: number | null;
  processed_at: string | null;
  resolution_note: string;
};
export type KeyDeviceObservationListSerializersKeyDeviceObservationPaginatedResponse =
  {
    meta: KeyDeviceObservationListSerializersKeyDeviceObservationPaginationMeta;
    data: KeyDeviceObservation[];
  };
export type KeyDeviceObservationListSerializersKeyDeviceObservationPaginatedResponseRead =
  {
    meta: KeyDeviceObservationListSerializersKeyDeviceObservationPaginationMeta;
    data: KeyDeviceObservationRead[];
  };
export type KeyDeviceObservationResolveActionSerializersKeyDeviceObservationDetailResponse =
  {
    data: KeyDeviceObservation;
  };
export type KeyDeviceObservationResolveActionSerializersKeyDeviceObservationDetailResponseRead =
  {
    data: KeyDeviceObservationRead;
  };
export type KeyDeviceObservationResolve = {
  note: string;
};
export type KeyDeviceListSerializersKeyDevicePagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type KeyDeviceListSerializersKeyDevicePaginationMeta = {
  pagination: KeyDeviceListSerializersKeyDevicePagination;
};
export type KeyDevice = {
  id: number;
  external_id: string;
  last_event_at: string | null;
  last_received_at: string | null;
  last_sequence: number | null;
  pending_count: number;
  review_count: number;
  slot_binding_count: number;
};
export type KeyDeviceLocker = {
  id: number;
  name: string;
};
export type KeyDeviceRead = {
  id: number;
  locker: KeyDeviceLocker;
  vendor: ChoiceRead;
  external_id: string;
  mode: ChoiceRead;
  last_event_at: string | null;
  last_received_at: string | null;
  last_sequence: number | null;
  pending_count: number;
  review_count: number;
  slot_binding_count: number;
};
export type KeyDeviceListSerializersKeyDevicePaginatedResponse = {
  meta: KeyDeviceListSerializersKeyDevicePaginationMeta;
  data: KeyDevice[];
};
export type KeyDeviceListSerializersKeyDevicePaginatedResponseRead = {
  meta: KeyDeviceListSerializersKeyDevicePaginationMeta;
  data: KeyDeviceRead[];
};
export type KeyDeviceReceipt = {
  stored: number;
  duplicates: number;
  conflicts: string[];
};
export type KeyDeviceReportActionSerializersKeyDeviceReceiptDetailResponse = {
  data: KeyDeviceReceipt;
};
export type KeyDeviceEventTypeEnum =
  | "key_removed"
  | "key_returned"
  | "door_opened"
  | "door_closed"
  | "access_denied"
  | "online"
  | "offline"
  | "other";
export type KeyDeviceEvent = {
  event_id: string;
  sequence?: number | null;
  type: KeyDeviceEventTypeEnum;
  slot?: string;
  tag?: string;
  person?: string;
  occurred_at: string;
};
export type KeyDeviceEventBatch = {
  events: KeyDeviceEvent[];
};
export type KeyEventListSerializersKeyEventPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type KeyEventListSerializersKeyEventPaginationMeta = {
  pagination: KeyEventListSerializersKeyEventPagination;
};
export type KeyEvent = {
  id: number;
  created_at: string;
  actor_name: string;
  locker_id: number;
  locker_name: string;
  slot_number?: number | null;
  holder_name: string;
  details: {
    [key: string]: any;
  };
};
export type KeyEventRead = {
  id: number;
  created_at: string;
  actor_name: string;
  action: ChoiceRead;
  locker_id: number;
  locker_name: string;
  slot_number?: number | null;
  holder_name: string;
  details: {
    [key: string]: any;
  };
};
export type KeyEventListSerializersKeyEventPaginatedResponse = {
  meta: KeyEventListSerializersKeyEventPaginationMeta;
  data: KeyEvent[];
};
export type KeyEventListSerializersKeyEventPaginatedResponseRead = {
  meta: KeyEventListSerializersKeyEventPaginationMeta;
  data: KeyEventRead[];
};
export type KeyLoanListSerializersKeyLoanPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type KeyLoanListSerializersKeyLoanPaginationMeta = {
  pagination: KeyLoanListSerializersKeyLoanPagination;
};
export type KeyLoan = {
  id: number;
  key_code: string;
  slot_number: number;
  booking_id: number | null;
  holder_id: number | null;
  holder_name: string;
  checked_out_at: string;
  due_at: string;
  closed_at: string | null;
};
export type KeyLoanRead = {
  id: number;
  key: KeyRelation;
  key_code: string;
  locker: KeyRelation;
  slot_number: number;
  booking_id: number | null;
  holder_id: number | null;
  holder_name: string;
  checked_out_at: string;
  due_at: string;
  closed_at: string | null;
  close_reason: ChoiceRead | null;
  is_overdue: boolean;
};
export type KeyLoanListSerializersKeyLoanPaginatedResponse = {
  meta: KeyLoanListSerializersKeyLoanPaginationMeta;
  data: KeyLoan[];
};
export type KeyLoanListSerializersKeyLoanPaginatedResponseRead = {
  meta: KeyLoanListSerializersKeyLoanPaginationMeta;
  data: KeyLoanRead[];
};
export type KeyLoanCreateSerializersKeyLoanDetailResponse = {
  data: KeyLoan;
};
export type KeyLoanCreateSerializersKeyLoanDetailResponseRead = {
  data: KeyLoanRead;
};
export type KeyLoanCreate = {
  key_id: number;
  booking_id?: number;
  due_at?: string;
  holder_id?: number;
  holder_name?: string;
};
export type KeyLoanMarkLostActionSerializersKeyLoanDetailResponse = {
  data: KeyLoan;
};
export type KeyLoanMarkLostActionSerializersKeyLoanDetailResponseRead = {
  data: KeyLoanRead;
};
export type KeyLoanReturnActionSerializersKeyLoanDetailResponse = {
  data: KeyLoan;
};
export type KeyLoanReturnActionSerializersKeyLoanDetailResponseRead = {
  data: KeyLoanRead;
};
export type KeyLockerListSerializersKeyLockerPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type KeyLockerListSerializersKeyLockerPaginationMeta = {
  pagination: KeyLockerListSerializersKeyLockerPagination;
};
export type KeyLocker = {
  id: number;
  name: string;
  location: string;
  slot_count: number;
  key_count: number;
};
export type KeyLockerRoom = {
  id: number;
  name: string;
};
export type KeyLockerRead = {
  id: number;
  name: string;
  location: string;
  room: KeyLockerRoom | null;
  slot_count: number;
  key_count: number;
};
export type KeyLockerListSerializersKeyLockerPaginatedResponse = {
  meta: KeyLockerListSerializersKeyLockerPaginationMeta;
  data: KeyLocker[];
};
export type KeyLockerListSerializersKeyLockerPaginatedResponseRead = {
  meta: KeyLockerListSerializersKeyLockerPaginationMeta;
  data: KeyLockerRead[];
};
export type KeyLockerCreateSerializersKeyLockerDetailResponse = {
  data: KeyLocker;
};
export type KeyLockerCreateSerializersKeyLockerDetailResponseRead = {
  data: KeyLockerRead;
};
export type KeyLockerCreate = {
  name: string;
  location?: string;
  room_id?: number | null;
  slot_count?: number;
};
export type KeyBoardLoan = {
  id: number;
  checked_out_at: string;
  due_at: string;
  is_overdue: boolean;
  is_mine: boolean;
  /** Empty unless the viewer holds it or operates the lab. */
  holder_name: string;
  booking_id: number | null;
};
export type KeyBoardBooking = {
  id: number;
  starts_at: string;
  ends_at: string;
  is_mine: boolean;
  /** Empty unless the viewer owns it or operates the lab. */
  owner_name: string;
  is_collected: boolean;
};
export type KeyBoardKey = {
  id: number;
  code: string;
  name: string;
  category: string;
  is_enabled: boolean;
  loan: KeyBoardLoan | null;
  bookings: KeyBoardBooking[];
};
export type KeyBoardSlot = {
  id: number;
  number: number;
  key: KeyBoardKey | null;
};
export type KeyLockerBoard = {
  id: number;
  name: string;
  location: string;
  room: KeyLockerRoom | null;
  generated_at: string;
  window_ends_at: string;
  slots: KeyBoardSlot[];
};
export type KeyLockerBoardSerializersKeyLockerBoardDetailResponse = {
  data: KeyLockerBoard;
};
export type DashboardLabItem = {
  id: number;
  name: string;
  sku?: string;
  status?: string;
};
export type DashboardUnpaginatedResponse = {
  data: DashboardLabItem[];
};
export type DashboardPaginatedResponse = {
  meta: {
    [key: string]: any;
  };
  data: DashboardLabItem[];
};
export type LabDashboardResponse =
  DashboardUnpaginatedResponse | DashboardPaginatedResponse;
export type LabKey = {
  id: number;
  slot_id: number;
  code: string;
  name: string;
  category: string;
  is_enabled: boolean;
};
export type LabKeyCreateSerializersLabKeyDetailResponse = {
  data: LabKey;
};
export type LabKeyCreate = {
  slot_id: number;
  code: string;
  name: string;
  category?: string;
};
export type LabKeyDetailSerializersLabKeyDetailResponse = {
  data: LabKey;
};
export type LabKeyUpdateSerializersLabKeyDetailResponse = {
  data: LabKey;
};
export type PatchedLabKeyUpdate = {
  name?: string;
  category?: string;
  is_enabled?: boolean;
  /** When disabling, also cancel the key's upcoming reservations. Without it they block disabling. */
  cancel_bookings?: boolean;
};
export type LabProjectListSerializersLabProjectPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type LabProjectListSerializersLabProjectPaginationMeta = {
  pagination: LabProjectListSerializersLabProjectPagination;
};
export type LabProject = {};
export type LabProjectRead = {
  id: number;
  name: string;
  /** Short unique project code, e.g. a cost-center number. */
  code: string | null;
  is_active: boolean;
  start_date: string | null;
  end_date: string | null;
};
export type LabProjectListSerializersLabProjectPaginatedResponse = {
  meta: LabProjectListSerializersLabProjectPaginationMeta;
  data: LabProject[];
};
export type LabProjectListSerializersLabProjectPaginatedResponseRead = {
  meta: LabProjectListSerializersLabProjectPaginationMeta;
  data: LabProjectRead[];
};
export type LabProjectDetailSerializersLabProjectDetailResponse = {
  data: LabProject;
};
export type LabProjectDetailSerializersLabProjectDetailResponseRead = {
  data: LabProjectRead;
};
export type SessionLogListSerializersSessionLogItemPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type SessionLogListSerializersSessionLogItemPaginationMeta = {
  pagination: SessionLogListSerializersSessionLogItemPagination;
};
export type SessionLogItem = {};
export type SessionLogBooking = {};
export type SessionLogBookingRead = {
  id: number;
  booking_code: string;
  starts_at: string;
  ends_at: string;
  status: ChoiceRead;
  project: LabsNamedReferenceRead | null;
};
export type SessionLogItemRead = {
  id: number;
  login_at: string;
  logout_at: string;
  /** Logout minus login, in minutes. */
  duration_minutes: number | null;
  /** Time the user was active, in minutes. */
  active_minutes: number | null;
  computer: LabsUidNamedReferenceRead | null;
  host_name: string | null;
  bench: LabsUidNamedReferenceRead | null;
  remote_user: string | null;
  remote_user_display_name: string | null;
  user: UserReferenceRead | null;
  access_type: ChoiceRead | null;
  booking_code: string | null;
  /** The verified booking (access type booked); null otherwise. */
  booking: SessionLogBookingRead | null;
};
export type SessionLogListSerializersSessionLogItemPaginatedResponse = {
  meta: SessionLogListSerializersSessionLogItemPaginationMeta;
  data: SessionLogItem[];
};
export type SessionLogListSerializersSessionLogItemPaginatedResponseRead = {
  meta: SessionLogListSerializersSessionLogItemPaginationMeta;
  data: SessionLogItemRead[];
};
export type LeaderboardPersona = {
  id: number;
  username: string;
  display_name?: string;
  avatar?: string | null;
  points: number;
  wfo_rate?: number;
  wfh_rate?: number;
  extended_hours_rate?: number;
  /** Active lab time against 8 hours per weekday, 0-1. */
  usage_efficiency?: number;
  /** Active time against total session time, 0-1; null without sessions. */
  active_rate?: number | null;
  /** Sessions without a verified booking against all sessions, 0-1; null without sessions. */
  ad_hoc_rate?: number | null;
  /** Attended bookings (at least one session) against approved bookings that have started, 0-1; null without bookings. */
  booking_compliance?: number | null;
  /** Booked time actually used against booked time, 0-1; null without bookings. */
  booking_utilization?: number | null;
  /** Session time inside the booked slot against all time of booked sessions, 0-1; null when no booking was attended. */
  slot_adherence?: number | null;
  /** Bookings with no session. */
  no_show_bookings?: number;
  /** Unused booked time after the last session that was released by completing the booking early, against all such unused time, 0-1; null when no booking had unused time left. */
  early_release_rate?: number | null;
  /** Booked minutes left after the last session that stayed reserved (not released). */
  idle_reserved_minutes?: number;
  last_remote_at?: string | null;
  labs_accessed?: number;
  total_bookings?: number;
  total_sessions: number;
  total_usage_minutes?: number;
  /** Active minutes in sessions. */
  active_usage_minutes?: number;
  avg_session_minutes?: number;
  longest_session_minutes?: number;
  top_projects?: string[];
};
export type LeaderboardExportSerializersLeaderboardPersonaListResponse = {
  data: LeaderboardPersona[];
};
export type LeaderboardLab = {
  id: number;
  name: string;
  points: number;
  total_sessions: number;
  active_users?: number;
  last_remote_at?: string | null;
  /** Active minutes on the bench. */
  total_usage_minutes?: number;
  /** Active time against 8 hours per weekday, 0-1. */
  utilization_rate?: number;
  /** Booked time against 8 hours per weekday, 0-1. */
  booking_fill?: number;
  total_bookings?: number;
  /** Bookings with no session. */
  no_show_bookings?: number;
  /** Unused booked time after the last session that was released by completing the booking early, against all such unused time, 0-1; null when no booking had unused time left. */
  early_release_rate?: number | null;
  /** Booked minutes left after the last session that stayed reserved (not released). */
  idle_reserved_minutes?: number;
  /** Attended bookings against approved bookings that have started, 0-1; null without bookings. */
  booking_compliance?: number | null;
  /** Booked time actually used against booked time, 0-1; null without bookings. */
  booking_utilization?: number | null;
  downtime_minutes?: number;
  top_projects?: string[];
};
export type LeaderboardLabSerializersLeaderboardLabListResponse = {
  data: LeaderboardLab[];
};
export type LeaderboardPersonaSerializersLeaderboardPersonaListResponse = {
  data: LeaderboardPersona[];
};
export type UserAssessmentSerializersAssessmentDetailResponse = {
  data: LeaderboardAssessment;
};
export type UserAssessmentSerializersAssessmentDetailResponseRead = {
  data: LeaderboardAssessmentRead;
};
export type UserProfile = {
  id: number;
  username: string;
  display_name?: string;
  total_sessions: number;
  points: number;
  top_projects?: string[];
};
export type UserProfileSerializersUserProfileDetailResponse = {
  data: UserProfile;
};
export type UserWeeklyUsageSerializersWeeklyUsageSlotListResponse = {
  data: WeeklyUsageSlot[];
};
export type LicenseCategoryCatalogListSerializersLicenseCategoryPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type LicenseCategoryCatalogListSerializersLicenseCategoryPaginationMeta =
  {
    pagination: LicenseCategoryCatalogListSerializersLicenseCategoryPagination;
  };
export type LicenseCategoryCatalogItem = {
  name: string;
};
export type LicenseCategoryCatalogItemRead = {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
};
export type LicenseCategoryCatalogListSerializersLicenseCategoryPaginatedResponse =
  {
    meta: LicenseCategoryCatalogListSerializersLicenseCategoryPaginationMeta;
    data: LicenseCategoryCatalogItem[];
  };
export type LicenseCategoryCatalogListSerializersLicenseCategoryPaginatedResponseRead =
  {
    meta: LicenseCategoryCatalogListSerializersLicenseCategoryPaginationMeta;
    data: LicenseCategoryCatalogItemRead[];
  };
export type LicenseCategoryCatalogDetailSerializersLicenseCategoryDetailResponse =
  {
    data: LicenseCategoryCatalogItem;
  };
export type LicenseCategoryCatalogDetailSerializersLicenseCategoryDetailResponseRead =
  {
    data: LicenseCategoryCatalogItemRead;
  };
export type LicenseCheckListSerializersLicenseCheckPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type LicenseCheckListSerializersLicenseCheckPaginationMeta = {
  pagination: LicenseCheckListSerializersLicenseCheckPagination;
};
export type LicenseCheck = {
  id: number;
  key: string;
  name: string;
  vendor: string;
  /** Closed catalog: {type: command, executable, args, timeout_s, encoding} | {type: file, path} | {type: registry, hive: HKLM, key, values}. */
  probe: any;
  /** {format: xml|json|text|values, records, fields: {product_name, product_code, max_version, expires_at, final_expires_at, carrier_id, license_serial, is_reactivatable, carrier_type}, date_formats, never_values}. */
  extract: any;
  /** {type: computer|device|dongle|server|equipment|mapped, hardware_id_kind, equipment_uid, type_map, default_type}. */
  carrier: any;
  interval_minutes: number;
  is_enabled: boolean;
  /** Runs on every computer with an agent. */
  is_lab_wide: boolean;
  /** Increases on every change agents pick up. */
  revision: number;
  preset_key: string;
  /** Licenses currently found by this check. */
  license_count: number;
  /** Found licenses that are not matched. */
  attention_count: number;
  created_at: string;
  updated_at: string;
};
export type LicenseCheckTarget = {
  /** Id of the room, station, bench, category or computer. */
  id: number;
  name: string;
};
export type LicenseCheckTargetRead = {
  /** Id of the room, station, bench, category or computer. */
  id: number;
  kind: ChoiceRead;
  name: string;
};
export type ExpectedLicense = {
  id: number;
  uid: string;
  name: string;
  is_found: boolean;
};
export type LicenseCheckRead = {
  id: number;
  key: string;
  name: string;
  vendor: string;
  /** Closed catalog: {type: command, executable, args, timeout_s, encoding} | {type: file, path} | {type: registry, hive: HKLM, key, values}. */
  probe: any;
  /** {format: xml|json|text|values, records, fields: {product_name, product_code, max_version, expires_at, final_expires_at, carrier_id, license_serial, is_reactivatable, carrier_type}, date_formats, never_values}. */
  extract: any;
  /** {type: computer|device|dongle|server|equipment|mapped, hardware_id_kind, equipment_uid, type_map, default_type}. */
  carrier: any;
  interval_minutes: number;
  is_enabled: boolean;
  /** Runs on every computer with an agent. */
  is_lab_wide: boolean;
  /** Increases on every change agents pick up. */
  revision: number;
  preset_key: string;
  targets: LicenseCheckTargetRead[];
  /** Licenses currently found by this check. */
  license_count: number;
  /** Found licenses that are not matched. */
  attention_count: number;
  expected_licenses: ExpectedLicense[];
  created_at: string;
  updated_at: string;
};
export type LicenseCheckListSerializersLicenseCheckPaginatedResponse = {
  meta: LicenseCheckListSerializersLicenseCheckPaginationMeta;
  data: LicenseCheck[];
};
export type LicenseCheckListSerializersLicenseCheckPaginatedResponseRead = {
  meta: LicenseCheckListSerializersLicenseCheckPaginationMeta;
  data: LicenseCheckRead[];
};
export type LicenseCheckCreateSerializersLicenseCheckDetailResponse = {
  data: LicenseCheck;
};
export type LicenseCheckCreateSerializersLicenseCheckDetailResponseRead = {
  data: LicenseCheckRead;
};
export type LicenseCheckTargetRequestKindEnum =
  "room" | "station" | "bench" | "category" | "equipment";
export type LicenseCheckTargetRequest = {
  kind: LicenseCheckTargetRequestKindEnum;
  /** Id of the room, station, bench, category or computer. */
  target_id: number;
};
export type LicenseCheckWrite = {
  /** Create from this preset; probe, extract and carrier are copied. */
  preset_key?: string;
  key?: string;
  name?: string;
  vendor?: string;
  /** Closed catalog: {type: command, executable, args, timeout_s, encoding} | {type: file, path} | {type: registry, hive: HKLM, key, values}. */
  probe?: any;
  /** {format: xml|json|text|values, records, fields: {product_name, product_code, max_version, expires_at, final_expires_at, carrier_id, license_serial, is_reactivatable, carrier_type}, date_formats, never_values}. */
  extract?: any;
  /** {type: computer|device|dongle|server|equipment|mapped, hardware_id_kind, equipment_uid, type_map, default_type}. */
  carrier?: any;
  interval_minutes?: number;
  is_enabled?: boolean;
  is_lab_wide?: boolean;
  targets?: LicenseCheckTargetRequest[];
  /** Licenses this check should find; one no run reports is flagged missing. */
  expected_license_ids?: number[];
};
export type LicenseCheckDetailSerializersLicenseCheckDetailResponse = {
  data: LicenseCheck;
};
export type LicenseCheckDetailSerializersLicenseCheckDetailResponseRead = {
  data: LicenseCheckRead;
};
export type LicenseCheckUpdateSerializersLicenseCheckDetailResponse = {
  data: LicenseCheck;
};
export type LicenseCheckUpdateSerializersLicenseCheckDetailResponseRead = {
  data: LicenseCheckRead;
};
export type PatchedLicenseCheckWrite = {
  /** Create from this preset; probe, extract and carrier are copied. */
  preset_key?: string;
  key?: string;
  name?: string;
  vendor?: string;
  /** Closed catalog: {type: command, executable, args, timeout_s, encoding} | {type: file, path} | {type: registry, hive: HKLM, key, values}. */
  probe?: any;
  /** {format: xml|json|text|values, records, fields: {product_name, product_code, max_version, expires_at, final_expires_at, carrier_id, license_serial, is_reactivatable, carrier_type}, date_formats, never_values}. */
  extract?: any;
  /** {type: computer|device|dongle|server|equipment|mapped, hardware_id_kind, equipment_uid, type_map, default_type}. */
  carrier?: any;
  interval_minutes?: number;
  is_enabled?: boolean;
  is_lab_wide?: boolean;
  targets?: LicenseCheckTargetRequest[];
  /** Licenses this check should find; one no run reports is flagged missing. */
  expected_license_ids?: number[];
};
export type LicenseCheckRun = {
  id: number;
  computing: LabsUidNamedReference;
  revision: number;
  error_code: string;
  error_message: string;
  license_count: number;
  is_applied: boolean;
  started_at: string;
  duration_ms: number;
  received_at: string;
};
export type LicenseCheckRunRead = {
  id: number;
  computing: LabsUidNamedReferenceRead;
  revision: number;
  status: ChoiceRead;
  error_code: string;
  error_message: string;
  license_count: number;
  is_applied: boolean;
  started_at: string;
  duration_ms: number;
  received_at: string;
};
export type LicenseCheckRunList = {
  items: LicenseCheckRun[];
};
export type LicenseCheckRunListRead = {
  items: LicenseCheckRunRead[];
};
export type LicenseCheckRunListSerializersLicenseCheckRunListDetailResponse = {
  data: LicenseCheckRunList;
};
export type LicenseCheckRunListSerializersLicenseCheckRunListDetailResponseRead =
  {
    data: LicenseCheckRunListRead;
  };
export type LicenseCheckPreset = {
  key: string;
  name: string;
  vendor: string;
  description: string;
  interval_minutes: number;
  probe: any;
  extract: any;
  carrier: any;
};
export type LicenseCheckPresetList = {
  items: LicenseCheckPreset[];
};
export type LicenseCheckPresetListSerializersLicenseCheckPresetListDetailResponse =
  {
    data: LicenseCheckPresetList;
  };
export type LicenseObservationListSerializersLicenseObservationPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type LicenseObservationListSerializersLicenseObservationPaginationMeta =
  {
    pagination: LicenseObservationListSerializersLicenseObservationPagination;
  };
export type InventoryValues = {
  serial_number: string;
  expires_at: string | null;
  max_version: string;
};
export type LicenseObservation = {
  id: number;
  check: LabsNamedReference;
  computing: LabsUidNamedReference;
  observation_key: string;
  vendor: string;
  product_code: string;
  product_name: string;
  license_serial: string;
  carrier_type: string;
  carrier_hardware_kind: string;
  carrier_hardware_value: string;
  carrier_equipment: LabsUidNamedReference | null;
  license: LabsUidNamedReference | null;
  inventory: InventoryValues | null;
  expires_at: string | null;
  /** Null: perpetual. */
  final_expires_at: string | null;
  max_version: string;
  is_reactivatable: boolean;
  first_seen_at: string;
  last_seen_at: string;
  removed_at: string | null;
};
export type LicenseObservationRead = {
  id: number;
  check: LabsNamedReferenceRead;
  computing: LabsUidNamedReferenceRead;
  observation_key: string;
  vendor: string;
  product_code: string;
  product_name: string;
  license_serial: string;
  carrier_type: string;
  carrier_hardware_kind: string;
  carrier_hardware_value: string;
  carrier_equipment: LabsUidNamedReferenceRead | null;
  license: LabsUidNamedReferenceRead | null;
  inventory: InventoryValues | null;
  status: ChoiceRead;
  expires_at: string | null;
  /** Null: perpetual. */
  final_expires_at: string | null;
  max_version: string;
  is_reactivatable: boolean;
  first_seen_at: string;
  last_seen_at: string;
  removed_at: string | null;
};
export type LicenseObservationListSerializersLicenseObservationPaginatedResponse =
  {
    meta: LicenseObservationListSerializersLicenseObservationPaginationMeta;
    data: LicenseObservation[];
  };
export type LicenseObservationListSerializersLicenseObservationPaginatedResponseRead =
  {
    meta: LicenseObservationListSerializersLicenseObservationPaginationMeta;
    data: LicenseObservationRead[];
  };
export type LicenseProductCatalogListSerializersLicenseProductPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type LicenseProductCatalogListSerializersLicenseProductPaginationMeta = {
  pagination: LicenseProductCatalogListSerializersLicenseProductPagination;
};
export type LicenseProductCatalogItem = {
  name: string;
};
export type LicenseProductCatalogItemRead = {
  id: number;
  name: string;
  vendor: LabsNamedReferenceRead | null;
  created_at: string;
  updated_at: string;
};
export type LicenseProductCatalogItemWrite = {
  name: string;
  vendor_id?: number;
};
export type LicenseProductCatalogListSerializersLicenseProductPaginatedResponse =
  {
    meta: LicenseProductCatalogListSerializersLicenseProductPaginationMeta;
    data: LicenseProductCatalogItem[];
  };
export type LicenseProductCatalogListSerializersLicenseProductPaginatedResponseRead =
  {
    meta: LicenseProductCatalogListSerializersLicenseProductPaginationMeta;
    data: LicenseProductCatalogItemRead[];
  };
export type LicenseProductCatalogListSerializersLicenseProductPaginatedResponseWrite =
  {
    meta: LicenseProductCatalogListSerializersLicenseProductPaginationMeta;
    data: LicenseProductCatalogItemWrite[];
  };
export type LicenseProductCatalogDetailSerializersLicenseProductDetailResponse =
  {
    data: LicenseProductCatalogItem;
  };
export type LicenseProductCatalogDetailSerializersLicenseProductDetailResponseRead =
  {
    data: LicenseProductCatalogItemRead;
  };
export type LicenseProductCatalogDetailSerializersLicenseProductDetailResponseWrite =
  {
    data: LicenseProductCatalogItemWrite;
  };
export type LicenseRestrictionCatalogListSerializersLicenseRestrictionPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type LicenseRestrictionCatalogListSerializersLicenseRestrictionPaginationMeta =
  {
    pagination: LicenseRestrictionCatalogListSerializersLicenseRestrictionPagination;
  };
export type LicenseRestrictionCatalogItem = {
  name: string;
};
export type LicenseRestrictionCatalogItemRead = {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
};
export type LicenseRestrictionCatalogListSerializersLicenseRestrictionPaginatedResponse =
  {
    meta: LicenseRestrictionCatalogListSerializersLicenseRestrictionPaginationMeta;
    data: LicenseRestrictionCatalogItem[];
  };
export type LicenseRestrictionCatalogListSerializersLicenseRestrictionPaginatedResponseRead =
  {
    meta: LicenseRestrictionCatalogListSerializersLicenseRestrictionPaginationMeta;
    data: LicenseRestrictionCatalogItemRead[];
  };
export type LicenseRestrictionCatalogDetailSerializersLicenseRestrictionDetailResponse =
  {
    data: LicenseRestrictionCatalogItem;
  };
export type LicenseRestrictionCatalogDetailSerializersLicenseRestrictionDetailResponseRead =
  {
    data: LicenseRestrictionCatalogItemRead;
  };
export type LicenseTypeCatalogListSerializersLicenseTypePagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type LicenseTypeCatalogListSerializersLicenseTypePaginationMeta = {
  pagination: LicenseTypeCatalogListSerializersLicenseTypePagination;
};
export type LicenseTypeCatalogItem = {
  name: string;
};
export type LicenseTypeCatalogItemRead = {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
};
export type LicenseTypeCatalogListSerializersLicenseTypePaginatedResponse = {
  meta: LicenseTypeCatalogListSerializersLicenseTypePaginationMeta;
  data: LicenseTypeCatalogItem[];
};
export type LicenseTypeCatalogListSerializersLicenseTypePaginatedResponseRead =
  {
    meta: LicenseTypeCatalogListSerializersLicenseTypePaginationMeta;
    data: LicenseTypeCatalogItemRead[];
  };
export type LicenseTypeCatalogDetailSerializersLicenseTypeDetailResponse = {
  data: LicenseTypeCatalogItem;
};
export type LicenseTypeCatalogDetailSerializersLicenseTypeDetailResponseRead = {
  data: LicenseTypeCatalogItemRead;
};
export type LicenseVendorCatalogListSerializersLicenseVendorPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type LicenseVendorCatalogListSerializersLicenseVendorPaginationMeta = {
  pagination: LicenseVendorCatalogListSerializersLicenseVendorPagination;
};
export type LicenseVendorCatalogItem = {
  name: string;
};
export type LicenseVendorCatalogItemRead = {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
};
export type LicenseVendorCatalogListSerializersLicenseVendorPaginatedResponse =
  {
    meta: LicenseVendorCatalogListSerializersLicenseVendorPaginationMeta;
    data: LicenseVendorCatalogItem[];
  };
export type LicenseVendorCatalogListSerializersLicenseVendorPaginatedResponseRead =
  {
    meta: LicenseVendorCatalogListSerializersLicenseVendorPaginationMeta;
    data: LicenseVendorCatalogItemRead[];
  };
export type LicenseVendorCatalogDetailSerializersLicenseVendorDetailResponse = {
  data: LicenseVendorCatalogItem;
};
export type LicenseVendorCatalogDetailSerializersLicenseVendorDetailResponseRead =
  {
    data: LicenseVendorCatalogItemRead;
  };
export type LicenseListSerializersLicensePagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type LicenseListSerializersLicensePaginationMeta = {
  pagination: LicenseListSerializersLicensePagination;
};
export type License = {};
export type AssignedEquipment = {};
export type AssignedEquipmentRead = {
  id: number;
  uid: string;
  sku: string;
  name: string;
};
export type LicenseRead = {
  id: number;
  uid: string;
  sku: string;
  name: string;
  owner: UserReferenceRead | null;
  department: LabsNamedReferenceRead | null;
  group: LabsNamedReferenceRead | null;
  remark: string;
  image_url: string | null;
  /** Most recent audit (date and result); null when the resource has never been audited. */
  last_audit: ResourceLastAuditRead | null;
  product: LabsNamedReferenceRead | null;
  vendor: LabsNamedReferenceRead | null;
  type: LabsNamedReferenceRead | null;
  category: LabsNamedReferenceRead | null;
  restriction: LabsNamedReferenceRead | null;
  /** How many assets may use the license at the same time. */
  seats: number;
  seats_in_use: number;
  assigned_equipment: AssignedEquipmentRead[];
  max_version: string;
  /** Vendor's license serial or ID (for example the Vector license ID). Not secret; agents match the licenses they find to this value. */
  serial_number: string;
  expires_at: string | null;
  status: LabsChoiceReferenceRead | null;
  acquisition_price: LabsMoneyRead | null;
  created_at: string;
  updated_at: string;
};
export type LicenseListSerializersLicensePaginatedResponse = {
  meta: LicenseListSerializersLicensePaginationMeta;
  data: License[];
};
export type LicenseListSerializersLicensePaginatedResponseRead = {
  meta: LicenseListSerializersLicensePaginationMeta;
  data: LicenseRead[];
};
export type LicenseCreateSerializersLicenseDetailResponse = {
  data: License;
};
export type LicenseCreateSerializersLicenseDetailResponseRead = {
  data: LicenseRead;
};
export type LicenseCreate = {
  sku: string;
  name?: string;
  department_id?: number | null;
  group_id?: number | null;
  owner_id?: number | null;
  remark?: string;
  product_id: number;
  vendor_id: number;
  type_id: number;
  category_id: number;
  restriction_id?: number | null;
  seats?: number;
  max_version?: string;
  serial_number?: string;
  expires_at?: string | null;
};
export type LicenseCreateWrite = {
  sku: string;
  name?: string;
  department_id?: number | null;
  group_id?: number | null;
  owner_id?: number | null;
  remark?: string;
  product_id: number;
  vendor_id: number;
  type_id: number;
  category_id: number;
  restriction_id?: number | null;
  seats?: number;
  max_version?: string;
  serial_number?: string;
  identifier?: string;
  expires_at?: string | null;
};
export type LicenseDetailSerializersLicenseDetailResponse = {
  data: License;
};
export type LicenseDetailSerializersLicenseDetailResponseRead = {
  data: LicenseRead;
};
export type LicenseUpdateSerializersLicenseDetailResponse = {
  data: License;
};
export type LicenseUpdateSerializersLicenseDetailResponseRead = {
  data: LicenseRead;
};
export type PatchedLicenseUpdate = {
  sku?: string;
  name?: string;
  department_id?: number | null;
  group_id?: number | null;
  owner_id?: number | null;
  remark?: string;
  product_id?: number;
  vendor_id?: number;
  type_id?: number;
  category_id?: number;
  restriction_id?: number | null;
  seats?: number;
  max_version?: string;
  serial_number?: string;
  expires_at?: string | null;
};
export type PatchedLicenseUpdateWrite = {
  sku?: string;
  name?: string;
  department_id?: number | null;
  group_id?: number | null;
  owner_id?: number | null;
  remark?: string;
  product_id?: number;
  vendor_id?: number;
  type_id?: number;
  category_id?: number;
  restriction_id?: number | null;
  seats?: number;
  max_version?: string;
  serial_number?: string;
  identifier?: string;
  expires_at?: string | null;
};
export type LicenseAssignmentResult = {};
export type LicenseAssignmentResultRead = {
  id: number;
  equipment: LabsUidNamedReferenceRead;
  license: LabsUidNamedReferenceRead;
  assigned_at: string;
  unassigned_at: string | null;
};
export type LicenseAssignActionSerializersLicenseAssignmentResultDetailResponse =
  {
    data: LicenseAssignmentResult;
  };
export type LicenseAssignActionSerializersLicenseAssignmentResultDetailResponseRead =
  {
    data: LicenseAssignmentResultRead;
  };
export type LicenseAssignmentRequest = {
  equipment_id: number;
};
export type LicenseStatusEnum =
  "available" | "assigned" | "expired" | "revoked" | "suspended";
export type LicenseStatus = {
  status: LicenseStatusEnum;
  details?: any;
};
export type LicenseUnassignActionSerializersLicenseAssignmentResultDetailResponse =
  {
    data: LicenseAssignmentResult;
  };
export type LicenseUnassignActionSerializersLicenseAssignmentResultDetailResponseRead =
  {
    data: LicenseAssignmentResultRead;
  };
export type LicenseHistorySerializersLicenseStatusRecordPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type LicenseHistorySerializersLicenseStatusRecordPaginationMeta = {
  pagination: LicenseHistorySerializersLicenseStatusRecordPagination;
};
export type LicenseStatusRecord = {};
export type LicenseStatusRecordRead = {
  id: number;
  license: LabsNamedReferenceRead;
  status: LabsChoiceReferenceRead;
  metadata: any;
  actor: UserReferenceRead | null;
  created_at: string;
};
export type LicenseHistorySerializersLicenseStatusRecordPaginatedResponse = {
  meta: LicenseHistorySerializersLicenseStatusRecordPaginationMeta;
  data: LicenseStatusRecord[];
};
export type LicenseHistorySerializersLicenseStatusRecordPaginatedResponseRead =
  {
    meta: LicenseHistorySerializersLicenseStatusRecordPaginationMeta;
    data: LicenseStatusRecordRead[];
  };
export type LicenseCategorySummaryListSerializersLicenseCategorySummaryPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type LicenseCategorySummaryListSerializersLicenseCategorySummaryPaginationMeta =
  {
    pagination: LicenseCategorySummaryListSerializersLicenseCategorySummaryPagination;
  };
export type LicenseCategorySummary = {
  id: number | null;
  name: string | null;
  resource_count: number;
};
export type LicenseCategorySummaryListSerializersLicenseCategorySummaryPaginatedResponse =
  {
    meta: LicenseCategorySummaryListSerializersLicenseCategorySummaryPaginationMeta;
    data: LicenseCategorySummary[];
  };
export type LicenseFiltersFilteringFilterMetadataDetailResponse = {
  data: FilterMetadata;
};
export type LicenseCategoryReferenceListSerializersLicenseCategoryCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type LicenseCategoryReferenceListSerializersLicenseCategoryCatalogRecordPaginationMeta =
  {
    pagination: LicenseCategoryReferenceListSerializersLicenseCategoryCatalogRecordPagination;
  };
export type LicenseCategoryCatalogRecord = {};
export type LicenseCategoryCatalogRecordRead = {
  id: number;
  name: string;
};
export type LicenseCategoryReferenceListSerializersLicenseCategoryCatalogRecordPaginatedResponse =
  {
    meta: LicenseCategoryReferenceListSerializersLicenseCategoryCatalogRecordPaginationMeta;
    data: LicenseCategoryCatalogRecord[];
  };
export type LicenseCategoryReferenceListSerializersLicenseCategoryCatalogRecordPaginatedResponseRead =
  {
    meta: LicenseCategoryReferenceListSerializersLicenseCategoryCatalogRecordPaginationMeta;
    data: LicenseCategoryCatalogRecordRead[];
  };
export type LicenseCategoryReferenceCreateSerializersLicenseCategoryCatalogRecordDetailResponse =
  {
    data: LicenseCategoryCatalogRecord;
  };
export type LicenseCategoryReferenceCreateSerializersLicenseCategoryCatalogRecordDetailResponseRead =
  {
    data: LicenseCategoryCatalogRecordRead;
  };
export type LicenseCategoryCatalogCreate = {
  name: string;
};
export type LicenseCategoryReferenceDetailSerializersLicenseCategoryCatalogRecordDetailResponse =
  {
    data: LicenseCategoryCatalogRecord;
  };
export type LicenseCategoryReferenceDetailSerializersLicenseCategoryCatalogRecordDetailResponseRead =
  {
    data: LicenseCategoryCatalogRecordRead;
  };
export type LicenseProductReferenceListSerializersLicenseProductCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type LicenseProductReferenceListSerializersLicenseProductCatalogRecordPaginationMeta =
  {
    pagination: LicenseProductReferenceListSerializersLicenseProductCatalogRecordPagination;
  };
export type LicenseProductCatalogRecord = {};
export type LicenseProductCatalogRecordRead = {
  id: number;
  name: string;
  vendor_id: number | null;
};
export type LicenseProductReferenceListSerializersLicenseProductCatalogRecordPaginatedResponse =
  {
    meta: LicenseProductReferenceListSerializersLicenseProductCatalogRecordPaginationMeta;
    data: LicenseProductCatalogRecord[];
  };
export type LicenseProductReferenceListSerializersLicenseProductCatalogRecordPaginatedResponseRead =
  {
    meta: LicenseProductReferenceListSerializersLicenseProductCatalogRecordPaginationMeta;
    data: LicenseProductCatalogRecordRead[];
  };
export type LicenseProductReferenceCreateSerializersLicenseProductCatalogRecordDetailResponse =
  {
    data: LicenseProductCatalogRecord;
  };
export type LicenseProductReferenceCreateSerializersLicenseProductCatalogRecordDetailResponseRead =
  {
    data: LicenseProductCatalogRecordRead;
  };
export type LicenseProductCatalogCreate = {
  name: string;
  vendor_id?: number | null;
};
export type LicenseProductReferenceDetailSerializersLicenseProductCatalogRecordDetailResponse =
  {
    data: LicenseProductCatalogRecord;
  };
export type LicenseProductReferenceDetailSerializersLicenseProductCatalogRecordDetailResponseRead =
  {
    data: LicenseProductCatalogRecordRead;
  };
export type LicenseRestrictionReferenceListSerializersLicenseRestrictionCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type LicenseRestrictionReferenceListSerializersLicenseRestrictionCatalogRecordPaginationMeta =
  {
    pagination: LicenseRestrictionReferenceListSerializersLicenseRestrictionCatalogRecordPagination;
  };
export type LicenseRestrictionCatalogRecord = {};
export type LicenseRestrictionCatalogRecordRead = {
  id: number;
  name: string;
};
export type LicenseRestrictionReferenceListSerializersLicenseRestrictionCatalogRecordPaginatedResponse =
  {
    meta: LicenseRestrictionReferenceListSerializersLicenseRestrictionCatalogRecordPaginationMeta;
    data: LicenseRestrictionCatalogRecord[];
  };
export type LicenseRestrictionReferenceListSerializersLicenseRestrictionCatalogRecordPaginatedResponseRead =
  {
    meta: LicenseRestrictionReferenceListSerializersLicenseRestrictionCatalogRecordPaginationMeta;
    data: LicenseRestrictionCatalogRecordRead[];
  };
export type LicenseRestrictionReferenceCreateSerializersLicenseRestrictionCatalogRecordDetailResponse =
  {
    data: LicenseRestrictionCatalogRecord;
  };
export type LicenseRestrictionReferenceCreateSerializersLicenseRestrictionCatalogRecordDetailResponseRead =
  {
    data: LicenseRestrictionCatalogRecordRead;
  };
export type LicenseRestrictionCatalogCreate = {
  name: string;
};
export type LicenseRestrictionReferenceDetailSerializersLicenseRestrictionCatalogRecordDetailResponse =
  {
    data: LicenseRestrictionCatalogRecord;
  };
export type LicenseRestrictionReferenceDetailSerializersLicenseRestrictionCatalogRecordDetailResponseRead =
  {
    data: LicenseRestrictionCatalogRecordRead;
  };
export type LicenseTypeReferenceListSerializersLicenseTypeCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type LicenseTypeReferenceListSerializersLicenseTypeCatalogRecordPaginationMeta =
  {
    pagination: LicenseTypeReferenceListSerializersLicenseTypeCatalogRecordPagination;
  };
export type LicenseTypeCatalogRecord = {};
export type LicenseTypeCatalogRecordRead = {
  id: number;
  name: string;
};
export type LicenseTypeReferenceListSerializersLicenseTypeCatalogRecordPaginatedResponse =
  {
    meta: LicenseTypeReferenceListSerializersLicenseTypeCatalogRecordPaginationMeta;
    data: LicenseTypeCatalogRecord[];
  };
export type LicenseTypeReferenceListSerializersLicenseTypeCatalogRecordPaginatedResponseRead =
  {
    meta: LicenseTypeReferenceListSerializersLicenseTypeCatalogRecordPaginationMeta;
    data: LicenseTypeCatalogRecordRead[];
  };
export type LicenseTypeReferenceCreateSerializersLicenseTypeCatalogRecordDetailResponse =
  {
    data: LicenseTypeCatalogRecord;
  };
export type LicenseTypeReferenceCreateSerializersLicenseTypeCatalogRecordDetailResponseRead =
  {
    data: LicenseTypeCatalogRecordRead;
  };
export type LicenseTypeCatalogCreate = {
  name: string;
};
export type LicenseTypeReferenceDetailSerializersLicenseTypeCatalogRecordDetailResponse =
  {
    data: LicenseTypeCatalogRecord;
  };
export type LicenseTypeReferenceDetailSerializersLicenseTypeCatalogRecordDetailResponseRead =
  {
    data: LicenseTypeCatalogRecordRead;
  };
export type LicenseVendorReferenceListSerializersLicenseVendorCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type LicenseVendorReferenceListSerializersLicenseVendorCatalogRecordPaginationMeta =
  {
    pagination: LicenseVendorReferenceListSerializersLicenseVendorCatalogRecordPagination;
  };
export type LicenseVendorCatalogRecord = {};
export type LicenseVendorCatalogRecordRead = {
  id: number;
  name: string;
};
export type LicenseVendorReferenceListSerializersLicenseVendorCatalogRecordPaginatedResponse =
  {
    meta: LicenseVendorReferenceListSerializersLicenseVendorCatalogRecordPaginationMeta;
    data: LicenseVendorCatalogRecord[];
  };
export type LicenseVendorReferenceListSerializersLicenseVendorCatalogRecordPaginatedResponseRead =
  {
    meta: LicenseVendorReferenceListSerializersLicenseVendorCatalogRecordPaginationMeta;
    data: LicenseVendorCatalogRecordRead[];
  };
export type LicenseVendorReferenceCreateSerializersLicenseVendorCatalogRecordDetailResponse =
  {
    data: LicenseVendorCatalogRecord;
  };
export type LicenseVendorReferenceCreateSerializersLicenseVendorCatalogRecordDetailResponseRead =
  {
    data: LicenseVendorCatalogRecordRead;
  };
export type LicenseVendorCatalogCreate = {
  name: string;
};
export type LicenseVendorReferenceDetailSerializersLicenseVendorCatalogRecordDetailResponse =
  {
    data: LicenseVendorCatalogRecord;
  };
export type LicenseVendorReferenceDetailSerializersLicenseVendorCatalogRecordDetailResponseRead =
  {
    data: LicenseVendorCatalogRecordRead;
  };
export type LicenseStatusSummary = {
  total_count: number;
  /** Resources without a recorded status or with an unrecognized status. */
  unknown_status_count: number;
  /** All code-defined states, including zero counts. Values are extensible. */
  statuses: SummaryStatusCount[];
};
export type LicenseStatusSummaryDataSerializersLicenseStatusSummaryDetailResponse =
  {
    data: LicenseStatusSummary;
  };
export type BuildingReferenceListSerializersBuildingCatalogRecordPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type BuildingReferenceListSerializersBuildingCatalogRecordPaginationMeta =
  {
    pagination: BuildingReferenceListSerializersBuildingCatalogRecordPagination;
  };
export type BuildingCatalogRecord = {};
export type BuildingCatalogRecordRead = {
  id: number;
  name: string;
  city_id: number | null;
  address: string;
};
export type BuildingReferenceListSerializersBuildingCatalogRecordPaginatedResponse =
  {
    meta: BuildingReferenceListSerializersBuildingCatalogRecordPaginationMeta;
    data: BuildingCatalogRecord[];
  };
export type BuildingReferenceListSerializersBuildingCatalogRecordPaginatedResponseRead =
  {
    meta: BuildingReferenceListSerializersBuildingCatalogRecordPaginationMeta;
    data: BuildingCatalogRecordRead[];
  };
export type BuildingReferenceCreateSerializersBuildingCatalogRecordDetailResponse =
  {
    data: BuildingCatalogRecord;
  };
export type BuildingReferenceCreateSerializersBuildingCatalogRecordDetailResponseRead =
  {
    data: BuildingCatalogRecordRead;
  };
export type BuildingCatalogCreate = {
  name: string;
  city_id?: number | null;
  address?: string;
};
export type BuildingReferenceDetailSerializersBuildingCatalogRecordDetailResponse =
  {
    data: BuildingCatalogRecord;
  };
export type BuildingReferenceDetailSerializersBuildingCatalogRecordDetailResponseRead =
  {
    data: BuildingCatalogRecordRead;
  };
export type CityReferenceListSerializersCityCatalogRecordPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type CityReferenceListSerializersCityCatalogRecordPaginationMeta = {
  pagination: CityReferenceListSerializersCityCatalogRecordPagination;
};
export type CityCatalogRecord = {};
export type CityCatalogRecordRead = {
  id: number;
  name: string;
  country_id: number | null;
};
export type CityReferenceListSerializersCityCatalogRecordPaginatedResponse = {
  meta: CityReferenceListSerializersCityCatalogRecordPaginationMeta;
  data: CityCatalogRecord[];
};
export type CityReferenceListSerializersCityCatalogRecordPaginatedResponseRead =
  {
    meta: CityReferenceListSerializersCityCatalogRecordPaginationMeta;
    data: CityCatalogRecordRead[];
  };
export type CityReferenceCreateSerializersCityCatalogRecordDetailResponse = {
  data: CityCatalogRecord;
};
export type CityReferenceCreateSerializersCityCatalogRecordDetailResponseRead =
  {
    data: CityCatalogRecordRead;
  };
export type CityCatalogCreate = {
  name: string;
  country_id?: number | null;
};
export type CityReferenceDetailSerializersCityCatalogRecordDetailResponse = {
  data: CityCatalogRecord;
};
export type CityReferenceDetailSerializersCityCatalogRecordDetailResponseRead =
  {
    data: CityCatalogRecordRead;
  };
export type CountryReferenceListSerializersCountryCatalogRecordPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type CountryReferenceListSerializersCountryCatalogRecordPaginationMeta =
  {
    pagination: CountryReferenceListSerializersCountryCatalogRecordPagination;
  };
export type CountryCatalogRecord = {};
export type CountryCatalogRecordRead = {
  id: number;
  name: string;
  code: string;
};
export type CountryReferenceListSerializersCountryCatalogRecordPaginatedResponse =
  {
    meta: CountryReferenceListSerializersCountryCatalogRecordPaginationMeta;
    data: CountryCatalogRecord[];
  };
export type CountryReferenceListSerializersCountryCatalogRecordPaginatedResponseRead =
  {
    meta: CountryReferenceListSerializersCountryCatalogRecordPaginationMeta;
    data: CountryCatalogRecordRead[];
  };
export type CountryReferenceCreateSerializersCountryCatalogRecordDetailResponse =
  {
    data: CountryCatalogRecord;
  };
export type CountryReferenceCreateSerializersCountryCatalogRecordDetailResponseRead =
  {
    data: CountryCatalogRecordRead;
  };
export type CountryCatalogCreate = {
  name: string;
  code: string;
};
export type CountryReferenceDetailSerializersCountryCatalogRecordDetailResponse =
  {
    data: CountryCatalogRecord;
  };
export type CountryReferenceDetailSerializersCountryCatalogRecordDetailResponseRead =
  {
    data: CountryCatalogRecordRead;
  };
export type StationTypeReferenceListSerializersStationTypeCatalogRecordPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type StationTypeReferenceListSerializersStationTypeCatalogRecordPaginationMeta =
  {
    pagination: StationTypeReferenceListSerializersStationTypeCatalogRecordPagination;
  };
export type StationTypeCatalogRecord = {};
export type StationTypeCatalogRecordRead = {
  id: number;
  name: string;
};
export type StationTypeReferenceListSerializersStationTypeCatalogRecordPaginatedResponse =
  {
    meta: StationTypeReferenceListSerializersStationTypeCatalogRecordPaginationMeta;
    data: StationTypeCatalogRecord[];
  };
export type StationTypeReferenceListSerializersStationTypeCatalogRecordPaginatedResponseRead =
  {
    meta: StationTypeReferenceListSerializersStationTypeCatalogRecordPaginationMeta;
    data: StationTypeCatalogRecordRead[];
  };
export type StationTypeReferenceCreateSerializersStationTypeCatalogRecordDetailResponse =
  {
    data: StationTypeCatalogRecord;
  };
export type StationTypeReferenceCreateSerializersStationTypeCatalogRecordDetailResponseRead =
  {
    data: StationTypeCatalogRecordRead;
  };
export type StationTypeCatalogCreate = {
  name: string;
};
export type StationTypeReferenceDetailSerializersStationTypeCatalogRecordDetailResponse =
  {
    data: StationTypeCatalogRecord;
  };
export type StationTypeReferenceDetailSerializersStationTypeCatalogRecordDetailResponseRead =
  {
    data: StationTypeCatalogRecordRead;
  };
export type MonitoringEventListSerializersMonitoringEventPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type MonitoringEventListSerializersMonitoringEventPaginationMeta = {
  pagination: MonitoringEventListSerializersMonitoringEventPagination;
};
export type MonitoringEvent = {};
export type MonitoringSubject = {};
export type MonitoringSubjectRead = {
  type: string;
  key: string;
  name: string;
};
export type MonitoringEventRead = {
  id: number;
  computer: LabsNamedReferenceRead | null;
  bench: LabsNamedReferenceRead | null;
  agent_key: string;
  agent_version: string;
  event_key: string;
  reported_at: string;
  occurred_at: string;
  action: ChoiceRead;
  action_name: string;
  subject: MonitoringSubjectRead;
  payload: any;
  technical_user: string;
  remote_user: string;
  remote_user_display_name: string;
};
export type MonitoringEventListSerializersMonitoringEventPaginatedResponse = {
  meta: MonitoringEventListSerializersMonitoringEventPaginationMeta;
  data: MonitoringEvent[];
};
export type MonitoringEventListSerializersMonitoringEventPaginatedResponseRead =
  {
    meta: MonitoringEventListSerializersMonitoringEventPaginationMeta;
    data: MonitoringEventRead[];
  };
export type MonitoringEventSerializersMonitoringEventDetailResponse = {
  data: MonitoringEvent;
};
export type MonitoringEventSerializersMonitoringEventDetailResponseRead = {
  data: MonitoringEventRead;
};
export type ActionEnum =
  | "heartbeat"
  | "device_inserted"
  | "device_removed"
  | "device_changed"
  | "device_status_changed"
  | "inventory_snapshot"
  | "metric_reported"
  | "alert_raised"
  | "alert_resolved"
  | "custom";
export type MonitoringEventCreate = {
  computer_sku?: string | null;
  computer_id?: number | null;
  action?: ActionEnum;
  action_name?: string;
  subject_type?: string;
  subject_id?: string;
  subject_name?: string;
  payload?: any;
  occurred_at?: string | null;
  agent_id?: string;
  agent_version?: string;
  event_id?: string;
};
export type MonitoringEventDetailSerializersMonitoringEventDetailResponse = {
  data: MonitoringEvent;
};
export type MonitoringEventDetailSerializersMonitoringEventDetailResponseRead =
  {
    data: MonitoringEventRead;
  };
export type MonitoringEventExportSerializersMonitoringEventListResponse = {
  data: MonitoringEvent[];
};
export type MonitoringEventExportSerializersMonitoringEventListResponseRead = {
  data: MonitoringEventRead[];
};
export type RequisitionItemResourceListSerializersRequisitionItemResourcePagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type RequisitionItemResourceListSerializersRequisitionItemResourcePaginationMeta =
  {
    pagination: RequisitionItemResourceListSerializersRequisitionItemResourcePagination;
  };
export type RequisitionItemResource = {};
export type RequisitionItemResourceRead = {
  id: number;
  requisition_item: {
    [key: string]: number | string;
  };
  resource: {
    [key: string]: number | string;
  } | null;
  resource_kind: ChoiceRead;
  acquisition_price: {
    amount: string;
    /** Requisition currency code. */
    currency: string;
  };
  created_at: string;
};
export type RequisitionItemResourceListSerializersRequisitionItemResourcePaginatedResponse =
  {
    meta: RequisitionItemResourceListSerializersRequisitionItemResourcePaginationMeta;
    data: RequisitionItemResource[];
  };
export type RequisitionItemResourceListSerializersRequisitionItemResourcePaginatedResponseRead =
  {
    meta: RequisitionItemResourceListSerializersRequisitionItemResourcePaginationMeta;
    data: RequisitionItemResourceRead[];
  };
export type RequisitionItemResourceSerializersRequisitionItemResourceDetailResponse =
  {
    data: RequisitionItemResource;
  };
export type RequisitionItemResourceSerializersRequisitionItemResourceDetailResponseRead =
  {
    data: RequisitionItemResourceRead;
  };
export type RequisitionItemResourceCreate = {
  resource_id: number;
};
export type RequisitionItemResourceCreateResourceKindEnum =
  "bench" | "equipment" | "license" | "station";
export type RequisitionItemResourceCreateWrite = {
  /** Stable resource kind (bench, equipment, license, or station).
    
    * `bench` - bench
    * `equipment` - equipment
    * `license` - license
    * `station` - station */
  resource_kind: RequisitionItemResourceCreateResourceKindEnum;
  resource_id: number;
  acquisition_price: Money;
};
export type RequisitionItemResourceReleasedEmptyResponse = {};
export type RequisitionItemResourceReleasedEmptyResponseRead = {
  data: {
    [key: string]: any;
  };
};
export type RequisitionCorrectionInput = {
  reason: string;
  /** The correction / cancellation record, or the supplier's or company's notice, uploaded to this requisition beforehand (not linked to a receipt); at least one. */
  document_ids: number[];
};
export type OutstandingLineListSerializersOutstandingLinePagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type OutstandingLineListSerializersOutstandingLinePaginationMeta = {
  pagination: OutstandingLineListSerializersOutstandingLinePagination;
};
export type OutstandingLine = {};
export type OutstandingLineRead = {
  id: number;
  requisition: RequisitionRelationRead;
  requisition_etag: string;
  status: ChoiceRead;
  channel: ChoiceRead;
  supplier: string;
  needed_by_date: string | null;
  description: string;
  unit: string | null;
  quantity: number;
  quantity_accepted: number;
  /** Units that will not be delivered (closed short with a reason); they no longer count as outstanding. */
  quantity_closed: number;
  quantity_outstanding: number;
  /** Days past the requisition's needed-by date; null when not late or no date. */
  days_late: number | null;
  /** Whether the caller may receive this line: the owner and editors, and storekeepers. Viewers, approvers and administrators who only audit see the line but cannot receive it. */
  can_receive: boolean;
};
export type OutstandingLineListSerializersOutstandingLinePaginatedResponse = {
  meta: OutstandingLineListSerializersOutstandingLinePaginationMeta;
  data: OutstandingLine[];
};
export type OutstandingLineListSerializersOutstandingLinePaginatedResponseRead =
  {
    meta: OutstandingLineListSerializersOutstandingLinePaginationMeta;
    data: OutstandingLineRead[];
  };
export type RequisitionPriorityOption = {};
export type RequisitionPriorityOptionRead = {
  id: number;
  code: string;
  name: string;
};
export type RequisitionPriorityOptionsSerializersRequisitionPriorityOptionListResponse =
  {
    data: RequisitionPriorityOption[];
  };
export type RequisitionPriorityOptionsSerializersRequisitionPriorityOptionListResponseRead =
  {
    data: RequisitionPriorityOptionRead[];
  };
export type RequisitionListSerializersRequisitionPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type RequisitionListSerializersRequisitionPaginationMeta = {
  pagination: RequisitionListSerializersRequisitionPagination;
};
export type Requisition = {
  /** Suggested supplier (optional); the company chooses the vendor. */
  supplier?: string;
  request_date: string;
  /** Date the lab needs the goods. */
  needed_by_date?: string | null;
  /** Loan channel: date the equipment must be returned to the lender. */
  loan_return_date?: string | null;
  /** Internal transfer only: a team or person outside Lab Mango the goods come from. */
  source_name?: string;
  /** Agreed total. Omit (or send 0.00) when the price is not yet known; revise it later. */
  total?: Money;
  notes?: string;
};
export type OrganisationUnitRef = {};
export type OrganisationUnitRefRead = {
  id: number;
  name: string;
};
export type RequisitionRead = {
  id: number;
  requisition_number: string;
  /** Suggested supplier (optional); the company chooses the vendor. */
  supplier?: string;
  /** PO number issued by the company to the vendor. */
  purchase_order_number: string;
  /** Reference of this request in the company procurement system (PR / ticket number). */
  company_request_number: string;
  request_date: string;
  /** Date the lab needs the goods. */
  needed_by_date?: string | null;
  channel: ChoiceRead;
  /** Loan channel: date the equipment must be returned to the lender. */
  loan_return_date?: string | null;
  source_department: OrganisationUnitRefRead | null;
  source_group: OrganisationUnitRefRead | null;
  source_user: UserReferenceRead | null;
  /** Internal transfer only: a team or person outside Lab Mango the goods come from. */
  source_name?: string;
  status: {
    [key: string]: string;
  };
  /** Agreed total. Omit (or send 0.00) when the price is not yet known; revise it later. */
  total?: Money;
  item_count: number;
  lines_total: {
    amount: string;
    /** Requisition currency code. */
    currency: string;
  };
  /** Still awaiting goods after the needed-by date, or a loan kept past its return date. */
  is_overdue: boolean;
  notes?: string;
  created_at: string;
  updated_at: string;
};
export type SourcingChannelEnum =
  | "company_procurement"
  | "direct_purchase"
  | "donation"
  | "internal_transfer"
  | "loan";
export type RequisitionItem = {
  description: string;
  quantity?: number;
  notes?: string;
  purpose?: string | null;
  unit?: string | null;
};
export type RequisitionItemRead = {
  id: number;
  description: string;
  quantity?: number;
  notes?: string;
  purpose?: string | null;
  unit?: string | null;
  created_at: string;
};
export type RequisitionItemWrite = {
  description: string;
  quantity?: number;
  unit_price?: Money;
  notes?: string;
  purpose?: string | null;
  priority_id?: number | null;
  unit?: string | null;
};
export type RequisitionWrite = {
  /** Suggested supplier (optional); the company chooses the vendor. */
  supplier?: string;
  request_date: string;
  /** Date the lab needs the goods. */
  needed_by_date?: string | null;
  /** How the goods reach the lab (default company_procurement); read back as `channel`.
    
    * `company_procurement` - Company procurement
    * `direct_purchase` - Direct purchase by the lab
    * `donation` - Donation / sponsorship
    * `internal_transfer` - Internal transfer
    * `loan` - Loan / rental */
  sourcing_channel?: SourcingChannelEnum;
  /** Loan channel: date the equipment must be returned to the lender. */
  loan_return_date?: string | null;
  /** Internal transfer only: the department the goods come from (an active one from requisitions/source-units). */
  source_department_id?: number | null;
  /** Internal transfer only: the group (of that department) the goods come from (an active one from requisitions/source-units). */
  source_group_id?: number | null;
  /** Internal transfer only: the Lab Mango user the goods come from (an active one from requisitions/source-units). */
  source_user_id?: number | null;
  /** Internal transfer only: a team or person outside Lab Mango the goods come from. */
  source_name?: string;
  /** Agreed total. Omit (or send 0.00) when the price is not yet known; revise it later. */
  total?: Money;
  notes?: string;
  items?: RequisitionItemWrite[];
};
export type RequisitionListSerializersRequisitionPaginatedResponse = {
  meta: RequisitionListSerializersRequisitionPaginationMeta;
  data: Requisition[];
};
export type RequisitionListSerializersRequisitionPaginatedResponseRead = {
  meta: RequisitionListSerializersRequisitionPaginationMeta;
  data: RequisitionRead[];
};
export type RequisitionListSerializersRequisitionPaginatedResponseWrite = {
  meta: RequisitionListSerializersRequisitionPaginationMeta;
  data: RequisitionWrite[];
};
export type RequisitionSerializersRequisitionDetailResponse = {
  data: Requisition;
};
export type RequisitionSerializersRequisitionDetailResponseRead = {
  data: RequisitionRead;
};
export type RequisitionSerializersRequisitionDetailResponseWrite = {
  data: RequisitionWrite;
};
export type RequisitionDetail = {};
export type ReceivingSummary = {};
export type ReceivingSummaryRead = {
  ordered_quantity: number;
  accepted_quantity: number;
  rejected_quantity: number;
  /** Units closed as never coming. */
  closed_quantity: number;
  outstanding_quantity: number;
  allocated_quantity: number;
  active_receipt_count: number;
  voided_receipt_count: number;
  active_document_count: number;
  pricing_status: ChoiceRead;
};
export type RequisitionAccess = {};
export type RequisitionAccessRead = {
  /** owner: created it; editor/viewer: shared with them; receiver: a storekeeper (sent requisitions); approver: asked to approve it; auditor: reads every requisition; none: no access. */
  role: ChoiceRead;
  /** May change the header and lines and send or cancel it while it is a draft. */
  can_edit_draft: boolean;
  can_manage_collaborators: boolean;
  can_read: boolean;
  /** May send it, record references, prices, amendments, closures, allocations and payments. */
  can_act: boolean;
  /** May record goods receipts, delivery evidence and loan returns. */
  can_receive: boolean;
};
export type RequisitionApprovalSummary = {};
export type RequisitionApprovalSummaryRead = {
  status: ChoiceRead;
  /** Committing needs an approved current version. */
  is_required: boolean;
  can_request: boolean;
  can_decide: boolean;
  requested_by: UserReferenceRead | null;
  requested_at: string | null;
  /** People asked to approve; only they may decide. */
  approvers: UserReferenceRead[];
  note: string;
  decided_by: UserReferenceRead | null;
  decided_at: string | null;
  reason: string;
};
export type RequisitionDetailRead = {
  id: number;
  requisition_number: string;
  /** Suggested supplier in the request; the vendor the company bought from once known. */
  supplier: string;
  /** PO number issued by the company to the vendor. */
  purchase_order_number: string;
  /** Reference of this request in the company procurement system (PR / ticket number). */
  company_request_number: string;
  request_date: string;
  /** Date the lab needs the goods. */
  needed_by_date: string | null;
  /** When the request was sent to the company. */
  submitted_at: string | null;
  total: Money;
  status: ChoiceRead;
  notes: string;
  version: number;
  item_count: number;
  lines_total: {
    amount: string;
    /** Requisition currency code. */
    currency: string;
  };
  unpriced_line_count: number;
  receiving: ReceivingSummaryRead;
  allowed_transitions: ChoiceRead[];
  channel: ChoiceRead;
  lifecycle: ChoiceRead[];
  /** What ``supplier`` means in this channel: vendor, donor, source unit or lender. */
  counterparty_label: string;
  commit_evidence: ChoiceRead[];
  /** Loan channel: date the equipment must be returned to the lender. */
  loan_return_date: string | null;
  source_department: OrganisationUnitRefRead | null;
  source_group: OrganisationUnitRefRead | null;
  source_user: UserReferenceRead | null;
  /** A team or person outside Lab Mango, typed in (empty otherwise). */
  source_name: string;
  owner: UserReferenceRead | null;
  access: RequisitionAccessRead;
  collaborator_count: number;
  /** Still awaiting goods after the needed-by date, or a loan kept past its return date. */
  is_overdue: boolean;
  /** How many times the order was amended after it was committed (0: never). */
  amendment_number: number;
  /** Loan channel: when the equipment was handed back to the lender. */
  returned_at: string | null;
  approval: RequisitionApprovalSummaryRead;
  /** Units are still expected: some or all lines can be closed as never coming (with the supplier's notice).
    
    Closing every line of a requisition that received nothing is refused (cancel it instead). */
  can_close_remaining: boolean;
  /** A line still expecting units can be replaced (out of stock, no vendor, discontinued). */
  can_replace_lines: boolean;
  can_record_return: boolean;
  can_amend_order: boolean;
  created_at: string;
  updated_at: string;
};
export type RequisitionDetailSerializersRequisitionDetailDetailResponse = {
  data: RequisitionDetail;
};
export type RequisitionDetailSerializersRequisitionDetailDetailResponseRead = {
  data: RequisitionDetailRead;
};
export type AmendLineInput = {
  item_id: number;
  quantity: number;
};
export type DraftLineInput = {
  description: string;
  quantity: number;
  unit_price: Money;
  notes?: string;
  purpose?: string | null;
  priority_id?: number | null;
  unit?: string | null;
};
export type AmendOrderInput = {
  reason: string;
  lines?: AmendLineInput[];
  new_lines?: DraftLineInput[];
  /** The change order or supplier notice: documents uploaded to this requisition beforehand (supplier or company notice, change order, confirmation, quotation, invoice, contract or correction record); at least one. */
  document_ids: number[];
};
export type DraftLineChangesResult = {};
export type RequisitionSheetLine = {};
export type RequisitionSheetLineRead = {
  id: number;
  requisition: {
    [key: string]: any;
  };
  description: string;
  quantity: number;
  unit: string | null;
  unit_price: Money;
  line_value: {
    amount: string;
    /** Requisition currency code. */
    currency: string;
  };
  priority: {
    [key: string]: number | string;
  } | null;
  purpose: string | null;
  notes: string;
  quantity_accepted: number;
  quantity_rejected: number;
  /** Units closed as never coming. */
  quantity_closed: number;
  /** Why the closed units will not come (out_of_stock, no_vendor, discontinued, short_delivery, supplier_cancelled, not_needed, other); empty while nothing is closed. */
  close_reason: string;
  /** The line of this requisition that this line replaces. */
  replaces_id: number | null;
  /** Ids of the lines added to replace this one (out of stock, no vendor, discontinued). */
  replaced_by: number[];
  /** Units still expected: ordered, less accepted, less closed. */
  quantity_outstanding: number;
  allocated_count: number;
  version: number;
  created_at: string;
};
export type DraftLineConflict = {};
export type DraftLineConflictRead = {
  item_id: number;
  reason: ChoiceRead;
  /** The line as saved now. */
  current: RequisitionSheetLineRead | null;
};
export type DraftLineChangesResultRead = {
  updated: RequisitionSheetLineRead[];
  created: RequisitionSheetLineRead[];
  deleted: number[];
  /** Lines not written because they moved on; the others were applied. */
  conflicts: DraftLineConflictRead[];
};
export type RequisitionDraftLineChangesSerializersDraftLineChangesResultDetailResponse =
  {
    data: DraftLineChangesResult;
  };
export type RequisitionDraftLineChangesSerializersDraftLineChangesResultDetailResponseRead =
  {
    data: DraftLineChangesResultRead;
  };
export type DraftLineChangeInput = {
  description?: string;
  quantity?: number;
  unit_price?: Money;
  notes?: string;
  purpose?: string | null;
  priority_id?: number | null;
  unit?: string | null;
  item_id: number;
  /** Line version the change was made from. */
  version: number;
};
export type DraftLineRemovalInput = {
  item_id: number;
  /** Line version the removal was decided on. */
  version: number;
};
export type DraftLineChangesInput = {
  updates?: DraftLineChangeInput[];
  creates?: DraftLineInput[];
  deletes?: DraftLineRemovalInput[];
};
export type ApprovalDecisionInput = {
  /** Required to reject. */
  reason?: string;
};
export type ToStatusEnum = "submitted" | "ordered" | "draft" | "cancelled";
export type RequisitionStatusTransitionInput = {
  to_status: ToStatusEnum;
  /** Required to return a request to draft or to cancel it. */
  reason?: string;
  /** Documents uploaded to this requisition beforehand. Required when the company ordered (its purchase order, order confirmation or contract) and to return or cancel a sent request (a correction / cancellation record or the supplier's or company's notice). */
  document_ids?: number[];
  /** Request / ticket number in the company system. */
  company_request_number?: string;
  /** PO number the company issued to the vendor. */
  purchase_order_number?: string;
  /** Vendor the company bought from. */
  supplier?: string;
};
export type CloseRemainingInputReasonCodeEnum =
  | "out_of_stock"
  | "no_vendor"
  | "discontinued"
  | "short_delivery"
  | "supplier_cancelled"
  | "not_needed"
  | "other";
export type CloseRemainingInput = {
  reason: string;
  /** Why the units will not come; recorded on every closed line.
    
    * `out_of_stock` - Out of stock
    * `no_vendor` - No vendor can supply it
    * `discontinued` - Discontinued
    * `short_delivery` - Short delivery accepted
    * `supplier_cancelled` - Cancelled by the supplier or company
    * `not_needed` - No longer needed
    * `other` - Other */
  reason_code: CloseRemainingInputReasonCodeEnum;
  /** Lines to close; empty closes every line that still expects units. */
  item_ids?: number[];
  /** The supplier's or company's notice: documents uploaded to this requisition beforehand (supplier or company notice, change order, confirmation, quotation, invoice, contract or correction record); at least one. */
  document_ids: number[];
};
export type RequisitionDuplicateSerializersRequisitionDetailResponse = {
  data: Requisition;
};
export type RequisitionDuplicateSerializersRequisitionDetailResponseRead = {
  data: RequisitionRead;
};
export type RequisitionDuplicateSerializersRequisitionDetailResponseWrite = {
  data: RequisitionWrite;
};
export type DuplicateRequisitionInput = {
  /** The new draft's request date; today when omitted. */
  request_date?: string;
};
export type LoanReturnInput = {
  returned_at: string;
  /** Documents uploaded beforehand; one must be the signed return record. */
  document_ids: number[];
  notes?: string;
};
export type RequisitionPresence = {};
export type RequisitionEditing = {};
export type RequisitionEditingRead = {
  user: UserReferenceRead;
  item_id: number;
  field: ChoiceRead;
  /** Typing in the cell, not only selecting it. */
  is_typing: boolean;
};
export type RequisitionPresenceRead = {
  /** Current requisition version; refetch when it moves. */
  version: number;
  /** Seen in the last 30 seconds. */
  online: UserReferenceRead[];
  /** Line cells that people online have selected or are typing in. */
  editing: RequisitionEditingRead[];
};
export type RequisitionPresenceSerializersRequisitionPresenceDetailResponse = {
  data: RequisitionPresence;
};
export type RequisitionPresenceSerializersRequisitionPresenceDetailResponseRead =
  {
    data: RequisitionPresenceRead;
  };
export type EditingFieldEnum =
  | "description"
  | "quantity"
  | "unit"
  | "unit_price"
  | "purpose"
  | "priority_id"
  | "notes";
export type RequisitionPresenceInput = {
  /** Line whose cell the caller is editing, if any. */
  editing_item_id?: number | null;
  /** Field of that line being edited.
    
    * `description` - Description
    * `quantity` - Quantity
    * `unit` - Unit
    * `unit_price` - Unit price
    * `purpose` - Purpose
    * `priority_id` - Priority
    * `notes` - Notes */
  editing_field?: (EditingFieldEnum | NullEnum) | null;
  /** The caller is typing in that cell (otherwise it is only selected). */
  is_typing?: boolean;
  /** The caller closed the requisition; drop them at once. */
  leaving?: boolean;
};
export type RequestApprovalInput = {
  /** Who should approve (1-5): holders of requisition approval who neither own nor edit the draft. */
  approver_ids: number[];
  note?: string;
};
export type RequisitionLinePriceInput = {
  item_id: number;
  unit_price: Money;
};
export type RequisitionPriceRevisionInput = {
  reason: string;
  total?: Money;
  lines?: RequisitionLinePriceInput[];
  /** The invoice, quotation or confirmation behind the new prices: documents uploaded to this requisition beforehand (supplier or company notice, change order, confirmation, quotation, invoice, contract or correction record); at least one. */
  document_ids: number[];
};
export type RequisitionReferencesInput = {
  company_request_number?: string;
  purchase_order_number?: string;
  supplier?: string;
  /** Required when an already recorded reference is corrected. */
  reason?: string;
};
export type RequisitionApproverCandidate = {};
export type RequisitionApproverCandidateRead = {
  id: number;
  name: string;
  username: string;
};
export type RequisitionApproverCandidatesSerializersRequisitionApproverCandidateListResponse =
  {
    data: RequisitionApproverCandidate[];
  };
export type RequisitionApproverCandidatesSerializersRequisitionApproverCandidateListResponseRead =
  {
    data: RequisitionApproverCandidateRead[];
  };
export type RequisitionAuditEvent = {};
export type RequisitionAuditEventRead = {
  id: number;
  action: ChoiceRead;
  entity_type: string;
  entity_id: number | null;
  item_id: number | null;
  actor: UserReferenceRead | null;
  /** Immutable actor label captured at the time of the event (survives account removal). */
  actor_ref: string;
  request_id: string;
  reason: string;
  before: any | null;
  after: any | null;
  occurred_at: string;
  prev_hash: string;
  event_hash: string;
};
export type RequisitionAuditEventListSerializersRequisitionAuditEventListResponse =
  {
    data: RequisitionAuditEvent[];
  };
export type RequisitionAuditEventListSerializersRequisitionAuditEventListResponseRead =
  {
    data: RequisitionAuditEventRead[];
  };
export type RequisitionAuditIntegrity = {};
export type RequisitionAuditIntegrityRead = {
  is_valid: boolean;
  event_count: number;
  first_broken_event_id: number | null;
  head_hash: string;
};
export type RequisitionAuditIntegritySerializersRequisitionAuditIntegrityDetailResponse =
  {
    data: RequisitionAuditIntegrity;
  };
export type RequisitionAuditIntegritySerializersRequisitionAuditIntegrityDetailResponseRead =
  {
    data: RequisitionAuditIntegrityRead;
  };
export type RequisitionCollaboratorCandidate = {};
export type RequisitionCollaboratorCandidateRead = {
  id: number;
  name: string;
  username: string;
  email: string;
};
export type RequisitionCollaboratorCandidatesSerializersRequisitionCollaboratorCandidateListResponse =
  {
    data: RequisitionCollaboratorCandidate[];
  };
export type RequisitionCollaboratorCandidatesSerializersRequisitionCollaboratorCandidateListResponseRead =
  {
    data: RequisitionCollaboratorCandidateRead[];
  };
export type RequisitionCollaboratorList = {};
export type RequisitionCollaborator = {};
export type RequisitionCollaboratorRead = {
  user: UserReferenceRead;
  role: ChoiceRead;
  invited_by: UserReferenceRead | null;
  created_at: string;
  updated_at: string;
};
export type RequisitionCollaboratorListRead = {
  owner: UserReferenceRead | null;
  access: RequisitionAccessRead;
  collaborators: RequisitionCollaboratorRead[];
};
export type RequisitionCollaboratorListSerializersRequisitionCollaboratorListDetailResponse =
  {
    data: RequisitionCollaboratorList;
  };
export type RequisitionCollaboratorListSerializersRequisitionCollaboratorListDetailResponseRead =
  {
    data: RequisitionCollaboratorListRead;
  };
export type RequisitionCollaboratorSerializersRequisitionCollaboratorDetailResponse =
  {
    data: RequisitionCollaborator;
  };
export type RequisitionCollaboratorSerializersRequisitionCollaboratorDetailResponseRead =
  {
    data: RequisitionCollaboratorRead;
  };
export type RequisitionCollaboratorRoleEnum = "editor" | "viewer";
export type RequisitionCollaboratorInput = {
  role: RequisitionCollaboratorRoleEnum;
};
export type RequisitionCollaboratorRemovedEmptyResponse = {};
export type RequisitionCollaboratorRemovedEmptyResponseRead = {
  data: {
    [key: string]: any;
  };
};
export type RequisitionDocument = {};
export type RequisitionDocumentRead = {
  id: number;
  document_type: ChoiceRead;
  /** Number printed on the document (invoice no., delivery note no., ...). */
  reference_number: string;
  document_date: string | null;
  description: string;
  original_filename: string;
  content_type: string;
  size: number;
  sha256: string;
  receipt: {
    id: number;
    name: string;
  } | null;
  uploaded_by: UserReferenceRead | null;
  uploaded_at: string;
  is_voided: boolean;
  voided_at: string | null;
  voided_by: UserReferenceRead | null;
  void_reason: string;
  download_url: string;
};
export type RequisitionDocumentListSerializersRequisitionDocumentListResponse =
  {
    data: RequisitionDocument[];
  };
export type RequisitionDocumentListSerializersRequisitionDocumentListResponseRead =
  {
    data: RequisitionDocumentRead[];
  };
export type RequisitionDocumentSerializersRequisitionDocumentDetailResponse = {
  data: RequisitionDocument;
};
export type RequisitionDocumentSerializersRequisitionDocumentDetailResponseRead =
  {
    data: RequisitionDocumentRead;
  };
export type RequisitionDocumentUploadDocumentTypeEnum =
  | "quotation"
  | "purchase_order"
  | "order_confirmation"
  | "contract"
  | "packing_list"
  | "delivery_note"
  | "goods_receipt"
  | "handover_record"
  | "inspection_report"
  | "photo"
  | "invoice"
  | "payment_proof"
  | "warranty"
  | "certificate"
  | "donation_agreement"
  | "transfer_record"
  | "loan_agreement"
  | "correction"
  | "order_amendment"
  | "supplier_notice"
  | "return_record"
  | "other";
export type RequisitionDocumentUpload = {
  /** PDF, image, Office or text document; at most 25 MB. */
  file: Blob;
  document_type: RequisitionDocumentUploadDocumentTypeEnum;
  reference_number?: string;
  document_date?: string | null;
  description?: string;
  /** Attach to an active goods receipt, e.g. the signed receipt record scanned after printing. */
  receipt_id?: number | null;
};
export type RequisitionVoidInput = {
  reason: string;
  /** The correction / cancellation record, or the supplier's or company's notice, uploaded to this requisition beforehand (not linked to a receipt); at least one. */
  document_ids: number[];
};
export type RequisitionDraftHeaderOutput = {};
export type RequisitionDraftHeaderOutputRead = {
  id: number;
  requisition_number: string;
  /** Suggested supplier in the request; the vendor the company bought from once known. */
  supplier: string;
  /** PO number issued by the company to the vendor. */
  purchase_order_number: string;
  /** Reference of this request in the company procurement system (PR / ticket number). */
  company_request_number: string;
  request_date: string;
  /** Date the lab needs the goods. */
  needed_by_date: string | null;
  total: Money;
  status: ChoiceRead;
  channel: ChoiceRead;
  /** Loan channel: date the equipment must be returned to the lender. */
  loan_return_date: string | null;
  source_department: OrganisationUnitRefRead | null;
  source_group: OrganisationUnitRefRead | null;
  source_user: UserReferenceRead | null;
  /** A team or person outside Lab Mango, typed in (empty otherwise). */
  source_name: string;
  notes: string;
  version: number;
};
export type RequisitionDraftHeaderSerializersRequisitionDraftHeaderOutputDetailResponse =
  {
    data: RequisitionDraftHeaderOutput;
  };
export type RequisitionDraftHeaderSerializersRequisitionDraftHeaderOutputDetailResponseRead =
  {
    data: RequisitionDraftHeaderOutputRead;
  };
export type PatchedRequisitionDraftHeaderInput = {
  supplier?: string;
  /** Internal transfer only: the department the goods come from (an active one from requisitions/source-units). */
  source_department_id?: number | null;
  /** Internal transfer only: the group (of that department) the goods come from (an active one from requisitions/source-units). */
  source_group_id?: number | null;
  /** Internal transfer only: the Lab Mango user the goods come from (an active one from requisitions/source-units). */
  source_user_id?: number | null;
  /** Internal transfer only: a team or person outside Lab Mango the goods come from. */
  source_name?: string;
  needed_by_date?: string | null;
  sourcing_channel?: SourcingChannelEnum;
  loan_return_date?: string | null;
  request_date?: string;
  purchase_order_number?: string;
  total?: Money;
  notes?: string;
};
export type RequisitionItemListSerializersRequisitionItemReadPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type RequisitionItemListSerializersRequisitionItemReadPaginationMeta = {
  pagination: RequisitionItemListSerializersRequisitionItemReadPagination;
};
export type RequisitionItemRead2 = {};
export type RequisitionItemReadRead = {
  id: number;
  requisition: {
    [key: string]: any;
  };
  description: string;
  quantity: number;
  unit: string | null;
  unit_price: Money;
  line_value: {
    amount: string;
    /** Requisition currency code. */
    currency: string;
  };
  priority: {
    [key: string]: number | string;
  } | null;
  purpose: string | null;
  notes: string;
  quantity_accepted: number;
  quantity_rejected: number;
  /** Units closed as never coming. */
  quantity_closed: number;
  /** Why the closed units will not come (out_of_stock, no_vendor, discontinued, short_delivery, supplier_cancelled, not_needed, other); empty while nothing is closed. */
  close_reason: string;
  /** The line of this requisition that this line replaces. */
  replaces_id: number | null;
  /** Ids of the lines added to replace this one (out of stock, no vendor, discontinued). */
  replaced_by: number[];
  /** Units still expected: ordered, less accepted, less closed. */
  quantity_outstanding: number;
  allocated_count: number;
  version: number;
  created_at: string;
};
export type RequisitionItemListSerializersRequisitionItemReadPaginatedResponse =
  {
    meta: RequisitionItemListSerializersRequisitionItemReadPaginationMeta;
    data: RequisitionItemRead2[];
  };
export type RequisitionItemListSerializersRequisitionItemReadPaginatedResponseRead =
  {
    meta: RequisitionItemListSerializersRequisitionItemReadPaginationMeta;
    data: RequisitionItemReadRead[];
  };
export type RequisitionItemSerializersRequisitionItemReadDetailResponse = {
  data: RequisitionItemRead2;
};
export type RequisitionItemSerializersRequisitionItemReadDetailResponseRead = {
  data: RequisitionItemReadRead;
};
export type RequisitionItemDetail = {};
export type RequisitionItemDetailRead = {
  id: number;
  requisition: {
    [key: string]: any;
  };
  description: string;
  quantity: number;
  unit: string | null;
  unit_price: Money;
  line_value: {
    amount: string;
    /** Requisition currency code. */
    currency: string;
  };
  priority: {
    [key: string]: number | string;
  } | null;
  purpose: string | null;
  notes: string;
  quantity_accepted: number;
  quantity_rejected: number;
  /** Units closed as never coming. */
  quantity_closed: number;
  /** Why the closed units will not come (out_of_stock, no_vendor, discontinued, short_delivery, supplier_cancelled, not_needed, other); empty while nothing is closed. */
  close_reason: string;
  /** The line of this requisition that this line replaces. */
  replaces_id: number | null;
  /** Ids of the lines added to replace this one (out of stock, no vendor, discontinued). */
  replaced_by: number[];
  /** Units still expected: ordered, less accepted, less closed. */
  quantity_outstanding: number;
  allocated_count: number;
  version: number;
  created_at: string;
};
export type RequisitionDraftLineSerializersRequisitionItemDetailDetailResponse =
  {
    data: RequisitionItemDetail;
  };
export type RequisitionDraftLineSerializersRequisitionItemDetailDetailResponseRead =
  {
    data: RequisitionItemDetailRead;
  };
export type PatchedDraftLinePatchInput = {
  description?: string;
  quantity?: number;
  unit_price?: Money;
  notes?: string;
  purpose?: string | null;
  priority_id?: number | null;
  unit?: string | null;
};
export type RequisitionDraftLineDeletedEmptyResponse = {};
export type RequisitionDraftLineDeletedEmptyResponseRead = {
  data: {
    [key: string]: any;
  };
};
export type ReplaceLineInputReasonCodeEnum =
  | "out_of_stock"
  | "no_vendor"
  | "discontinued"
  | "supplier_cancelled"
  | "other";
export type ReplaceLineInput = {
  reason: string;
  /** Why the original line cannot be supplied.
    
    * `out_of_stock` - Out of stock
    * `no_vendor` - No vendor can supply it
    * `discontinued` - Discontinued
    * `supplier_cancelled` - Cancelled by the supplier or company
    * `other` - Other */
  reason_code: ReplaceLineInputReasonCodeEnum;
  /** The replacement line (a purpose is required). */
  replacement: DraftLineInput;
  /** The supplier's or company's notice and/or the replacement's quotation: documents uploaded to this requisition beforehand (supplier or company notice, change order, confirmation, quotation, invoice, contract or correction record); at least one. */
  document_ids: number[];
};
export type RequisitionDraftLineListSerializersRequisitionItemDetailListResponse =
  {
    data: RequisitionItemDetail[];
  };
export type RequisitionDraftLineListSerializersRequisitionItemDetailListResponseRead =
  {
    data: RequisitionItemDetailRead[];
  };
export type LineCellChange = {};
export type LineCellChangeRead = {
  item_id: number;
  field: ChoiceRead;
  /** Who saved it; null for an API key or a removed account. */
  actor: UserReferenceRead | null;
  changed_at: string;
  /** Set when the line was added, not edited. */
  is_creation: boolean;
};
export type LineCellChangeListSerializersLineCellChangeListResponse = {
  data: LineCellChange[];
};
export type LineCellChangeListSerializersLineCellChangeListResponseRead = {
  data: LineCellChangeRead[];
};
export type GoodsReceipt = {};
export type GoodsReceiptRead = {
  id: number;
  receipt_number: string;
  /** Receipt number within the requisition (1, 2, ...). */
  sequence: number;
  /** When the goods physically arrived. */
  received_at: string;
  /** Person who physically took delivery, if not the recording user. */
  received_by_name: string;
  carrier: string;
  delivery_note_number: string;
  notes: string;
  recorded_by: UserReferenceRead | null;
  recorded_at: string;
  is_voided: boolean;
  voided_at: string | null;
  voided_by: UserReferenceRead | null;
  void_reason: string;
  lines: GoodsReceiptLineRead[];
  document_ids: number[];
  /** SHA-256 of the printed receipt record; printed on every page of the PDF. */
  record_fingerprint: string;
  signed_record_count: number;
  record_url: string;
};
export type GoodsReceiptListSerializersGoodsReceiptListResponse = {
  data: GoodsReceipt[];
};
export type GoodsReceiptListSerializersGoodsReceiptListResponseRead = {
  data: GoodsReceiptRead[];
};
export type GoodsReceiptSerializersGoodsReceiptDetailResponse = {
  data: GoodsReceipt;
};
export type GoodsReceiptSerializersGoodsReceiptDetailResponseRead = {
  data: GoodsReceiptRead;
};
export type DiscrepancyEnum =
  | "none"
  | "substitute"
  | "spec_mismatch"
  | "damaged"
  | "wrong_item"
  | "over_delivery"
  | "other";
export type GoodsReceiptLineInput = {
  item_id: number;
  quantity_accepted: number;
  quantity_rejected?: number;
  serial_numbers?: string[];
  condition_notes?: string;
  /** How the delivered goods differ from the ordered line; the ordered line itself is not changed.
    
    * `none` - As ordered
    * `substitute` - Substitute (different brand/model)
    * `spec_mismatch` - Specification differs
    * `damaged` - Damaged
    * `wrong_item` - Wrong item
    * `over_delivery` - Delivered more than ordered
    * `other` - Other deviation */
  discrepancy?: DiscrepancyEnum;
  /** What actually arrived (brand, model, specification). Required with a deviation unless notes say it. */
  received_description?: string;
};
export type GoodsReceiptInput = {
  received_at: string;
  received_by_name?: string;
  carrier?: string;
  delivery_note_number?: string;
  notes?: string;
  lines: GoodsReceiptLineInput[];
  /** Documents uploaded to this requisition beforehand; at least one must prove delivery. */
  document_ids: number[];
};
export type RequisitionTransactionListSerializersRequisitionTransactionPagination =
  {
    count: number;
    page: number;
    page_size: number;
    next: string | null;
    previous: string | null;
  };
export type RequisitionTransactionListSerializersRequisitionTransactionPaginationMeta =
  {
    pagination: RequisitionTransactionListSerializersRequisitionTransactionPagination;
  };
export type RequisitionTransaction = {};
export type RequisitionTransactionRead = {
  id: number;
  requisition: {
    [key: string]: number | string;
  };
  transaction_type: ChoiceRead;
  total: Money;
  settled_at: string;
  /** Invoice, receipt, bank transaction, or refund reference. */
  reference: string;
  notes: string;
  created_at: string;
};
export type RequisitionTransactionListSerializersRequisitionTransactionPaginatedResponse =
  {
    meta: RequisitionTransactionListSerializersRequisitionTransactionPaginationMeta;
    data: RequisitionTransaction[];
  };
export type RequisitionTransactionListSerializersRequisitionTransactionPaginatedResponseRead =
  {
    meta: RequisitionTransactionListSerializersRequisitionTransactionPaginationMeta;
    data: RequisitionTransactionRead[];
  };
export type RequisitionTransactionSerializersRequisitionTransactionDetailResponse =
  {
    data: RequisitionTransaction;
  };
export type RequisitionTransactionSerializersRequisitionTransactionDetailResponseRead =
  {
    data: RequisitionTransactionRead;
  };
export type RequisitionTransactionWrite = {
  transaction_type: TransactionTypeEnum;
  /** In the requisition's currency. */
  total: Money;
  settled_at: string;
  /** Invoice, receipt, bank transaction, or refund reference. */
  reference?: string;
  notes?: string;
};
export type RequisitionSourcePeopleSummarySerializersUserReferenceListResponse =
  {
    data: UserReference[];
  };
export type RequisitionSourcePeopleSummarySerializersUserReferenceListResponseRead =
  {
    data: UserReferenceRead[];
  };
export type SourceUnitOption = {};
export type SourceUnitOptionRead = {
  id: number;
  name: string;
  groups: OrganisationUnitRefRead[];
};
export type RequisitionSourceUnitOptionsSerializersSourceUnitOptionListResponse =
  {
    data: SourceUnitOption[];
  };
export type RequisitionSourceUnitOptionsSerializersSourceUnitOptionListResponseRead =
  {
    data: SourceUnitOptionRead[];
  };
export type RequisitionRegisterSummary = {};
export type RequisitionStatusCount = {};
export type RequisitionStatusCountRead = {
  status: ChoiceRead;
  count: number;
};
export type CurrencyAmount = {};
export type CurrencyAmountRead = {
  amount: string;
  currency: string;
};
export type RequisitionRegisterSummaryRead = {
  total_count: number;
  status_counts: RequisitionStatusCountRead[];
  overdue_count: number;
  awaiting_delivery_count: number;
  supplier_count: number;
  line_count: number;
  /** Agreed total, else the sum of the lines; cancelled excluded. */
  estimated_totals: CurrencyAmountRead[];
};
export type RequisitionRegisterSummarySerializersRequisitionRegisterSummaryDetailResponse =
  {
    data: RequisitionRegisterSummary;
  };
export type RequisitionRegisterSummarySerializersRequisitionRegisterSummaryDetailResponseRead =
  {
    data: RequisitionRegisterSummaryRead;
  };
export type BenchMappingPage = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type BenchMappingSummary = {
  /** Benches matching the filters (state not applied). */
  benches: number;
  fully_mapped: number;
  needs_equipment: number;
  needs_placement: number;
  /** Units placed on those benches. */
  equipment: number;
};
export type BenchMappingListMeta = {
  pagination: BenchMappingPage;
  summary: BenchMappingSummary;
};
export type BenchMappingListResponse = {
  data: ResourceMappingData;
  meta: BenchMappingListMeta;
};
export type BenchMappingListResponseRead = {
  data: ResourceMappingDataRead;
  meta: BenchMappingListMeta;
};
export type ResourceLookupMatch = {};
export type ResourceLookupMatchRead = {
  /** room, station, bench, equipment or license. */
  type: LabsChoiceReferenceRead;
  /** How q matched, best first: uid_exact, sku_exact, label_exact (equipment LOG label), name_exact, prefix, contains. */
  match: LabsChoiceReferenceRead;
  resource: LabsUidNamedReferenceRead;
  sku: string;
  /** Where it is, or its product; empty when unknown. */
  context: string;
};
export type ResourceLookupSerializersResourceLookupMatchListResponse = {
  data: ResourceLookupMatch[];
};
export type ResourceLookupSerializersResourceLookupMatchListResponseRead = {
  data: ResourceLookupMatchRead[];
};
export type ResourceAuditListByUidSerializersResourceAuditItemPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type ResourceAuditListByUidSerializersResourceAuditItemPaginationMeta = {
  pagination: ResourceAuditListByUidSerializersResourceAuditItemPagination;
};
export type ResourceAuditListByUidSerializersResourceAuditItemPaginatedResponse =
  {
    meta: ResourceAuditListByUidSerializersResourceAuditItemPaginationMeta;
    data: ResourceAuditItem[];
  };
export type ResourceAuditListByUidSerializersResourceAuditItemPaginatedResponseRead =
  {
    meta: ResourceAuditListByUidSerializersResourceAuditItemPaginationMeta;
    data: ResourceAuditItemRead[];
  };
export type ResourceAuditItemByUidSerializersResourceAuditItemDetailResponse = {
  data: ResourceAuditItem;
};
export type ResourceAuditItemByUidSerializersResourceAuditItemDetailResponseRead =
  {
    data: ResourceAuditItemRead;
  };
export type RecordResourceAuditRequest = {
  result: ResourceAuditResultEnum;
  remarks?: string;
  audited_at?: string | null;
};
export type RoomListSerializersRoomPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type RoomListSerializersRoomPaginationMeta = {
  pagination: RoomListSerializersRoomPagination;
};
export type Room = {};
export type RoomRead = {
  id: number;
  uid: string;
  sku: string;
  name: string;
  /** Position within the parent location, e.g. R1C1 or U12. */
  label: string | null;
  department: LabsNamedReferenceRead | null;
  group: LabsNamedReferenceRead | null;
  owner: UserReferenceRead | null;
  remark: string;
  image_url: string | null;
  /** Most recent audit (date and result); null when the resource has never been audited. */
  last_audit: ResourceLastAuditRead | null;
  map_url: string;
  length_m: string | null;
  width_m: string | null;
  area_m2: string | null;
  country: LabsNamedReferenceRead | null;
  city: LabsNamedReferenceRead | null;
  building: LabsNamedReferenceRead | null;
  floor: string;
  layout_rows: number | null;
  layout_columns: number | null;
  slot_capacity: number | null;
  usable_height_m: string | null;
  /** Rated distributed floor load in kN/m². */
  floor_load_kn_m2: string | null;
  /** Walls with door and window openings, and columns, in mm (see rooms/geometry.py). {} = not recorded. */
  geometry: any;
  /** Raised-floor tiles that are not plain solid tiles (see rooms/geometry.py). {} = not recorded. */
  floor_tiles: any;
  coordinate_unit: string;
  floor_plan_revision: string;
  floor_plan_url: string;
  lifecycle_status: LabsChoiceReferenceRead;
  access_policy: LabsChoiceReferenceRead;
  condition: LabsChoiceReferenceRead;
  availability: LabsAvailabilityRead;
  activity_status: LabsChoiceReferenceRead;
  max_occupancy: number | null;
  power_capacity_w: number | null;
  cooling_capacity_w: number | null;
  network_port_capacity: number | null;
  utilities: any;
  location_path: string;
  created_at: string;
  updated_at: string;
};
export type RoomListSerializersRoomPaginatedResponse = {
  meta: RoomListSerializersRoomPaginationMeta;
  data: Room[];
};
export type RoomListSerializersRoomPaginatedResponseRead = {
  meta: RoomListSerializersRoomPaginationMeta;
  data: RoomRead[];
};
export type RoomCreateSerializersRoomDetailResponse = {
  data: Room;
};
export type RoomCreateSerializersRoomDetailResponseRead = {
  data: RoomRead;
};
export type RoomCreate = {
  sku: string;
  name?: string;
  /** Position within the parent location, e.g. R1C1 or U12. */
  label?: string | null;
  department_id?: number | null;
  group_id?: number | null;
  owner_id?: number | null;
  remark?: string;
  map_url?: string;
  length_m?: string | null;
  width_m?: string | null;
  country_id?: number | null;
  city_id?: number | null;
  building_id?: number | null;
  floor?: string;
  layout_rows?: number | null;
  layout_columns?: number | null;
  usable_height_m?: string | null;
  /** Rated distributed floor load in kN/m². */
  floor_load_kn_m2?: string | null;
  /** Walls with door and window openings, and columns, in mm (see rooms/geometry.py). {} = not recorded. */
  geometry?: any;
  /** Raised-floor tiles that are not plain solid tiles (see rooms/geometry.py). {} = not recorded. */
  floor_tiles?: any;
  floor_plan_revision?: string;
  floor_plan_url?: string;
  max_occupancy?: number | null;
  power_capacity_w?: number | null;
  cooling_capacity_w?: number | null;
  network_port_capacity?: number | null;
  utilities?: {
    [key: string]: any;
  };
};
export type RoomDetailSerializersRoomDetailResponse = {
  data: Room;
};
export type RoomDetailSerializersRoomDetailResponseRead = {
  data: RoomRead;
};
export type RoomReplaceSerializersRoomDetailResponse = {
  data: Room;
};
export type RoomReplaceSerializersRoomDetailResponseRead = {
  data: RoomRead;
};
export type RoomUpdate = {
  sku: string;
  name?: string;
  /** Position within the parent location, e.g. R1C1 or U12. */
  label?: string | null;
  department_id?: number | null;
  group_id?: number | null;
  owner_id?: number | null;
  remark?: string;
  map_url?: string;
  length_m?: string | null;
  width_m?: string | null;
  country_id?: number | null;
  city_id?: number | null;
  building_id?: number | null;
  floor?: string;
  layout_rows?: number | null;
  layout_columns?: number | null;
  usable_height_m?: string | null;
  /** Rated distributed floor load in kN/m². */
  floor_load_kn_m2?: string | null;
  /** Walls with door and window openings, and columns, in mm (see rooms/geometry.py). {} = not recorded. */
  geometry?: any;
  /** Raised-floor tiles that are not plain solid tiles (see rooms/geometry.py). {} = not recorded. */
  floor_tiles?: any;
  floor_plan_revision?: string;
  floor_plan_url?: string;
  max_occupancy?: number | null;
  power_capacity_w?: number | null;
  cooling_capacity_w?: number | null;
  network_port_capacity?: number | null;
  utilities?: {
    [key: string]: any;
  };
};
export type RoomUpdateSerializersRoomDetailResponse = {
  data: Room;
};
export type RoomUpdateSerializersRoomDetailResponseRead = {
  data: RoomRead;
};
export type PatchedRoomUpdate = {
  sku?: string;
  name?: string;
  /** Position within the parent location, e.g. R1C1 or U12. */
  label?: string | null;
  department_id?: number | null;
  group_id?: number | null;
  owner_id?: number | null;
  remark?: string;
  map_url?: string;
  length_m?: string | null;
  width_m?: string | null;
  country_id?: number | null;
  city_id?: number | null;
  building_id?: number | null;
  floor?: string;
  layout_rows?: number | null;
  layout_columns?: number | null;
  usable_height_m?: string | null;
  /** Rated distributed floor load in kN/m². */
  floor_load_kn_m2?: string | null;
  /** Walls with door and window openings, and columns, in mm (see rooms/geometry.py). {} = not recorded. */
  geometry?: any;
  /** Raised-floor tiles that are not plain solid tiles (see rooms/geometry.py). {} = not recorded. */
  floor_tiles?: any;
  floor_plan_revision?: string;
  floor_plan_url?: string;
  max_occupancy?: number | null;
  power_capacity_w?: number | null;
  cooling_capacity_w?: number | null;
  network_port_capacity?: number | null;
  utilities?: {
    [key: string]: any;
  };
};
export type RoomLifecycleChangeSerializersRoomDetailResponse = {
  data: Room;
};
export type RoomLifecycleChangeSerializersRoomDetailResponseRead = {
  data: RoomRead;
};
export type AccessPolicyEnum = "open" | "restricted";
export type RoomLifecycleWrite = {
  lifecycle_status?: LifecycleStatusEnum;
  access_policy?: AccessPolicyEnum;
  metadata?: {
    [key: string]: any;
  };
};
export type RoomForceDeleteResult = {};
export type RoomForceDeleteReleased = {};
export type RoomForceDeleteReleasedRead = {
  stations: number;
  equipment: number;
};
export type RoomForceDeleteResultRead = {
  id: number;
  released: RoomForceDeleteReleasedRead;
};
export type RoomForceDeletedSerializersRoomForceDeleteResultDetailResponse = {
  data: RoomForceDeleteResult;
};
export type RoomForceDeletedSerializersRoomForceDeleteResultDetailResponseRead =
  {
    data: RoomForceDeleteResultRead;
  };
export type RoomForceDelete = {
  /** Operator reason for force-deleting this room and detaching its stations. */
  reason: string;
  /** Must be true to confirm force deletion. */
  confirm: boolean;
};
export type RoomSlotGenerateSerializersRoomSlotPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type RoomSlotGenerateSerializersRoomSlotPaginationMeta = {
  pagination: RoomSlotGenerateSerializersRoomSlotPagination;
};
export type RoomSlot = {};
export type RoomSlotRead = {
  id: number;
  room_id: number;
  row_index: number;
  col_index: number;
  slot_code: string;
  slot_type: ChoiceRead;
  service_status: LabsChoiceReferenceRead;
  is_occupied: boolean;
  /** Slot centre from the room's back-left corner, across the room's width (mm). */
  x_mm: number | null;
  /** Slot centre from the room's back-left corner, along the room's length (mm). */
  y_mm: number | null;
  width_mm: number | null;
  depth_mm: number | null;
  orientation_degrees: number;
  max_load_kg: number | null;
  power_capacity_w: number | null;
  utilities: any;
  is_accessible: boolean;
  clearance_width_mm: number | null;
  reserved_for: string;
  reserved_until_date: string | null;
  created_at: string;
  updated_at: string;
};
export type RoomSlotGenerateSerializersRoomSlotPaginatedResponse = {
  meta: RoomSlotGenerateSerializersRoomSlotPaginationMeta;
  data: RoomSlot[];
};
export type RoomSlotGenerateSerializersRoomSlotPaginatedResponseRead = {
  meta: RoomSlotGenerateSerializersRoomSlotPaginationMeta;
  data: RoomSlotRead[];
};
export type RoomSlotPlaceSerializersRoomSlotListResponse = {
  data: RoomSlot[];
};
export type RoomSlotPlaceSerializersRoomSlotListResponseRead = {
  data: RoomSlotRead[];
};
export type RoomSlotPlacement = {
  /** A slot of this room. */
  slot_id: number;
  /** Slot centre across the room's width (mm). */
  x_mm: number;
  /** Slot centre along the room's length (mm). */
  y_mm: number;
  width_mm?: number | null;
  depth_mm?: number | null;
  orientation_degrees?: number;
};
export type RoomSlotPlace = {
  slots: RoomSlotPlacement[];
};
export type DcimContainmentZoneCreateSerializersDcimContainmentZoneDetailResponse =
  {
    data: DcimContainmentZone;
  };
export type DcimContainmentZoneCreateSerializersDcimContainmentZoneDetailResponseRead =
  {
    data: DcimContainmentZoneRead;
  };
export type DcimContainmentZoneCreate = {
  code: string;
  name: string;
  zone_type: ZoneTypeEnum;
  ashrae_class?: AshraeClassEnum;
  x_mm?: number;
  y_mm?: number;
  width_mm?: number;
  depth_mm?: number;
  height_mm?: number;
  target_temp_min_c?: string;
  target_temp_max_c?: string;
  is_enclosed?: boolean;
};
export type DcimLinkCreateSerializersDcimLinkDetailResponse = {
  data: DcimLink;
};
export type DcimLinkCreateSerializersDcimLinkDetailResponseRead = {
  data: DcimLinkRead;
};
export type DcimLinkCreate = {
  label?: string;
  link_type: DcimLinkTypeEnum;
  power_feed?: PowerFeedEnum;
  pathway?: PathwayEnum;
  source_node_id?: number | null;
  source_station_id?: number | null;
  target_node_id?: number | null;
  target_station_id?: number | null;
  rated_capacity_w?: number | null;
  bandwidth_gbps?: string | null;
  source_port?: string;
  target_port?: string;
  waypoints_mm?: number[][];
};
export type DcimNodeCreateSerializersDcimNodeDetailResponse = {
  data: DcimNode;
};
export type DcimNodeCreateSerializersDcimNodeDetailResponseRead = {
  data: DcimNodeRead;
};
export type DcimNodeCreate = {
  code: string;
  name: string;
  kind: DcimNodeKindEnum;
  power_feed?: PowerFeedEnum;
  position_x_mm?: number;
  position_y_mm?: number;
  elevation_mm?: number;
  width_mm?: number;
  depth_mm?: number;
  height_mm?: number;
  orientation_degrees?: number;
  rated_power_w?: number | null;
  rated_cooling_w?: number | null;
  supply_air_temp_c?: string | null;
  airflow_cfm?: number | null;
  is_redundant?: boolean;
  metadata?: {
    [key: string]: any;
  };
  visual_model_id?: number | null;
};
export type DcimVisualModel = {
  id: number;
  sha256: string;
  rotation: number;
  surface: number;
  storage_spec?: any;
};
export type DcimVisualModelRead = {
  id: number;
  url: string;
  /** Close-up GLB, or an empty string: then use url. */
  detail_url: string;
  sha256: string;
  rotation: number;
  surface: number;
  storage_spec?: any;
};
export type PueBasisEnum = "measured" | "estimated";
export type DcimPowerSummary = {
  capacity_w: number;
  it_load_w: number;
  feed_a_load_w: number;
  feed_b_load_w: number;
  estimated_pue: number | null;
  /** Metered room feed power over metered IT load; null unless both are metered. */
  measured_pue: number | null;
  /** Which PUE the dashboard should show: measured when available, else estimated.
    
    * `measured` - measured
    * `estimated` - estimated */
  pue_basis: (PueBasisEnum | NullEnum) | null;
  /** Current power of the channels bound to the room's own feed. */
  facility_power_w: number | null;
  /** Placed stations whose load comes from a live power reading. */
  metered_station_count: number;
  redundant_station_count: number;
  unfed_station_count: number;
  spof_station_ids: number[];
};
export type DcimThermalSummary = {
  cooling_capacity_w: number;
  heat_load_w: number;
  cooling_utilization_ratio: number | null;
  ashrae_compliant_count: number;
  ashrae_excursion_count: number;
  avg_dew_point_c: number | null;
  max_inlet_temp_c: number | null;
};
export type RoomDcimTopology = {
  room_id: number;
  nodes: DcimNode[];
  /** Models of the nodes that have one. */
  visual_models?: DcimVisualModel[];
  links: DcimLink[];
  containment_zones: DcimContainmentZone[];
  power_summary: DcimPowerSummary;
  thermal_summary: DcimThermalSummary;
  can_edit: boolean;
};
export type RoomDcimTopologyRead = {
  room_id: number;
  nodes: DcimNodeRead[];
  /** Models of the nodes that have one. */
  visual_models?: DcimVisualModelRead[];
  links: DcimLinkRead[];
  containment_zones: DcimContainmentZoneRead[];
  power_summary: DcimPowerSummary;
  thermal_summary: DcimThermalSummary;
  can_edit: boolean;
};
export type RoomDcimTopologySerializersRoomDcimTopologyDetailResponse = {
  data: RoomDcimTopology;
};
export type RoomDcimTopologySerializersRoomDcimTopologyDetailResponseRead = {
  data: RoomDcimTopologyRead;
};
export type RoomDcimTopologyBootstrapSerializersRoomDcimTopologyDetailResponse =
  {
    data: RoomDcimTopology;
  };
export type RoomDcimTopologyBootstrapSerializersRoomDcimTopologyDetailResponseRead =
  {
    data: RoomDcimTopologyRead;
  };
export type BootstrapRoomTopology = {
  /** When true, replaces existing facility nodes, links, and containment zones in the room. */
  is_replace?: boolean;
};
export type RoomExpenseListSerializersExpensePagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type RoomExpenseListSerializersExpensePaginationMeta = {
  pagination: RoomExpenseListSerializersExpensePagination;
};
export type RoomExpenseListSerializersExpensePaginatedResponse = {
  meta: RoomExpenseListSerializersExpensePaginationMeta;
  data: Expense[];
};
export type RoomExpenseListSerializersExpensePaginatedResponseRead = {
  meta: RoomExpenseListSerializersExpensePaginationMeta;
  data: ExpenseRead[];
};
export type RoomExpenseSerializersExpenseDetailResponse = {
  data: Expense;
};
export type RoomExpenseSerializersExpenseDetailResponseRead = {
  data: ExpenseRead;
};
export type ExpenseWrite = {
  name: string;
  expense_type: ExpenseTypeEnum;
  supplier?: string;
  reference?: string;
  /** What the expense costs (FMT-2, FMT-7). */
  cost: Money;
  billing_period?: BillingPeriodEnum;
  start_date: string;
  end_date?: string | null;
  notes?: string;
};
export type RoomFinancialReportSerializersFinancialReportResponseDetailResponse =
  {
    data: FinancialReportResponse;
  };
export type RoomFinancialReportSerializersFinancialReportResponseDetailResponseRead =
  {
    data: FinancialReportResponseRead;
  };
export type RoomHistorySerializersRoomStatusRecordPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type RoomHistorySerializersRoomStatusRecordPaginationMeta = {
  pagination: RoomHistorySerializersRoomStatusRecordPagination;
};
export type RoomStatusRecord = {};
export type RoomStatusRecordRead = {
  id: number;
  room_id: number;
  status: LabsChoiceReferenceRead;
  metadata: any;
  actor: UserReferenceRead | null;
  created_at: string;
};
export type RoomHistorySerializersRoomStatusRecordPaginatedResponse = {
  meta: RoomHistorySerializersRoomStatusRecordPaginationMeta;
  data: RoomStatusRecord[];
};
export type RoomHistorySerializersRoomStatusRecordPaginatedResponseRead = {
  meta: RoomHistorySerializersRoomStatusRecordPaginationMeta;
  data: RoomStatusRecordRead[];
};
export type RoomObservationListSerializersRoomObservationPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type RoomObservationListSerializersRoomObservationPaginationMeta = {
  pagination: RoomObservationListSerializersRoomObservationPagination;
};
export type RoomObservation = {};
export type RoomObservationRead = {
  id: number;
  room_id: number;
  observed_at: string;
  source: string;
  temperature_c: string | null;
  humidity_percent: string | null;
  power_usage_w: number | null;
  created_at: string;
};
export type RoomObservationListSerializersRoomObservationPaginatedResponse = {
  meta: RoomObservationListSerializersRoomObservationPaginationMeta;
  data: RoomObservation[];
};
export type RoomObservationListSerializersRoomObservationPaginatedResponseRead =
  {
    meta: RoomObservationListSerializersRoomObservationPaginationMeta;
    data: RoomObservationRead[];
  };
export type RoomObservationCreateSerializersRoomObservationDetailResponse = {
  data: RoomObservation;
};
export type RoomObservationCreateSerializersRoomObservationDetailResponseRead =
  {
    data: RoomObservationRead;
  };
export type RoomObservationWrite = {
  observed_at: string;
  source: string;
  temperature_c?: string | null;
  humidity_percent?: string | null;
  power_usage_w?: number | null;
};
export type PlacementSummary = {
  error_count: number;
  warning_count: number;
  info_count: number;
};
export type PlacementFinding = {
  /** outside_room, overlap, front_clearance, rear_clearance, narrow_cold_aisle, intake_faces_exhaust, intake_in_hot_aisle, exhaust_into_cold_aisle, electrical_working_space, off_grid_rotation, unmeasured, rack_without_units or rack_model_not_rack. */
  code: string;
  message: string;
  related_station_id: number | null;
  related_node_code: string | null;
};
export type PlacementFindingRead = {
  /** outside_room, overlap, front_clearance, rear_clearance, narrow_cold_aisle, intake_faces_exhaust, intake_in_hot_aisle, exhaust_into_cold_aisle, electrical_working_space, off_grid_rotation, unmeasured, rack_without_units or rack_model_not_rack. */
  code: string;
  severity: ChoiceRead;
  message: string;
  related_station_id: number | null;
  related_node_code: string | null;
};
export type PlacedStationReview = {
  station_id: number;
  name: string;
  slot_id: number;
  slot_code: string;
  /** Racks (stations with rack units) also get the airflow rules. */
  is_rack: boolean;
  /** TIA-606 style floor-grid location: the 600 mm tile under the footprint's back-left corner, columns lettered from AA, rows numbered from 01. Null when the slot has no coordinates. */
  grid_location: string | null;
  orientation_degrees: number | null;
  /** The station and slot record no size; a 600 x 1200 mm cabinet was assumed. */
  is_footprint_assumed: boolean;
  /** Clear floor in front, to the nearest obstacle or wall. */
  front_clearance_mm: number | null;
  /** Clear floor behind, to the nearest obstacle or wall. */
  rear_clearance_mm: number | null;
  findings: PlacementFinding[];
};
export type PlacedStationReviewRead = {
  station_id: number;
  name: string;
  slot_id: number;
  slot_code: string;
  /** Racks (stations with rack units) also get the airflow rules. */
  is_rack: boolean;
  /** TIA-606 style floor-grid location: the 600 mm tile under the footprint's back-left corner, columns lettered from AA, rows numbered from 01. Null when the slot has no coordinates. */
  grid_location: string | null;
  orientation_degrees: number | null;
  /** The station and slot record no size; a 600 x 1200 mm cabinet was assumed. */
  is_footprint_assumed: boolean;
  /** Clear floor in front, to the nearest obstacle or wall. */
  front_clearance_mm: number | null;
  /** Clear floor behind, to the nearest obstacle or wall. */
  rear_clearance_mm: number | null;
  findings: PlacementFindingRead[];
};
export type RoomPlacementReview = {
  room_id: number;
  /** Floor-tile pitch of the grid locations. */
  tile_mm: number;
  /** The room has a width and length, so walls were checked. */
  is_room_measured: boolean;
  preview_station_id: number | null;
  summary: PlacementSummary;
  stations: PlacedStationReview[];
};
export type RoomPlacementReviewRead = {
  room_id: number;
  /** Floor-tile pitch of the grid locations. */
  tile_mm: number;
  /** The room has a width and length, so walls were checked. */
  is_room_measured: boolean;
  preview_station_id: number | null;
  summary: PlacementSummary;
  stations: PlacedStationReviewRead[];
};
export type RoomPlacementReviewSerializersRoomPlacementReviewDetailResponse = {
  data: RoomPlacementReview;
};
export type RoomPlacementReviewSerializersRoomPlacementReviewDetailResponseRead =
  {
    data: RoomPlacementReviewRead;
  };
export type RoomSlotListSerializersRoomSlotPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type RoomSlotListSerializersRoomSlotPaginationMeta = {
  pagination: RoomSlotListSerializersRoomSlotPagination;
};
export type RoomSlotListSerializersRoomSlotPaginatedResponse = {
  meta: RoomSlotListSerializersRoomSlotPaginationMeta;
  data: RoomSlot[];
};
export type RoomSlotListSerializersRoomSlotPaginatedResponseRead = {
  meta: RoomSlotListSerializersRoomSlotPaginationMeta;
  data: RoomSlotRead[];
};
export type RoomSlotReleaseSerializersRoomSlotDetailResponse = {
  data: RoomSlot;
};
export type RoomSlotReleaseSerializersRoomSlotDetailResponseRead = {
  data: RoomSlotRead;
};
export type RoomSlotReserveSerializersRoomSlotDetailResponse = {
  data: RoomSlot;
};
export type RoomSlotReserveSerializersRoomSlotDetailResponseRead = {
  data: RoomSlotRead;
};
export type RoomSlotReserve = {
  /** Who holds the slot: a team, project or ticket, e.g. "GPU cluster phase 2". */
  reserved_for: string;
  /** Last day of the reservation; omit for an open-ended hold. */
  reserved_until_date?: string | null;
};
export type RoomFiltersFilteringFilterMetadataDetailResponse = {
  data: FilterMetadata;
};
export type RoomStatusSummary = {
  total_count: number;
  /** Resources without a recorded status or with an unrecognized status. */
  unknown_status_count: number;
  /** All code-defined states, including zero counts. Values are extensible. */
  statuses: SummaryStatusCount[];
};
export type RoomStatusSummaryDataSerializersRoomStatusSummaryDetailResponse = {
  data: RoomStatusSummary;
};
export type ServiceRecordListSerializersServiceRecordPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type ServiceRecordListSerializersServiceRecordPaginationMeta = {
  pagination: ServiceRecordListSerializersServiceRecordPagination;
};
export type LabsServiceRecord = {};
export type LabsServiceRecordResource = {};
export type LabsServiceRecordResourceRead = {
  id: number;
  name: string;
  type: DowntimeResourceTypeEnum;
};
export type LabsServiceRecordRead = {
  id: number;
  resource: LabsServiceRecordResourceRead;
  kind: LabsChoiceReferenceRead;
  performed_at: string;
  next_due_at: string | null;
  /** overdue when next_due_at has passed, due_soon when it is still ahead, null without a due date. */
  due_state: ChoiceRead | null;
  result: LabsChoiceReferenceRead;
  vendor: string;
  certificate_no: string;
  has_certificate: boolean;
  /** Authenticated download of the certificate; null when none is attached. */
  certificate_download_url: string | null;
  notes: string;
  performed_by: UserReferenceRead | null;
  created_at: string;
  updated_at: string;
};
export type ServiceRecordListSerializersServiceRecordPaginatedResponse = {
  meta: ServiceRecordListSerializersServiceRecordPaginationMeta;
  data: LabsServiceRecord[];
};
export type ServiceRecordListSerializersServiceRecordPaginatedResponseRead = {
  meta: ServiceRecordListSerializersServiceRecordPaginationMeta;
  data: LabsServiceRecordRead[];
};
export type ServiceRecordCreateSerializersServiceRecordDetailResponse = {
  data: LabsServiceRecord;
};
export type ServiceRecordCreateSerializersServiceRecordDetailResponseRead = {
  data: LabsServiceRecordRead;
};
export type ServiceRecordCreateKindEnum =
  "calibration" | "inspection" | "maintenance" | "safety_test";
export type ServiceRecordCreateResultEnum =
  "pass" | "fail" | "adjusted" | "unknown";
export type ServiceRecordCreate = {
  resource_type: DowntimeResourceTypeEnum;
  resource_id: number;
  kind: ServiceRecordCreateKindEnum;
  /** When the work was done; not in the future. */
  performed_at: string;
  result?: ServiceRecordCreateResultEnum;
  /** When it is due again. Leave empty for equipment calibrated only when needed. */
  next_due_at?: string | null;
  vendor?: string;
  certificate_no?: string;
  notes?: string;
};
export type ServiceRecordDetailSerializersServiceRecordDetailResponse = {
  data: LabsServiceRecord;
};
export type ServiceRecordDetailSerializersServiceRecordDetailResponseRead = {
  data: LabsServiceRecordRead;
};
export type ServiceRecordCertificateAttachSerializersServiceRecordDetailResponse =
  {
    data: LabsServiceRecord;
  };
export type ServiceRecordCertificateAttachSerializersServiceRecordDetailResponseRead =
  {
    data: LabsServiceRecordRead;
  };
export type ServiceRecordCertificateUpload = {
  /** Certificate or report: PDF, PNG or JPEG; at most 10 MB. */
  file: Blob;
};
export type ServiceRecordDueListSerializersServiceRecordPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type ServiceRecordDueListSerializersServiceRecordPaginationMeta = {
  pagination: ServiceRecordDueListSerializersServiceRecordPagination;
};
export type ServiceRecordDueListSerializersServiceRecordPaginatedResponse = {
  meta: ServiceRecordDueListSerializersServiceRecordPaginationMeta;
  data: LabsServiceRecord[];
};
export type ServiceRecordDueListSerializersServiceRecordPaginatedResponseRead =
  {
    meta: ServiceRecordDueListSerializersServiceRecordPaginationMeta;
    data: LabsServiceRecordRead[];
  };
export type StationTypeListSerializersStationTypePagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type StationTypeListSerializersStationTypePaginationMeta = {
  pagination: StationTypeListSerializersStationTypePagination;
};
export type StationType = {};
export type StationTypeRead = {
  id: number;
  name: string;
  /** rack, table, cabinet, shelf or generic. */
  kind: LabsChoiceReferenceRead;
  /** Rack height in units (U) copied to a new station of this type when it has none. */
  default_rack_units: number | null;
  created_at: string;
  updated_at: string;
};
export type StationTypeListSerializersStationTypePaginatedResponse = {
  meta: StationTypeListSerializersStationTypePaginationMeta;
  data: StationType[];
};
export type StationTypeListSerializersStationTypePaginatedResponseRead = {
  meta: StationTypeListSerializersStationTypePaginationMeta;
  data: StationTypeRead[];
};
export type StationTypeCreateSerializersStationTypeDetailResponse = {
  data: StationType;
};
export type StationTypeCreateSerializersStationTypeDetailResponseRead = {
  data: StationTypeRead;
};
export type StationTypeWriteKindEnum =
  "rack" | "table" | "cabinet" | "shelf" | "generic";
export type StationTypeWrite = {
  name: string;
  /** Physical kind. When omitted on create, it is read from the name (e.g. 'Rack').
    
    * `rack` - Rack
    * `table` - Table / workbench
    * `cabinet` - Cabinet
    * `shelf` - Shelving
    * `generic` - Other / unspecified */
  kind?: StationTypeWriteKindEnum;
  /** Rack height in U given to new stations of this type. Rack kind only. */
  default_rack_units?: number | null;
};
export type StationTypeDetailSerializersStationTypeDetailResponse = {
  data: StationType;
};
export type StationTypeDetailSerializersStationTypeDetailResponseRead = {
  data: StationTypeRead;
};
export type StationTypeUpdateSerializersStationTypeDetailResponse = {
  data: StationType;
};
export type StationTypeUpdateSerializersStationTypeDetailResponseRead = {
  data: StationTypeRead;
};
export type PatchedStationTypeWrite = {
  name?: string;
  /** Physical kind. When omitted on create, it is read from the name (e.g. 'Rack').
    
    * `rack` - Rack
    * `table` - Table / workbench
    * `cabinet` - Cabinet
    * `shelf` - Shelving
    * `generic` - Other / unspecified */
  kind?: StationTypeWriteKindEnum;
  /** Rack height in U given to new stations of this type. Rack kind only. */
  default_rack_units?: number | null;
};
export type StationListSerializersStationPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type StationListSerializersStationPaginationMeta = {
  pagination: StationListSerializersStationPagination;
};
export type Station = {};
export type LabsCoordinate3D = {};
export type LabsCoordinate3DRead = {
  x: number;
  y: number;
  z: number;
};
export type StationRead = {
  id: number;
  uid: string;
  sku: string;
  name: string;
  department: LabsNamedReferenceRead | null;
  group: LabsNamedReferenceRead | null;
  owner: UserReferenceRead | null;
  remark: string;
  /** Position within the parent location, e.g. R1C1 or U12. */
  label: string | null;
  type: LabsNamedReferenceRead | null;
  /** Physical kind from the station type (rack, table, cabinet, shelf, generic); null without a type. */
  kind: LabsChoiceReferenceRead | null;
  room: LabsUidNamedReferenceRead | null;
  slot: LabsNamedReferenceRead | null;
  position: LabsCoordinate3DRead | null;
  height_mm: number | null;
  width_mm: number | null;
  depth_mm: number | null;
  orientation_degrees: number;
  max_load_kg: number | null;
  bench_capacity: number | null;
  /** Usable rack height in units (U) for rack stations, e.g. 42. Empty for non-rack stations. */
  rack_units: number | null;
  max_concurrent_users: number | null;
  usable_surface_mm2: number | null;
  power_capacity_w: number | null;
  power_reserved_w: number;
  cooling_capacity_w: number | null;
  network_port_capacity: number | null;
  utilities: any;
  lifecycle_status: LabsChoiceReferenceRead;
  access_policy: LabsChoiceReferenceRead;
  condition: LabsChoiceReferenceRead;
  availability: LabsAvailabilityRead;
  activity_status: LabsChoiceReferenceRead;
  safety_classification: string;
  image_url: string | null;
  /** Most recent audit (date and result); null when the resource has never been audited. */
  last_audit: ResourceLastAuditRead | null;
  active_bench_count: number;
  allocated_power_w: number;
  available_power_w: number | null;
  available_slot_count: number;
  location_path: string;
  slot_count: number;
  slots_url: string;
  created_at: string;
  updated_at: string;
};
export type StationListSerializersStationPaginatedResponse = {
  meta: StationListSerializersStationPaginationMeta;
  data: Station[];
};
export type StationListSerializersStationPaginatedResponseRead = {
  meta: StationListSerializersStationPaginationMeta;
  data: StationRead[];
};
export type StationCreateSerializersStationDetailResponse = {
  data: Station;
};
export type StationCreateSerializersStationDetailResponseRead = {
  data: StationRead;
};
export type StationCreate = {
  sku: string;
  name?: string;
  department_id?: number | null;
  group_id?: number | null;
  owner_id?: number | null;
  remark?: string;
  /** Position within the parent location, e.g. R1C1 or U12. */
  label?: string | null;
  type_id?: number | null;
  room_id?: number | null;
  slot_id?: number | null;
  position?: any | null;
  height_mm?: number | null;
  width_mm?: number | null;
  depth_mm?: number | null;
  orientation_degrees?: number;
  max_load_kg?: number | null;
  bench_capacity?: number | null;
  /** Usable rack height in units (U) for rack stations, e.g. 42. Empty for non-rack stations. */
  rack_units?: number | null;
  max_concurrent_users?: number | null;
  usable_surface_mm2?: number | null;
  power_capacity_w?: number | null;
  power_reserved_w?: number;
  cooling_capacity_w?: number | null;
  network_port_capacity?: number | null;
  utilities?: {
    [key: string]: any;
  };
  safety_classification?: string;
};
export type StationDetailSerializersStationDetailResponse = {
  data: Station;
};
export type StationDetailSerializersStationDetailResponseRead = {
  data: StationRead;
};
export type StationReplaceSerializersStationDetailResponse = {
  data: Station;
};
export type StationReplaceSerializersStationDetailResponseRead = {
  data: StationRead;
};
export type StationUpdate = {
  sku: string;
  name?: string;
  department_id?: number | null;
  group_id?: number | null;
  owner_id?: number | null;
  remark?: string;
  /** Position within the parent location, e.g. R1C1 or U12. */
  label?: string | null;
  type_id?: number | null;
  room_id?: number | null;
  slot_id?: number | null;
  position?: any | null;
  height_mm?: number | null;
  width_mm?: number | null;
  depth_mm?: number | null;
  orientation_degrees?: number;
  max_load_kg?: number | null;
  bench_capacity?: number | null;
  /** Usable rack height in units (U) for rack stations, e.g. 42. Empty for non-rack stations. */
  rack_units?: number | null;
  max_concurrent_users?: number | null;
  usable_surface_mm2?: number | null;
  power_capacity_w?: number | null;
  power_reserved_w?: number;
  cooling_capacity_w?: number | null;
  network_port_capacity?: number | null;
  utilities?: {
    [key: string]: any;
  };
  safety_classification?: string;
};
export type StationUpdateSerializersStationDetailResponse = {
  data: Station;
};
export type StationUpdateSerializersStationDetailResponseRead = {
  data: StationRead;
};
export type PatchedStationUpdate = {
  sku?: string;
  name?: string;
  department_id?: number | null;
  group_id?: number | null;
  owner_id?: number | null;
  remark?: string;
  /** Position within the parent location, e.g. R1C1 or U12. */
  label?: string | null;
  type_id?: number | null;
  room_id?: number | null;
  slot_id?: number | null;
  position?: any | null;
  height_mm?: number | null;
  width_mm?: number | null;
  depth_mm?: number | null;
  orientation_degrees?: number;
  max_load_kg?: number | null;
  bench_capacity?: number | null;
  /** Usable rack height in units (U) for rack stations, e.g. 42. Empty for non-rack stations. */
  rack_units?: number | null;
  max_concurrent_users?: number | null;
  usable_surface_mm2?: number | null;
  power_capacity_w?: number | null;
  power_reserved_w?: number;
  cooling_capacity_w?: number | null;
  network_port_capacity?: number | null;
  utilities?: {
    [key: string]: any;
  };
  safety_classification?: string;
};
export type StationLifecycleChangeSerializersStationDetailResponse = {
  data: Station;
};
export type StationLifecycleChangeSerializersStationDetailResponseRead = {
  data: StationRead;
};
export type StationLifecycleWrite = {
  lifecycle_status?: LifecycleStatusEnum;
  access_policy?: AccessPolicyEnum;
  metadata?: {
    [key: string]: any;
  };
};
export type StationForceDeleteResult = {};
export type StationForceDeleteReleased = {};
export type StationForceDeleteReleasedRead = {
  benches: number;
  equipment: number;
};
export type StationForceDeleteResultRead = {
  id: number;
  released: StationForceDeleteReleasedRead;
};
export type StationForceDeletedSerializersStationForceDeleteResultDetailResponse =
  {
    data: StationForceDeleteResult;
  };
export type StationForceDeletedSerializersStationForceDeleteResultDetailResponseRead =
  {
    data: StationForceDeleteResultRead;
  };
export type StationForceDelete = {
  /** Operator reason for force-deleting this station and detaching its benches. */
  reason: string;
  /** Must be true to confirm force deletion. */
  confirm: boolean;
};
export type StationPlaceActionSerializersStationDetailResponse = {
  data: Station;
};
export type StationPlaceActionSerializersStationDetailResponseRead = {
  data: StationRead;
};
export type StationPlacement = {
  room_id?: number | null;
  slot_id?: number | null;
  power_reserved_w?: string;
  position?: any | null;
  orientation_degrees?: number;
};
export type StationPlacementSerializersStationDetailResponse = {
  data: Station;
};
export type StationPlacementSerializersStationDetailResponseRead = {
  data: StationRead;
};
export type PatchedStationPlacement = {
  room_id?: number | null;
  slot_id?: number | null;
  power_reserved_w?: string;
  position?: any | null;
  orientation_degrees?: number;
};
export type StationHistorySerializersStationStatusRecordPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type StationHistorySerializersStationStatusRecordPaginationMeta = {
  pagination: StationHistorySerializersStationStatusRecordPagination;
};
export type StationStatusRecord = {};
export type StationStatusRecordRead = {
  id: number;
  station_id: number;
  status: LabsChoiceReferenceRead;
  metadata: any;
  actor: UserReferenceRead | null;
  created_at: string;
};
export type StationHistorySerializersStationStatusRecordPaginatedResponse = {
  meta: StationHistorySerializersStationStatusRecordPaginationMeta;
  data: StationStatusRecord[];
};
export type StationHistorySerializersStationStatusRecordPaginatedResponseRead =
  {
    meta: StationHistorySerializersStationStatusRecordPaginationMeta;
    data: StationStatusRecordRead[];
  };
export type StationSlotListSerializersStationSlotPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type StationSlotListSerializersStationSlotPaginationMeta = {
  pagination: StationSlotListSerializersStationSlotPagination;
};
export type StationSlot = {};
export type StationSlotRead = {
  id: number;
  station_id: number;
  position_index: number;
  slot_code: string;
  label: string;
  service_status: LabsChoiceReferenceRead;
  width_mm: number | null;
  depth_mm: number | null;
  height_mm: number | null;
  max_load_kg: number | null;
  power_capacity_w: number | null;
  network_port_count: number | null;
  utilities: any;
  compatible_bench_types: number[];
  is_occupied: boolean;
  created_at: string;
  updated_at: string;
};
export type StationSlotListSerializersStationSlotPaginatedResponse = {
  meta: StationSlotListSerializersStationSlotPaginationMeta;
  data: StationSlot[];
};
export type StationSlotListSerializersStationSlotPaginatedResponseRead = {
  meta: StationSlotListSerializersStationSlotPaginationMeta;
  data: StationSlotRead[];
};
export type StationSlotCreateSerializersStationSlotDetailResponse = {
  data: StationSlot;
};
export type StationSlotCreateSerializersStationSlotDetailResponseRead = {
  data: StationSlotRead;
};
export type StationSlotStatusEnum = "in_service" | "out_of_service" | "retired";
export type StationSlotCreate = {
  position_index: number;
  slot_code: string;
  label?: string;
  service_status?: StationSlotStatusEnum;
  width_mm?: number | null;
  depth_mm?: number | null;
  height_mm?: number | null;
  max_load_kg?: number | null;
  power_capacity_w?: number | null;
  network_port_count?: number | null;
  utilities?: {
    [key: string]: any;
  };
  compatible_bench_types?: number[];
};
export type StationSlotDetailSerializersStationSlotDetailResponse = {
  data: StationSlot;
};
export type StationSlotDetailSerializersStationSlotDetailResponseRead = {
  data: StationSlotRead;
};
export type StationSlotReplaceSerializersStationSlotDetailResponse = {
  data: StationSlot;
};
export type StationSlotReplaceSerializersStationSlotDetailResponseRead = {
  data: StationSlotRead;
};
export type StationSlotUpdate = {
  position_index?: number;
  slot_code?: string;
  label?: string;
  service_status?: StationSlotStatusEnum;
  width_mm?: number | null;
  depth_mm?: number | null;
  height_mm?: number | null;
  max_load_kg?: number | null;
  power_capacity_w?: number | null;
  network_port_count?: number | null;
  utilities?: {
    [key: string]: any;
  };
  compatible_bench_types?: number[];
};
export type StationSlotUpdateSerializersStationSlotDetailResponse = {
  data: StationSlot;
};
export type StationSlotUpdateSerializersStationSlotDetailResponseRead = {
  data: StationSlotRead;
};
export type PatchedStationSlotUpdate = {
  position_index?: number;
  slot_code?: string;
  label?: string;
  service_status?: StationSlotStatusEnum;
  width_mm?: number | null;
  depth_mm?: number | null;
  height_mm?: number | null;
  max_load_kg?: number | null;
  power_capacity_w?: number | null;
  network_port_count?: number | null;
  utilities?: {
    [key: string]: any;
  };
  compatible_bench_types?: number[];
};
export type StorageCompartment = {
  id: string;
  width_mm: number;
  depth_mm: number;
  height_mm: number;
  attach_to_node: string | null;
  surface_origin_m: number[];
  door_nodes: string[];
  holds?: string;
  mount_model?: string;
  label: string;
};
export type StorageCompartmentRead = {
  id: string;
  kind: ChoiceRead;
  width_mm: number;
  depth_mm: number;
  height_mm: number;
  attach_to_node: string | null;
  surface_origin_m: number[];
  door_nodes: string[];
  holds?: string;
  mount_model?: string;
  label: string;
};
export type StorageActuator = {
  node: string;
  /** Local motion axis: x, y, or z. */
  axis: string;
  travel_m?: number;
  compartment_id?: string | null;
  open_angle_deg?: number;
  covers_compartments?: string[];
};
export type StorageActuatorRead = {
  node: string;
  kind: ChoiceRead;
  /** Local motion axis: x, y, or z. */
  axis: string;
  travel_m?: number;
  compartment_id?: string | null;
  open_angle_deg?: number;
  covers_compartments?: string[];
};
export type StorageLayoutPosition = {
  x_mm: number;
  y_mm: number;
  rotation_deg: number;
};
export type StorageLayoutFootprint = {
  width: number;
  depth: number;
};
export type StorageLayoutItem = {
  equipment_id: number;
  assignment_id: number;
  compartment_id: string | null;
  position: StorageLayoutPosition | null;
  sku: string;
  name: string;
  category: string | null;
  visual_model_id: number | null;
  footprint_mm: StorageLayoutFootprint;
  height_mm: number | null;
  is_out_of_bounds: boolean;
};
export type StorageLayoutItemRead = {
  equipment_id: number;
  assignment_id: number;
  compartment_id: string | null;
  position: StorageLayoutPosition | null;
  sku: string;
  name: string;
  category: string | null;
  visual_model_id: number | null;
  footprint_mm: StorageLayoutFootprint;
  height_mm: number | null;
  dimensions_source: ChoiceRead;
  is_out_of_bounds: boolean;
};
export type StorageVisualModel = {
  id: number;
  sha256: string;
  rotation: number;
  surface: number;
  storage_spec?: any;
};
export type StorageVisualModelRead = {
  id: number;
  url: string;
  /** Close-up GLB with smoother curves, or an empty string: then use url for close-ups too. */
  detail_url: string;
  sha256: string;
  rotation: number;
  surface: number;
  storage_spec?: any;
};
export type StorageLayoutWarning = {
  code: string;
  equipment_ids: number[];
};
export type StorageLayoutActor = {
  id: number;
  name: string;
};
export type StationStorageLayout = {
  station_id: number;
  version: number;
  revision: string;
  visual_model_id: number | null;
  compartments: StorageCompartment[];
  actuators: StorageActuator[];
  items: StorageLayoutItem[];
  visual_models?: StorageVisualModel[];
  warnings: StorageLayoutWarning[];
  updated_at: string | null;
  updated_by: StorageLayoutActor | null;
  can_edit: boolean;
};
export type StationStorageLayoutRead = {
  station_id: number;
  version: number;
  revision: string;
  visual_model_id: number | null;
  spec_source: ChoiceRead;
  compartments: StorageCompartmentRead[];
  actuators: StorageActuatorRead[];
  items: StorageLayoutItemRead[];
  visual_models?: StorageVisualModelRead[];
  warnings: StorageLayoutWarning[];
  updated_at: string | null;
  updated_by: StorageLayoutActor | null;
  can_edit: boolean;
};
export type StationStorageLayoutReadStorageLayoutStationStorageLayoutDetailResponse =
  {
    data: StationStorageLayout;
  };
export type StationStorageLayoutReadStorageLayoutStationStorageLayoutDetailResponseRead =
  {
    data: StationStorageLayoutRead;
  };
export type StationStorageLayoutSaveStorageLayoutStationStorageLayoutDetailResponse =
  {
    data: StationStorageLayout;
  };
export type StationStorageLayoutSaveStorageLayoutStationStorageLayoutDetailResponseRead =
  {
    data: StationStorageLayoutRead;
  };
export type StorageLayoutPlacement = {
  equipment_id: number;
  assignment_id: number;
  compartment_id: string | null;
  position: StorageLayoutPosition | null;
};
export type StorageLayoutWrite = {
  version: number;
  revision: string;
  items: StorageLayoutPlacement[];
};
export type StationFiltersFilteringFilterMetadataDetailResponse = {
  data: FilterMetadata;
};
export type StationReferenceData = {};
export type LabsStationRoomReference = {};
export type LabsStationRoomReferenceRead = {
  id: number;
  name: string;
  sku: string;
};
export type StationReferenceDataRead = {
  types: StationTypeRead[];
  bench_types: LabsNamedReferenceRead[];
  rooms: LabsStationRoomReferenceRead[];
  lifecycle_statuses: LabsChoiceReferenceRead[];
  access_policies: LabsChoiceReferenceRead[];
  /** Slot service_status values. */
  slot_statuses: LabsChoiceReferenceRead[];
};
export type StationReferenceDataSerializersStationReferenceDataDetailResponse =
  {
    data: StationReferenceData;
  };
export type StationReferenceDataSerializersStationReferenceDataDetailResponseRead =
  {
    data: StationReferenceDataRead;
  };
export type StationStatusSummary = {
  total_count: number;
  /** Resources without a recorded status or with an unrecognized status. */
  unknown_status_count: number;
  /** All code-defined states, including zero counts. Values are extensible. */
  statuses: SummaryStatusCount[];
};
export type StationStatusSummaryDataSerializersStationStatusSummaryDetailResponse =
  {
    data: StationStatusSummary;
  };
export type Channel = {};
export type InstallLocationTypeEnum =
  "room" | "station" | "bench" | "equipment";
export type TelemetryTarget = {
  id: number;
  name: string;
  type: InstallLocationTypeEnum;
};
export type TelemetryChannelMeasures = {
  target: TelemetryTarget;
  started_at: string;
};
export type ChannelRead = {
  id: number;
  label: string;
  source: LabsNamedReferenceRead;
  /** Relation `{id, name}`; `id` is the metric key. */
  metric: {
    [key: string]: any;
  };
  unit: string;
  is_enabled: boolean;
  /** Modbus unit ID (bus address). */
  unit_id: number | null;
  profile: LabsNamedReferenceRead | null;
  measures: TelemetryChannelMeasures | null;
  field_device: LabsNamedReferenceRead | null;
  created_at: string;
  updated_at: string;
};
export type TelemetryChannelDetailSerializersChannelDetailResponse = {
  data: Channel;
};
export type TelemetryChannelDetailSerializersChannelDetailResponseRead = {
  data: ChannelRead;
};
export type TelemetryChannelUpdateSerializersChannelDetailResponse = {
  data: Channel;
};
export type TelemetryChannelUpdateSerializersChannelDetailResponseRead = {
  data: ChannelRead;
};
export type PatchedChannelUpdate = {
  is_enabled?: boolean;
  field_device_equipment_id?: number | null;
  label?: string;
};
export type TelemetryChannelBindTargetSerializersChannelDetailResponse = {
  data: Channel;
};
export type TelemetryChannelBindTargetSerializersChannelDetailResponseRead = {
  data: ChannelRead;
};
export type BindTarget = {
  /** Room, station, bench or equipment.
    
    * `room` - Room
    * `station` - Station
    * `bench` - Bench
    * `equipment` - Equipment */
  target_type: InstallLocationTypeEnum;
  target_id: number;
};
export type TelemetryChannelUnbindSerializersChannelDetailResponse = {
  data: Channel;
};
export type TelemetryChannelUnbindSerializersChannelDetailResponseRead = {
  data: ChannelRead;
};
export type TelemetryDeviceProfileListSerializersDeviceProfilePagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type TelemetryDeviceProfileListSerializersDeviceProfilePaginationMeta = {
  pagination: TelemetryDeviceProfileListSerializersDeviceProfilePagination;
};
export type DeviceProfile = {};
export type DeviceProfileRead = {
  id: number;
  /** Model code, e.g. chint_ddsu666. */
  key: string;
  version: number;
  /** `key@version`, recorded on every reading. */
  reference: string;
  protocol: LabsChoiceReferenceRead;
  manufacturer: string;
  model: string;
  status: LabsChoiceReferenceRead;
  /** Per metric key, protocol-specific read instructions (validated per protocol). */
  read_map: any;
  /** Informational defaults, e.g. serial settings from the manual. */
  comm_defaults: any;
  notes: string;
  approved_at: string | null;
  channel_count: number;
  created_by: UserReferenceRead | null;
  updated_by: UserReferenceRead | null;
  created_at: string;
  updated_at: string;
};
export type TelemetryDeviceProfileListSerializersDeviceProfilePaginatedResponse =
  {
    meta: TelemetryDeviceProfileListSerializersDeviceProfilePaginationMeta;
    data: DeviceProfile[];
  };
export type TelemetryDeviceProfileListSerializersDeviceProfilePaginatedResponseRead =
  {
    meta: TelemetryDeviceProfileListSerializersDeviceProfilePaginationMeta;
    data: DeviceProfileRead[];
  };
export type TelemetryDeviceProfileCreateSerializersDeviceProfileDetailResponse =
  {
    data: DeviceProfile;
  };
export type TelemetryDeviceProfileCreateSerializersDeviceProfileDetailResponseRead =
  {
    data: DeviceProfileRead;
  };
export type ProtocolEnum = "modbus";
export type DeviceProfileCreate = {
  /** Model code; an existing key gets a new version. */
  key: string;
  protocol: ProtocolEnum;
  manufacturer?: string;
  model?: string;
  /** Per metric key, how to read it (protocol-specific). */
  read_map: {
    [key: string]: {
      [key: string]: any;
    };
  };
  comm_defaults?: {
    [key: string]: any;
  };
  notes?: string;
};
export type TelemetryDeviceProfileDetailSerializersDeviceProfileDetailResponse =
  {
    data: DeviceProfile;
  };
export type TelemetryDeviceProfileDetailSerializersDeviceProfileDetailResponseRead =
  {
    data: DeviceProfileRead;
  };
export type TelemetryDeviceProfileApproveSerializersDeviceProfileDetailResponse =
  {
    data: DeviceProfile;
  };
export type TelemetryDeviceProfileApproveSerializersDeviceProfileDetailResponseRead =
  {
    data: DeviceProfileRead;
  };
export type TelemetryDeviceListSerializersDevicePagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type TelemetryDeviceListSerializersDevicePaginationMeta = {
  pagination: TelemetryDeviceListSerializersDevicePagination;
};
export type Device = {};
export type TelemetryModbusSettings = {
  network_host: string;
  port: number;
  baud_rate: number | null;
  data_bits: number | null;
  stop_bits: number | null;
  request_timeout_ms: number;
  has_shared_bus: boolean;
};
export type TelemetryModbusSettingsRead = {
  network_host: string;
  port: number;
  framing: LabsChoiceReferenceRead;
  serial_interface: LabsChoiceReferenceRead | null;
  baud_rate: number | null;
  parity: LabsChoiceReferenceRead | null;
  data_bits: number | null;
  stop_bits: number | null;
  request_timeout_ms: number;
  has_shared_bus: boolean;
};
export type DeviceRead = {
  id: number;
  role: LabsChoiceReferenceRead;
  kind: LabsChoiceReferenceRead;
  /** Source: normalized MAC or serial. Gateway: its agent_uid. */
  device_uid: string;
  state: LabsChoiceReferenceRead;
  manufacturer: string;
  model: string;
  equipment: LabsNamedReferenceRead | null;
  install_location: TelemetryTarget | null;
  room: LabsNamedReferenceRead | null;
  scope: TelemetryTarget | null;
  modbus: TelemetryModbusSettingsRead | null;
  channel_count: number;
  /** Gateways: bumped on any change to its config. */
  config_version: number;
  /** Gateways: last config version the gateway reported using. */
  config_version_applied: number | null;
  /** Gateways: how often it polls its sources (seconds); sent in its configuration. */
  poll_interval_s: number;
  /** Gateways: how often it sends readings (seconds); sent in its configuration. */
  push_interval_s: number;
  reported_by: LabsNamedReferenceRead | null;
  /** Informational address from the latest discovery report. */
  last_seen_address: string;
  first_seen_at: string | null;
  last_seen_at: string | null;
  /** online, stale, offline or unknown; derived from last_seen_at (and, for a source, from its gateway). Separate from state and from the equipment's status. */
  connectivity: LabsChoiceReferenceRead;
  /** Sources: staff asked its gateway to probe it; cleared when a probe arrives. */
  scan_requested_at: string | null;
  /** Sources: what the latest scan found (Modbus: `unit_ids` that answered). */
  last_probe: {
    [key: string]: any;
  };
  last_probe_at: string | null;
  created_at: string;
  updated_at: string;
};
export type TelemetryDeviceListSerializersDevicePaginatedResponse = {
  meta: TelemetryDeviceListSerializersDevicePaginationMeta;
  data: Device[];
};
export type TelemetryDeviceListSerializersDevicePaginatedResponseRead = {
  meta: TelemetryDeviceListSerializersDevicePaginationMeta;
  data: DeviceRead[];
};
export type DeviceDetail = {};
export type TelemetryEmbeddedChannel = {};
export type TelemetryEmbeddedChannelRead = {
  id: number;
  label: string;
  source: LabsNamedReferenceRead;
  /** Relation `{id, name}`; `id` is the metric key. */
  metric: {
    [key: string]: any;
  };
  unit: string;
  is_enabled: boolean;
  /** Modbus unit ID (bus address). */
  unit_id: number | null;
  profile: LabsNamedReferenceRead | null;
  measures: TelemetryChannelMeasures | null;
  field_device: LabsNamedReferenceRead | null;
  created_at: string;
  updated_at: string;
};
export type DeviceDetailRead = {
  id: number;
  role: LabsChoiceReferenceRead;
  kind: LabsChoiceReferenceRead;
  /** Source: normalized MAC or serial. Gateway: its agent_uid. */
  device_uid: string;
  state: LabsChoiceReferenceRead;
  manufacturer: string;
  model: string;
  equipment: LabsNamedReferenceRead | null;
  install_location: TelemetryTarget | null;
  room: LabsNamedReferenceRead | null;
  scope: TelemetryTarget | null;
  modbus: TelemetryModbusSettingsRead | null;
  channel_count: number;
  /** Gateways: bumped on any change to its config. */
  config_version: number;
  /** Gateways: last config version the gateway reported using. */
  config_version_applied: number | null;
  /** Gateways: how often it polls its sources (seconds); sent in its configuration. */
  poll_interval_s: number;
  /** Gateways: how often it sends readings (seconds); sent in its configuration. */
  push_interval_s: number;
  reported_by: LabsNamedReferenceRead | null;
  /** Informational address from the latest discovery report. */
  last_seen_address: string;
  first_seen_at: string | null;
  last_seen_at: string | null;
  /** online, stale, offline or unknown; derived from last_seen_at (and, for a source, from its gateway). Separate from state and from the equipment's status. */
  connectivity: LabsChoiceReferenceRead;
  /** Sources: staff asked its gateway to probe it; cleared when a probe arrives. */
  scan_requested_at: string | null;
  /** Sources: what the latest scan found (Modbus: `unit_ids` that answered). */
  last_probe: {
    [key: string]: any;
  };
  last_probe_at: string | null;
  created_at: string;
  updated_at: string;
  channels: TelemetryEmbeddedChannelRead[];
};
export type TelemetryDeviceDetailSerializersDeviceDetailDetailResponse = {
  data: DeviceDetail;
};
export type TelemetryDeviceDetailSerializersDeviceDetailDetailResponseRead = {
  data: DeviceDetailRead;
};
export type TelemetryDeviceClaimSerializersDeviceDetailDetailResponse = {
  data: DeviceDetail;
};
export type TelemetryDeviceClaimSerializersDeviceDetailDetailResponseRead = {
  data: DeviceDetailRead;
};
export type FramingEnum = "mbap" | "rtu_over_tcp";
export type SerialInterfaceEnum = "rs485" | "rs232";
export type ParityEnum = "N" | "E" | "O";
export type TelemetryModbusSettingsInput = {
  /** IP address or host name. */
  network_host: string;
  port?: number;
  framing?: FramingEnum;
  serial_interface?: SerialInterfaceEnum | BlankEnum;
  baud_rate?: number | null;
  parity?: ParityEnum | BlankEnum;
  data_bits?: number | null;
  stop_bits?: number | null;
  request_timeout_ms?: number;
  /** A half-duplex bus is behind the device: one request at a time. */
  has_shared_bus?: boolean;
};
export type SourceClaim = {
  modbus?: TelemetryModbusSettingsInput | null;
  manufacturer?: string;
  model?: string;
  /** The device's inventory asset. */
  equipment_id: number;
  /** Where the device physically is.
    
    * `room` - Room
    * `station` - Station
    * `bench` - Bench
    * `equipment` - Equipment */
  install_location_type: InstallLocationTypeEnum;
  install_location_id: number;
};
export type TelemetryDeviceRetireSerializersDeviceDetailDetailResponse = {
  data: DeviceDetail;
};
export type TelemetryDeviceRetireSerializersDeviceDetailDetailResponseRead = {
  data: DeviceDetailRead;
};
export type TelemetryGatewayCreateSerializersDeviceDetailDetailResponse = {
  data: DeviceDetail;
};
export type TelemetryGatewayCreateSerializersDeviceDetailDetailResponseRead = {
  data: DeviceDetailRead;
};
export type GatewayCreateKindEnum =
  "room_host" | "station_pc" | "equipment_agent";
export type GatewayCreate = {
  /** The gateway PC's inventory asset. */
  equipment_id: number;
  kind: GatewayCreateKindEnum;
};
export type TelemetryGatewayUpdateSerializersDeviceDetailDetailResponse = {
  data: DeviceDetail;
};
export type TelemetryGatewayUpdateSerializersDeviceDetailDetailResponseRead = {
  data: DeviceDetailRead;
};
export type PatchedGatewayUpdate = {
  poll_interval_s?: number;
  push_interval_s?: number;
};
export type TelemetryScopeBinding = {
  gateway_id: number;
  target: TelemetryTarget;
  started_at: string;
};
export type TelemetryGatewayBindScopeSerializersScopeBindingDetailResponse = {
  data: TelemetryScopeBinding;
};
export type TelemetryMetricListSerializersMetricPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type TelemetryMetricListSerializersMetricPaginationMeta = {
  pagination: TelemetryMetricListSerializersMetricPagination;
};
export type Metric = {};
export type MetricRead = {
  /** Stable code, e.g. temperature_c. */
  key: string;
  name: string;
  /** Display unit, e.g. °C, %, W. */
  unit: string;
  value_min: string | null;
  value_max: string | null;
  kind: LabsChoiceReferenceRead;
  aggregation: LabsChoiceReferenceRead;
  combine: LabsChoiceReferenceRead;
  decimals: number;
};
export type TelemetryMetricListSerializersMetricPaginatedResponse = {
  meta: TelemetryMetricListSerializersMetricPaginationMeta;
  data: Metric[];
};
export type TelemetryMetricListSerializersMetricPaginatedResponseRead = {
  meta: TelemetryMetricListSerializersMetricPaginationMeta;
  data: MetricRead[];
};
export type MetricState = {
  value: string | null;
  observed_at: string | null;
  /** No reading within the gateway's expected interval. */
  is_stale: boolean;
  /** Power capacity the bands are relative to. */
  capacity: string | null;
  channel_count: number;
};
export type MetricStateRead = {
  value: string | null;
  observed_at: string | null;
  /** No reading within the gateway's expected interval. */
  is_stale: boolean;
  level: LabsChoiceReferenceRead;
  /** Power capacity the bands are relative to. */
  capacity: string | null;
  channel_count: number;
};
export type SceneRoom = {
  id: number;
  name: string;
  /** Keyed by metric key. */
  metrics: {
    [key: string]: MetricState;
  };
};
export type SceneRoomRead = {
  id: number;
  name: string;
  /** Keyed by metric key. */
  metrics: {
    [key: string]: MetricStateRead;
  };
  /** Worst level of the metrics; unknown without fresh data. */
  level: LabsChoiceReferenceRead;
};
export type SceneChildren = {
  benches_with_telemetry: number;
  equipment_with_telemetry: number;
};
export type SceneChildrenRead = {
  benches_with_telemetry: number;
  equipment_with_telemetry: number;
  worst_level: LabsChoiceReferenceRead;
};
export type TelemetrySceneStation = {
  id: number;
  name: string;
  /** Keyed by metric key. */
  metrics: {
    [key: string]: MetricState;
  };
  /** Benches and equipment inside with their own measurements. */
  children: SceneChildren;
};
export type TelemetrySceneStationRead = {
  id: number;
  name: string;
  /** Keyed by metric key. */
  metrics: {
    [key: string]: MetricStateRead;
  };
  /** Worst level of the metrics; unknown without fresh data. */
  level: LabsChoiceReferenceRead;
  /** Benches and equipment inside with their own measurements. */
  children: SceneChildrenRead;
};
export type TelemetryEmbeddedDevice = {};
export type TelemetryEmbeddedDeviceRead = {
  id: number;
  role: LabsChoiceReferenceRead;
  kind: LabsChoiceReferenceRead;
  /** Source: normalized MAC or serial. Gateway: its agent_uid. */
  device_uid: string;
  state: LabsChoiceReferenceRead;
  manufacturer: string;
  model: string;
  equipment: LabsNamedReferenceRead | null;
  install_location: TelemetryTarget | null;
  room: LabsNamedReferenceRead | null;
  scope: TelemetryTarget | null;
  modbus: TelemetryModbusSettingsRead | null;
  channel_count: number;
  /** Gateways: bumped on any change to its config. */
  config_version: number;
  /** Gateways: last config version the gateway reported using. */
  config_version_applied: number | null;
  /** Gateways: how often it polls its sources (seconds); sent in its configuration. */
  poll_interval_s: number;
  /** Gateways: how often it sends readings (seconds); sent in its configuration. */
  push_interval_s: number;
  reported_by: LabsNamedReferenceRead | null;
  /** Informational address from the latest discovery report. */
  last_seen_address: string;
  first_seen_at: string | null;
  last_seen_at: string | null;
  /** online, stale, offline or unknown; derived from last_seen_at (and, for a source, from its gateway). Separate from state and from the equipment's status. */
  connectivity: LabsChoiceReferenceRead;
  /** Sources: staff asked its gateway to probe it; cleared when a probe arrives. */
  scan_requested_at: string | null;
  /** Sources: what the latest scan found (Modbus: `unit_ids` that answered). */
  last_probe: {
    [key: string]: any;
  };
  last_probe_at: string | null;
  created_at: string;
  updated_at: string;
};
export type TelemetryScene = {
  room: SceneRoom;
  stations: TelemetrySceneStation[];
  /** Sources installed in the room, with connectivity. */
  devices: TelemetryEmbeddedDevice[];
  /** The room's gateway, if any. */
  gateway: TelemetryEmbeddedDevice | null;
  /** Changes when thresholds change; refetch then. */
  thresholds_version: number;
};
export type TelemetrySceneRead = {
  room: SceneRoomRead;
  stations: TelemetrySceneStationRead[];
  /** Sources installed in the room, with connectivity. */
  devices: TelemetryEmbeddedDeviceRead[];
  /** The room's gateway, if any. */
  gateway: TelemetryEmbeddedDeviceRead | null;
  /** Changes when thresholds change; refetch then. */
  thresholds_version: number;
};
export type TelemetryRoomSceneSerializersSceneDetailResponse = {
  data: TelemetryScene;
};
export type TelemetryRoomSceneSerializersSceneDetailResponseRead = {
  data: TelemetrySceneRead;
};
export type TelemetrySourceCreateSerializersDeviceDetailDetailResponse = {
  data: DeviceDetail;
};
export type TelemetrySourceCreateSerializersDeviceDetailDetailResponseRead = {
  data: DeviceDetailRead;
};
export type SourceCreateKindEnum = "modbus_tcp";
export type SourceCreate = {
  modbus?: TelemetryModbusSettingsInput | null;
  manufacturer?: string;
  model?: string;
  kind: SourceCreateKindEnum;
  /** MAC address or serial number from the label. */
  device_uid: string;
  /** The device's inventory asset. */
  equipment_id: number;
  /** Where the device physically is.
    
    * `room` - Room
    * `station` - Station
    * `bench` - Bench
    * `equipment` - Equipment */
  install_location_type: InstallLocationTypeEnum;
  install_location_id: number;
};
export type TelemetrySourceUpdateSerializersDeviceDetailDetailResponse = {
  data: DeviceDetail;
};
export type TelemetrySourceUpdateSerializersDeviceDetailDetailResponseRead = {
  data: DeviceDetailRead;
};
export type TelemetryModbusSettingsPatch = {
  /** IP address or host name. */
  network_host?: string;
  port?: number;
  framing?: FramingEnum;
  serial_interface?: SerialInterfaceEnum | BlankEnum;
  baud_rate?: number | null;
  parity?: ParityEnum | BlankEnum;
  data_bits?: number | null;
  stop_bits?: number | null;
  request_timeout_ms?: number;
  /** A half-duplex bus is behind the device: one request at a time. */
  has_shared_bus?: boolean;
};
export type PatchedSourceUpdate = {
  modbus?: TelemetryModbusSettingsPatch;
  manufacturer?: string;
  model?: string;
  /** Move the device.
    
    * `room` - Room
    * `station` - Station
    * `bench` - Bench
    * `equipment` - Equipment */
  install_location_type?: InstallLocationTypeEnum;
  install_location_id?: number;
};
export type TelemetrySourceBindTargetSerializersDeviceDetailDetailResponse = {
  data: DeviceDetail;
};
export type TelemetrySourceBindTargetSerializersDeviceDetailDetailResponseRead =
  {
    data: DeviceDetailRead;
  };
export type TelemetrySourceRequestScanSerializersDeviceDetailDetailResponse = {
  data: DeviceDetail;
};
export type TelemetrySourceRequestScanSerializersDeviceDetailDetailResponseRead =
  {
    data: DeviceDetailRead;
  };
export type TelemetrySourceChannelListSerializersChannelPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type TelemetrySourceChannelListSerializersChannelPaginationMeta = {
  pagination: TelemetrySourceChannelListSerializersChannelPagination;
};
export type TelemetrySourceChannelListSerializersChannelPaginatedResponse = {
  meta: TelemetrySourceChannelListSerializersChannelPaginationMeta;
  data: Channel[];
};
export type TelemetrySourceChannelListSerializersChannelPaginatedResponseRead =
  {
    meta: TelemetrySourceChannelListSerializersChannelPaginationMeta;
    data: ChannelRead[];
  };
export type TelemetrySourceChannelsFromProfileSerializersDeviceDetailDetailResponse =
  {
    data: DeviceDetail;
  };
export type TelemetrySourceChannelsFromProfileSerializersDeviceDetailDetailResponseRead =
  {
    data: DeviceDetailRead;
  };
export type ChannelsFromProfile = {
  /** Modbus unit ID (bus address). */
  unit_id: number;
  profile_id: number;
  /** Default: all profile metrics. */
  metrics?: string[];
  field_device_equipment_id?: number | null;
  label?: string;
  /** What the new channels measure.
    
    * `room` - Room
    * `station` - Station
    * `bench` - Bench
    * `equipment` - Equipment */
  target_type?: InstallLocationTypeEnum;
  target_id?: number;
};
export type TelemetryTargetOverview = {
  target: TelemetryTarget;
  /** Devices installed at this target. */
  installed_devices: TelemetryEmbeddedDevice[];
  /** Measurements currently about this target. */
  channels: TelemetryEmbeddedChannel[];
};
export type TelemetryTargetOverviewRead = {
  target: TelemetryTarget;
  /** Devices installed at this target. */
  installed_devices: TelemetryEmbeddedDeviceRead[];
  /** Measurements currently about this target. */
  channels: TelemetryEmbeddedChannelRead[];
};
export type TelemetryTargetOverviewSerializersTargetOverviewDetailResponse = {
  data: TelemetryTargetOverview;
};
export type TelemetryTargetOverviewSerializersTargetOverviewDetailResponseRead =
  {
    data: TelemetryTargetOverviewRead;
  };
export type EnergyBucket = {
  /** Hour, or local midnight per day. */
  starts_at: string;
  value: string;
};
export type EnergyTarget = {
  value: string;
};
export type EnergyTargetRead = {
  target: TelemetryTarget;
  value: string;
};
export type TelemetryEnergy = {
  target: TelemetryTarget;
  unit: string;
  starts_at: string;
  ends_at: string;
  /** Consumed over the period, in `unit`. A meter on a room's feed or a station supersedes the meters inside it, so nothing is counted twice. */
  consumption: string;
  /** Meter channels that contributed. */
  channel_count: number;
  buckets: EnergyBucket[];
  /** Every metered target, largest first (≤ 50), including superseded meters. */
  targets: EnergyTarget[];
};
export type TelemetryEnergyRead = {
  target: TelemetryTarget;
  /** Relation `{id, name}`; `id` is the metric key. */
  metric: {
    [key: string]: any;
  };
  unit: string;
  interval: LabsChoiceReferenceRead;
  starts_at: string;
  ends_at: string;
  /** Consumed over the period, in `unit`. A meter on a room's feed or a station supersedes the meters inside it, so nothing is counted twice. */
  consumption: string;
  /** Meter channels that contributed. */
  channel_count: number;
  buckets: EnergyBucket[];
  /** Every metered target, largest first (≤ 50), including superseded meters. */
  targets: EnergyTargetRead[];
};
export type TelemetryTargetEnergySerializersEnergyDetailResponse = {
  data: TelemetryEnergy;
};
export type TelemetryTargetEnergySerializersEnergyDetailResponseRead = {
  data: TelemetryEnergyRead;
};
export type HistoryPoint = {
  /** Bucket start, or the reading time when raw. */
  observed_at: string;
  /** Mean (counters: increase). */
  value: string;
  min: string;
  max: string;
};
export type HistorySeries = {
  unit: string;
  points: HistoryPoint[];
};
export type HistorySeriesRead = {
  target: TelemetryTarget;
  /** Relation `{id, name}`; `id` is the metric key. */
  metric: {
    [key: string]: any;
  };
  unit: string;
  /** Raw series only: the channel; otherwise channels combined. */
  channel: LabsNamedReferenceRead | null;
  points: HistoryPoint[];
};
export type TelemetryHistory = {
  target: TelemetryTarget;
  starts_at: string;
  ends_at: string;
  series: HistorySeries[];
};
export type TelemetryHistoryRead = {
  target: TelemetryTarget;
  resolution: LabsChoiceReferenceRead;
  starts_at: string;
  ends_at: string;
  series: HistorySeriesRead[];
};
export type TelemetryTargetHistorySerializersHistoryDetailResponse = {
  data: TelemetryHistory;
};
export type TelemetryTargetHistorySerializersHistoryDetailResponseRead = {
  data: TelemetryHistoryRead;
};
export type LatestReading = {
  unit: string;
  value: string | null;
  observed_at: string;
  /** Older than the gateway's expected reporting interval. */
  is_stale: boolean;
};
export type LatestReadingRead = {
  channel: LabsNamedReferenceRead;
  target: TelemetryTarget;
  /** Relation `{id, name}`; `id` is the metric key. */
  metric: {
    [key: string]: any;
  };
  unit: string;
  value: string | null;
  status: LabsChoiceReferenceRead;
  observed_at: string;
  /** Older than the gateway's expected reporting interval. */
  is_stale: boolean;
};
export type TelemetryLatestReadings = {
  target: TelemetryTarget;
  readings: LatestReading[];
};
export type TelemetryLatestReadingsRead = {
  target: TelemetryTarget;
  readings: LatestReadingRead[];
};
export type TelemetryTargetLatestSerializersLatestReadingsDetailResponse = {
  data: TelemetryLatestReadings;
};
export type TelemetryTargetLatestSerializersLatestReadingsDetailResponseRead = {
  data: TelemetryLatestReadingsRead;
};
export type TelemetryThresholdListSerializersThresholdPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type TelemetryThresholdListSerializersThresholdPaginationMeta = {
  pagination: TelemetryThresholdListSerializersThresholdPagination;
};
export type Threshold = {};
export type ThresholdRead = {
  id: number;
  /** Relation `{id, name}`; `id` is the metric key. */
  metric: {
    [key: string]: any;
  };
  /** Empty: the default for every target. */
  target: TelemetryTarget | null;
  relative_to: LabsChoiceReferenceRead | null;
  critical_low: string | null;
  warning_low: string | null;
  warning_high: string | null;
  critical_high: string | null;
  created_at: string;
  updated_at: string;
};
export type TelemetryThresholdListSerializersThresholdPaginatedResponse = {
  meta: TelemetryThresholdListSerializersThresholdPaginationMeta;
  data: Threshold[];
};
export type TelemetryThresholdListSerializersThresholdPaginatedResponseRead = {
  meta: TelemetryThresholdListSerializersThresholdPaginationMeta;
  data: ThresholdRead[];
};
export type TelemetryThresholdCreateSerializersThresholdDetailResponse = {
  data: Threshold;
};
export type TelemetryThresholdCreateSerializersThresholdDetailResponseRead = {
  data: ThresholdRead;
};
export type RelativeToEnum = "power_capacity";
export type ThresholdCreate = {
  /** Empty: absolute.
    
    * `` - Absolute (metric unit)
    * `power_capacity` - Percent of the target's power capacity */
  relative_to?: RelativeToEnum | BlankEnum;
  /** In the metric's unit, or percent of power capacity when relative to it. */
  critical_low?: string | null;
  /** In the metric's unit, or percent of power capacity when relative to it. */
  warning_low?: string | null;
  /** In the metric's unit, or percent of power capacity when relative to it. */
  warning_high?: string | null;
  /** In the metric's unit, or percent of power capacity when relative to it. */
  critical_high?: string | null;
  /** Metric key, e.g. temperature_c. */
  metric_id: string;
  /** Omit both for the default.
    
    * `room` - Room
    * `station` - Station
    * `bench` - Bench
    * `equipment` - Equipment */
  target_type?: InstallLocationTypeEnum;
  target_id?: number;
};
export type TelemetryThresholdUpdateSerializersThresholdDetailResponse = {
  data: Threshold;
};
export type TelemetryThresholdUpdateSerializersThresholdDetailResponseRead = {
  data: ThresholdRead;
};
export type PatchedThresholdUpdate = {
  /** Empty: absolute.
    
    * `` - Absolute (metric unit)
    * `power_capacity` - Percent of the target's power capacity */
  relative_to?: RelativeToEnum | BlankEnum;
  /** In the metric's unit, or percent of power capacity when relative to it. */
  critical_low?: string | null;
  /** In the metric's unit, or percent of power capacity when relative to it. */
  warning_low?: string | null;
  /** In the metric's unit, or percent of power capacity when relative to it. */
  warning_high?: string | null;
  /** In the metric's unit, or percent of power capacity when relative to it. */
  critical_high?: string | null;
};
export type VisualModelAssetListSerializersAssetPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type VisualModelAssetListSerializersAssetPaginationMeta = {
  pagination: VisualModelAssetListSerializersAssetPagination;
};
export type Asset = {
  name: string;
  sha256: string;
  size: number;
  license?: string;
  rotation?: number;
  surface?: number;
  version?: number;
};
export type AssetRead = {
  id: number;
  name: string;
  url: string;
  /** Close-up GLB with smoother curves, or an empty string when only the main file exists. */
  detail_url: string;
  sha256: string;
  size: number;
  source_url: string;
  license?: string;
  rotation?: number;
  surface?: number;
  /** Interactive compartment and actuator metadata for 3D storage models, or an empty object. */
  storage_spec: any;
  /** Resources and catalog types using this model. */
  usage_count: number;
  version?: number;
  updated_at: string;
};
export type VisualModelAssetListSerializersAssetPaginatedResponse = {
  meta: VisualModelAssetListSerializersAssetPaginationMeta;
  data: Asset[];
};
export type VisualModelAssetListSerializersAssetPaginatedResponseRead = {
  meta: VisualModelAssetListSerializersAssetPaginationMeta;
  data: AssetRead[];
};
export type VisualModelAssetExistingSerializersAssetDetailResponse = {
  data: Asset;
};
export type VisualModelAssetExistingSerializersAssetDetailResponseRead = {
  data: AssetRead;
};
export type VisualModelAssetSerializersAssetDetailResponse = {
  data: Asset;
};
export type VisualModelAssetSerializersAssetDetailResponseRead = {
  data: AssetRead;
};
export type AssetUpload = {
  name: string;
  source_url?: string;
  license?: string;
  rotation?: number;
  surface?: number;
  file: Blob;
};
export type AssetDetails = {
  name: string;
  source_url?: string;
  license?: string;
  rotation?: number;
  surface?: number;
};
export type VisualModelSelectionListSerializersSelectionPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type VisualModelSelectionListSerializersSelectionPaginationMeta = {
  pagination: VisualModelSelectionListSerializersSelectionPagination;
};
export type VisualModelSelectionListSerializersSelectionPaginatedResponse = {
  meta: VisualModelSelectionListSerializersSelectionPaginationMeta;
  data: Selection[];
};
export type SheetOutcome = {
  key: string;
  name: string;
  /** Non-empty data rows read. */
  rows: number;
  /** Rows that create a record (or would, for a check). */
  created: number;
  /** Rows that change an existing record (upsert mode only). */
  updated: number;
  /** Rows that match an existing record and change nothing (reference rows; unchanged rows in upsert). */
  existing: number;
  failed: number;
  ignored_columns: string[];
};
export type ImportProblem = {
  /** Sheet name as in the workbook. */
  sheet: string;
  /** Excel row number; null for a sheet-level problem. */
  row: number | null;
  /** Column name as in the template; null when general. */
  column: string | null;
  /** Stable snake_case problem code. */
  code: string;
  message: string;
};
export type ImportProblemRead = {
  /** Sheet name as in the workbook. */
  sheet: string;
  /** Excel row number; null for a sheet-level problem. */
  row: number | null;
  /** Column name as in the template; null when general. */
  column: string | null;
  severity: ChoiceRead;
  /** Stable snake_case problem code. */
  code: string;
  message: string;
};
export type ImportReport = {
  /** True for a check: nothing was saved. */
  is_dry_run: boolean;
  /** True when the workbook has no errors and can be applied. */
  is_valid: boolean;
  template_version: string | null;
  sheets: SheetOutcome[];
  problems: ImportProblem[];
  /** Sheets that were not read. */
  unknown_sheets: string[];
};
export type ImportSummary = {
  created: number;
  updated: number;
  existing: number;
  error_count: number;
  warning_count: number;
};
export type ImportReportRead = {
  /** True for a check: nothing was saved. */
  is_dry_run: boolean;
  /** True when the workbook has no errors and can be applied. */
  is_valid: boolean;
  template_version: string | null;
  mode: ChoiceRead;
  summary: ImportSummary;
  sheets: SheetOutcome[];
  problems: ImportProblemRead[];
  /** Sheets that were not read. */
  unknown_sheets: string[];
};
export type WorkbookImportApplySerializersImportReportDetailResponse = {
  data: ImportReport;
};
export type WorkbookImportApplySerializersImportReportDetailResponseRead = {
  data: ImportReportRead;
};
export type WorkbookImportModeEnum = "create" | "upsert";
export type WorkbookUpload = {
  /** The data workbook (.xlsx), at most 10 MB and 5,000 rows per sheet. */
  file: Blob;
  /** create (default): an existing asset tag is an error. upsert: an existing asset tag updates that record; blank cells keep stored values; the asset tag never changes.
    
    * `create` - Create new
    * `upsert` - Update existing */
  mode?: WorkbookImportModeEnum;
  /** Optional client-generated UUID to poll live progress via GET /workbook-imports/progress/{progress_key}. */
  progress_key?: string | null;
};
export type WorkbookImportCheckSerializersImportReportDetailResponse = {
  data: ImportReport;
};
export type WorkbookImportCheckSerializersImportReportDetailResponseRead = {
  data: ImportReportRead;
};
export type ImportProgress = {
  /** Client-supplied progress key (UUID). */
  progress_key: string;
  /** Overall progress percentage (0-100). */
  percent: number;
  /** Name of the sheet currently being processed. */
  current_sheet: string | null;
  /** Number of rows processed so far. */
  processed_rows: number;
  /** Total data rows scheduled for processing. */
  total_rows: number;
  /** Number of sheets completed so far. */
  completed_sheets: number;
  /** Total sheets with data scheduled for processing. */
  total_sheets: number;
  /** Human-readable progress description. */
  message: string;
  /** UTC timestamp of the latest progress update. */
  updated_at: string;
};
export type ImportProgressRead = {
  /** Client-supplied progress key (UUID). */
  progress_key: string;
  status: ChoiceRead;
  phase: ChoiceRead;
  /** Overall progress percentage (0-100). */
  percent: number;
  /** Name of the sheet currently being processed. */
  current_sheet: string | null;
  /** Number of rows processed so far. */
  processed_rows: number;
  /** Total data rows scheduled for processing. */
  total_rows: number;
  /** Number of sheets completed so far. */
  completed_sheets: number;
  /** Total sheets with data scheduled for processing. */
  total_sheets: number;
  /** Human-readable progress description. */
  message: string;
  /** UTC timestamp of the latest progress update. */
  updated_at: string;
};
export type WorkbookImportProgressSerializersImportProgressDetailResponse = {
  data: ImportProgress;
};
export type WorkbookImportProgressSerializersImportProgressDetailResponseRead =
  {
    data: ImportProgressRead;
  };
export type LoginResponse = {
  username: string;
  access: string;
  is_active: boolean;
};
export type LoginSerializerLoginResponseDetailResponse = {
  data: LoginResponse;
};
export type Login = {
  username: string;
};
export type LoginWrite = {
  username: string;
  password: string;
};
export type NotificationSerializerNotificationPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type NotificationSerializerNotificationPaginationMeta = {
  pagination: NotificationSerializerNotificationPagination;
};
export type Notification = {};
export type NotificationRead = {
  id: number;
  message: string;
  details: string | null;
  message_type: ChoiceRead;
  display_mode: ChoiceRead;
  is_dismissible: boolean;
  expires_at: string;
  action_path: string;
  /** Whether the caller has read this notification. */
  is_read: boolean;
  target_user: UserReferenceRead | null;
  created_at: string;
  updated_at: string;
};
export type NotificationSerializerNotificationPaginatedResponse = {
  meta: NotificationSerializerNotificationPaginationMeta;
  data: Notification[];
};
export type NotificationSerializerNotificationPaginatedResponseRead = {
  meta: NotificationSerializerNotificationPaginationMeta;
  data: NotificationRead[];
};
export type NotificationSerializerNotificationDetailResponse = {
  data: Notification;
};
export type NotificationSerializerNotificationDetailResponseRead = {
  data: NotificationRead;
};
export type MessageTypeEnum = "success" | "error" | "warning" | "info";
export type NotificationWrite = {
  message?: string;
  details?: string | null;
  message_type?: MessageTypeEnum;
  expires_at: string;
};
export type NotificationMarkReadSerializerNotificationDetailResponse = {
  data: Notification;
};
export type NotificationMarkReadSerializerNotificationDetailResponseRead = {
  data: NotificationRead;
};
export type MarkAllRead = {
  /** Alert notifications newly marked as read. */
  marked_count: number;
};
export type NotificationMarkAllReadInboxMarkAllReadDetailResponse = {
  data: MarkAllRead;
};
export type UnreadCount = {
  /** Unread, unexpired alert notifications for the caller, capped at 100. */
  unread_count: number;
};
export type NotificationUnreadCountInboxUnreadCountDetailResponse = {
  data: UnreadCount;
};
export type RefreshTokenResponse = {
  access: string;
};
export type RefreshTokenSerializerRefreshTokenResponseDetailResponse = {
  data: RefreshTokenResponse;
};
export type SendOtpResponse = {
  message: string;
};
export type SendOtpSerializerSendOtpResponseDetailResponse = {
  data: SendOtpResponse;
};
export type SendOtp = {
  username: string;
  otp: string;
};
export type AdminCannedResponseListSerializersCannedResponsePagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type AdminCannedResponseListSerializersCannedResponsePaginationMeta = {
  pagination: AdminCannedResponseListSerializersCannedResponsePagination;
};
export type CannedResponse = {
  title: string;
  body: string;
  is_active?: boolean;
};
export type TeamSummary = {
  name: string;
};
export type TeamSummaryRead = {
  id: number;
  name: string;
};
export type CannedResponseRead = {
  id: number;
  title: string;
  body: string;
  team: TeamSummaryRead | null;
  is_active?: boolean;
  created_at: string;
  updated_at: string;
};
export type AdminCannedResponseListSerializersCannedResponsePaginatedResponse =
  {
    meta: AdminCannedResponseListSerializersCannedResponsePaginationMeta;
    data: CannedResponse[];
  };
export type AdminCannedResponseListSerializersCannedResponsePaginatedResponseRead =
  {
    meta: AdminCannedResponseListSerializersCannedResponsePaginationMeta;
    data: CannedResponseRead[];
  };
export type AdminCannedResponseCreateSerializersCannedResponseDetailResponse = {
  data: CannedResponse;
};
export type AdminCannedResponseCreateSerializersCannedResponseDetailResponseRead =
  {
    data: CannedResponseRead;
  };
export type AdminCannedResponseCreate = {
  title: string;
  body: string;
  team_id?: number | null;
  is_active?: boolean;
};
export type AdminCannedResponseDetailSerializersCannedResponseDetailResponse = {
  data: CannedResponse;
};
export type AdminCannedResponseDetailSerializersCannedResponseDetailResponseRead =
  {
    data: CannedResponseRead;
  };
export type AdminCannedResponseUpdateSerializersCannedResponseDetailResponse = {
  data: CannedResponse;
};
export type AdminCannedResponseUpdateSerializersCannedResponseDetailResponseRead =
  {
    data: CannedResponseRead;
  };
export type PatchedAdminCannedResponseUpdate = {
  title?: string;
  body?: string;
  /** Null makes the canned response available to every team. */
  team_id?: number | null;
  is_active?: boolean;
};
export type ServiceDeskSettings = {
  /** Days after resolution during which a requester may reopen a ticket. */
  reopen_window_days?: number;
  /** Days after resolution before auto-closing a ticket (0 to disable). */
  auto_close_days?: number;
  /** Maximum allowed attachment size in bytes (default 25 MB). */
  max_attachment_size_bytes?: number;
  /** List of permitted file extensions with dots, e.g. ['.png', '.pdf']. */
  allowed_attachment_extensions?: any;
  /** Maximum number of attachments allowed on a single ticket. */
  max_attachments_per_ticket?: number;
  /** Minutes after creation during which an author may edit/delete their comment. */
  comment_edit_window_minutes?: number;
  /** A ticket is 'at risk' once this percentage of its SLA window has elapsed. */
  sla_at_risk_percent?: number;
  /** Days after resolution during which the requester can submit a satisfaction rating. */
  csat_window_days?: number;
};
export type ServiceDeskSettingsRead = {
  /** Days after resolution during which a requester may reopen a ticket. */
  reopen_window_days?: number;
  /** Days after resolution before auto-closing a ticket (0 to disable). */
  auto_close_days?: number;
  /** Maximum allowed attachment size in bytes (default 25 MB). */
  max_attachment_size_bytes?: number;
  /** List of permitted file extensions with dots, e.g. ['.png', '.pdf']. */
  allowed_attachment_extensions?: any;
  /** Maximum number of attachments allowed on a single ticket. */
  max_attachments_per_ticket?: number;
  /** Minutes after creation during which an author may edit/delete their comment. */
  comment_edit_window_minutes?: number;
  can_requesters_set_priority: boolean;
  is_sla_enabled: boolean;
  /** A ticket is 'at risk' once this percentage of its SLA window has elapsed. */
  sla_at_risk_percent?: number;
  is_csat_enabled: boolean;
  /** Days after resolution during which the requester can submit a satisfaction rating. */
  csat_window_days?: number;
  default_ticket_type: ChoiceRead;
  updated_at: string;
};
export type AdminSettingsDetailSerializersServiceDeskSettingsDetailResponse = {
  data: ServiceDeskSettings;
};
export type AdminSettingsDetailSerializersServiceDeskSettingsDetailResponseRead =
  {
    data: ServiceDeskSettingsRead;
  };
export type AdminSettingsUpdateSerializersServiceDeskSettingsDetailResponse = {
  data: ServiceDeskSettings;
};
export type AdminSettingsUpdateSerializersServiceDeskSettingsDetailResponseRead =
  {
    data: ServiceDeskSettingsRead;
  };
export type TicketTypeEnum =
  | "incident"
  | "service_request"
  | "problem"
  | "change"
  | "question"
  | "bug"
  | "feature_request"
  | "feedback";
export type PatchedAdminSettingsUpdate = {
  reopen_window_days?: number;
  auto_close_days?: number;
  max_attachment_size_bytes?: number;
  allowed_attachment_extensions?: string[];
  max_attachments_per_ticket?: number;
  comment_edit_window_minutes?: number;
  can_requesters_set_priority?: boolean;
  is_sla_enabled?: boolean;
  sla_at_risk_percent?: number;
  is_csat_enabled?: boolean;
  csat_window_days?: number;
  default_ticket_type?: TicketTypeEnum;
};
export type AdminTransitionListSerializersStatusTransitionPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type AdminTransitionListSerializersStatusTransitionPaginationMeta = {
  pagination: AdminTransitionListSerializersStatusTransitionPagination;
};
export type StatusTransition = {};
export type StatusTransitionRead = {
  id: number;
  from_status: RelationRead;
  to_status: RelationRead;
  allowed_roles: ChoiceRead[];
  is_reason_required: boolean;
  is_resolution_required: boolean;
  created_at: string;
};
export type AdminTransitionListSerializersStatusTransitionPaginatedResponse = {
  meta: AdminTransitionListSerializersStatusTransitionPaginationMeta;
  data: StatusTransition[];
};
export type AdminTransitionListSerializersStatusTransitionPaginatedResponseRead =
  {
    meta: AdminTransitionListSerializersStatusTransitionPaginationMeta;
    data: StatusTransitionRead[];
  };
export type AdminTransitionCreateSerializersStatusTransitionDetailResponse = {
  data: StatusTransition;
};
export type AdminTransitionCreateSerializersStatusTransitionDetailResponseRead =
  {
    data: StatusTransitionRead;
  };
export type AdminTransitionCreate = {
  from_status_id: number;
  to_status_id: number;
  allowed_roles?: string[];
  is_reason_required?: boolean;
  is_resolution_required?: boolean;
};
export type AdminTransitionDetailSerializersStatusTransitionDetailResponse = {
  data: StatusTransition;
};
export type AdminTransitionDetailSerializersStatusTransitionDetailResponseRead =
  {
    data: StatusTransitionRead;
  };
export type AdminTransitionUpdateSerializersStatusTransitionDetailResponse = {
  data: StatusTransition;
};
export type AdminTransitionUpdateSerializersStatusTransitionDetailResponseRead =
  {
    data: StatusTransitionRead;
  };
export type PatchedAdminTransitionUpdate = {
  allowed_roles?: string[];
  is_reason_required?: boolean;
  is_resolution_required?: boolean;
};
export type CannedResponseListSerializersCannedResponseListItemPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type CannedResponseListSerializersCannedResponseListItemPaginationMeta =
  {
    pagination: CannedResponseListSerializersCannedResponseListItemPagination;
  };
export type CannedResponseListItem = {
  title: string;
  body: string;
  is_active?: boolean;
};
export type CannedResponseListItemRead = {
  id: number;
  title: string;
  body: string;
  team: TeamSummaryRead | null;
  is_active?: boolean;
  created_at: string;
  updated_at: string;
  /** The body with placeholders filled for the ticket in ?ticket=; null without it. */
  rendered_body: string | null;
};
export type CannedResponseListSerializersCannedResponseListItemPaginatedResponse =
  {
    meta: CannedResponseListSerializersCannedResponseListItemPaginationMeta;
    data: CannedResponseListItem[];
  };
export type CannedResponseListSerializersCannedResponseListItemPaginatedResponseRead =
  {
    meta: CannedResponseListSerializersCannedResponseListItemPaginationMeta;
    data: CannedResponseListItemRead[];
  };
export type AdminCategoryListSerializersCategoryPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type AdminCategoryListSerializersCategoryPaginationMeta = {
  pagination: AdminCategoryListSerializersCategoryPagination;
};
export type Category = {
  name: string;
  /** Stable machine-readable identifier (exposed as 'sku' by the options API). */
  code?: string;
  description?: string;
  sort_order?: number;
  is_active?: boolean;
};
export type CategoryRead = {
  id: number;
  name: string;
  /** Stable machine-readable identifier (exposed as 'sku' by the options API). */
  code?: string;
  description?: string;
  default_team: TeamSummaryRead | null;
  /** Delegate who receives new unassigned tickets in this category before the team's strategy applies. */
  default_assignee: UserReferenceRead | null;
  sort_order?: number;
  is_active?: boolean;
  created_at: string;
};
export type AdminCategoryListSerializersCategoryPaginatedResponse = {
  meta: AdminCategoryListSerializersCategoryPaginationMeta;
  data: Category[];
};
export type AdminCategoryListSerializersCategoryPaginatedResponseRead = {
  meta: AdminCategoryListSerializersCategoryPaginationMeta;
  data: CategoryRead[];
};
export type AdminCategoryCreateSerializersCategoryDetailResponse = {
  data: Category;
};
export type AdminCategoryCreateSerializersCategoryDetailResponseRead = {
  data: CategoryRead;
};
export type AdminCategoryCreate = {
  name: string;
  code?: string;
  default_team_id?: number | null;
  /** Delegate (an active service desk agent) who receives new unassigned tickets in this category. */
  default_assignee_id?: number | null;
  description?: string;
  sort_order?: number;
  is_active?: boolean;
};
export type AdminCategoryDetailSerializersCategoryDetailResponse = {
  data: Category;
};
export type AdminCategoryDetailSerializersCategoryDetailResponseRead = {
  data: CategoryRead;
};
export type AdminCategoryUpdateSerializersCategoryDetailResponse = {
  data: Category;
};
export type AdminCategoryUpdateSerializersCategoryDetailResponseRead = {
  data: CategoryRead;
};
export type PatchedAdminCategoryUpdate = {
  name?: string;
  code?: string;
  /** Team new tickets in this category go to; null removes it. */
  default_team_id?: number | null;
  /** Delegate (an active service desk agent) for new unassigned tickets; null removes the delegate. */
  default_assignee_id?: number | null;
  description?: string;
  sort_order?: number;
  is_active?: boolean;
};
export type AdminLabelListSerializersLabelPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type AdminLabelListSerializersLabelPaginationMeta = {
  pagination: AdminLabelListSerializersLabelPagination;
};
export type Label = {
  name: string;
  /** Optional '#RRGGBB' badge colour. */
  color_hex?: string;
};
export type LabelRead = {
  id: number;
  name: string;
  /** Optional '#RRGGBB' badge colour. */
  color_hex?: string;
};
export type AdminLabelListSerializersLabelPaginatedResponse = {
  meta: AdminLabelListSerializersLabelPaginationMeta;
  data: Label[];
};
export type AdminLabelListSerializersLabelPaginatedResponseRead = {
  meta: AdminLabelListSerializersLabelPaginationMeta;
  data: LabelRead[];
};
export type AdminLabelCreateSerializersLabelDetailResponse = {
  data: Label;
};
export type AdminLabelCreateSerializersLabelDetailResponseRead = {
  data: LabelRead;
};
export type AdminLabelCreate = {
  name: string;
  color_hex?: string;
};
export type AdminLabelDetailSerializersLabelDetailResponse = {
  data: Label;
};
export type AdminLabelDetailSerializersLabelDetailResponseRead = {
  data: LabelRead;
};
export type AdminLabelUpdateSerializersLabelDetailResponse = {
  data: Label;
};
export type AdminLabelUpdateSerializersLabelDetailResponseRead = {
  data: LabelRead;
};
export type PatchedAdminLabelUpdate = {
  name?: string;
  color_hex?: string;
};
export type AdminPriorityListSerializersPriorityPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type AdminPriorityListSerializersPriorityPaginationMeta = {
  pagination: AdminPriorityListSerializersPriorityPagination;
};
export type Priority = {
  name: string;
  /** Stable machine-readable identifier. */
  code?: string;
  /** Lower rank indicates higher urgency (1=Critical) */
  rank: number;
  /** Optional '#RRGGBB' badge colour. */
  color_hex?: string;
  /** SLA: minutes allowed until the first agent response (empty = no target). */
  response_target_minutes?: number | null;
  /** SLA: minutes allowed until the ticket is resolved (empty = no target). */
  resolution_target_minutes?: number | null;
  is_default?: boolean;
  is_active?: boolean;
};
export type PriorityRead = {
  id: number;
  name: string;
  /** Stable machine-readable identifier. */
  code?: string;
  /** Lower rank indicates higher urgency (1=Critical) */
  rank: number;
  /** Optional '#RRGGBB' badge colour. */
  color_hex?: string;
  /** SLA: minutes allowed until the first agent response (empty = no target). */
  response_target_minutes?: number | null;
  /** SLA: minutes allowed until the ticket is resolved (empty = no target). */
  resolution_target_minutes?: number | null;
  is_default?: boolean;
  is_active?: boolean;
  created_at: string;
};
export type AdminPriorityListSerializersPriorityPaginatedResponse = {
  meta: AdminPriorityListSerializersPriorityPaginationMeta;
  data: Priority[];
};
export type AdminPriorityListSerializersPriorityPaginatedResponseRead = {
  meta: AdminPriorityListSerializersPriorityPaginationMeta;
  data: PriorityRead[];
};
export type AdminPriorityCreateSerializersPriorityDetailResponse = {
  data: Priority;
};
export type AdminPriorityCreateSerializersPriorityDetailResponseRead = {
  data: PriorityRead;
};
export type AdminPriorityCreate = {
  name: string;
  rank: number;
  code?: string;
  color_hex?: string;
  response_target_minutes?: number | null;
  resolution_target_minutes?: number | null;
  is_default?: boolean;
  is_active?: boolean;
};
export type AdminPriorityDetailSerializersPriorityDetailResponse = {
  data: Priority;
};
export type AdminPriorityDetailSerializersPriorityDetailResponseRead = {
  data: PriorityRead;
};
export type AdminPriorityUpdateSerializersPriorityDetailResponse = {
  data: Priority;
};
export type AdminPriorityUpdateSerializersPriorityDetailResponseRead = {
  data: PriorityRead;
};
export type PatchedAdminPriorityUpdate = {
  name?: string;
  rank?: number;
  code?: string;
  color_hex?: string;
  /** Null removes the response target. */
  response_target_minutes?: number | null;
  /** Null removes the resolution target. */
  resolution_target_minutes?: number | null;
  is_default?: boolean;
  is_active?: boolean;
};
export type ResourceTicketDtoItem = {
  id: number;
  key: string;
  subject: string;
  status_name: string;
  priority_name: string;
  priority_rank: number;
  created_at: string;
  is_link_active: boolean;
};
export type ResourceTicketDtoItemRead = {
  id: number;
  key: string;
  subject: string;
  status_name: string;
  system_state: ChoiceRead;
  priority_name: string;
  priority_rank: number;
  created_at: string;
  is_link_active: boolean;
};
export type ResourceTicketSummary = {
  open_count: number;
  total_count: number;
  tickets: ResourceTicketDtoItem[];
};
export type ResourceTicketSummaryRead = {
  open_count: number;
  total_count: number;
  tickets: ResourceTicketDtoItemRead[];
};
export type ResourceTicketSummarySerializersResourceTicketSummaryDetailResponse =
  {
    data: ResourceTicketSummary;
  };
export type ResourceTicketSummarySerializersResourceTicketSummaryDetailResponseRead =
  {
    data: ResourceTicketSummaryRead;
  };
export type AdminStatusListSerializersStatusPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type AdminStatusListSerializersStatusPaginationMeta = {
  pagination: AdminStatusListSerializersStatusPagination;
};
export type Status = {
  name: string;
  /** Optional '#RRGGBB' badge colour. */
  color_hex?: string;
  is_initial?: boolean;
  /** Terminal status (e.g. Closed). Entering it stamps closed_at; auto-close moves tickets here. */
  is_final?: boolean;
  sort_order?: number;
  is_active?: boolean;
};
export type StatusRead = {
  id: number;
  name: string;
  system_state: ChoiceRead;
  /** Optional '#RRGGBB' badge colour. */
  color_hex?: string;
  is_initial?: boolean;
  /** Terminal status (e.g. Closed). Entering it stamps closed_at; auto-close moves tickets here. */
  is_final?: boolean;
  is_sla_paused: boolean;
  sort_order?: number;
  is_active?: boolean;
  created_at: string;
};
export type AdminStatusListSerializersStatusPaginatedResponse = {
  meta: AdminStatusListSerializersStatusPaginationMeta;
  data: Status[];
};
export type AdminStatusListSerializersStatusPaginatedResponseRead = {
  meta: AdminStatusListSerializersStatusPaginationMeta;
  data: StatusRead[];
};
export type AdminStatusCreateSerializersStatusDetailResponse = {
  data: Status;
};
export type AdminStatusCreateSerializersStatusDetailResponseRead = {
  data: StatusRead;
};
export type SystemStateEnum = "open" | "active" | "waiting" | "done";
export type AdminStatusCreate = {
  name: string;
  color_hex?: string;
  is_final?: boolean;
  is_sla_paused?: boolean;
  system_state: SystemStateEnum;
  is_initial?: boolean;
  is_active?: boolean;
  sort_order?: number;
};
export type AdminStatusDetailSerializersStatusDetailResponse = {
  data: Status;
};
export type AdminStatusDetailSerializersStatusDetailResponseRead = {
  data: StatusRead;
};
export type AdminStatusUpdateSerializersStatusDetailResponse = {
  data: Status;
};
export type AdminStatusUpdateSerializersStatusDetailResponseRead = {
  data: StatusRead;
};
export type PatchedAdminStatusUpdate = {
  name?: string;
  color_hex?: string;
  is_final?: boolean;
  is_sla_paused?: boolean;
  system_state?: SystemStateEnum;
  is_initial?: boolean;
  is_active?: boolean;
  sort_order?: number;
};
export type AdminTeamListSerializersTeamPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type AdminTeamListSerializersTeamPaginationMeta = {
  pagination: AdminTeamListSerializersTeamPagination;
};
export type Team = {
  name: string;
  /** Stable machine-readable identifier used by the options API. */
  code: string;
  description?: string;
  /** Automatic assignment skips members who already hold this many open tickets (empty: no cap). */
  max_open_tickets_per_member?: number | null;
  is_active?: boolean;
};
export type TeamRead = {
  id: number;
  name: string;
  /** Stable machine-readable identifier used by the options API. */
  code: string;
  description?: string;
  lead: UserReferenceRead | null;
  members: UserReferenceRead[];
  assignment_strategy: ChoiceRead;
  /** Automatic assignment skips members who already hold this many open tickets (empty: no cap). */
  max_open_tickets_per_member?: number | null;
  is_active?: boolean;
  created_at: string;
};
export type AdminTeamListSerializersTeamPaginatedResponse = {
  meta: AdminTeamListSerializersTeamPaginationMeta;
  data: Team[];
};
export type AdminTeamListSerializersTeamPaginatedResponseRead = {
  meta: AdminTeamListSerializersTeamPaginationMeta;
  data: TeamRead[];
};
export type AdminTeamCreateSerializersTeamDetailResponse = {
  data: Team;
};
export type AdminTeamCreateSerializersTeamDetailResponseRead = {
  data: TeamRead;
};
export type AssignmentStrategyEnum = "manual" | "round_robin" | "load_balanced";
export type AdminTeamCreate = {
  name: string;
  code?: string;
  description?: string;
  lead_id?: number | null;
  member_ids?: number[];
  is_active?: boolean;
  /** How new unassigned tickets routed to the team are given to its members.
    
    * `manual` - Manual
    * `round_robin` - Round Robin
    * `load_balanced` - Load Balanced */
  assignment_strategy?: AssignmentStrategyEnum;
  /** Automatic assignment skips members holding this many open tickets; null means no cap. */
  max_open_tickets_per_member?: number | null;
};
export type AdminTeamDetailSerializersTeamDetailResponse = {
  data: Team;
};
export type AdminTeamDetailSerializersTeamDetailResponseRead = {
  data: TeamRead;
};
export type AdminTeamUpdateSerializersTeamDetailResponse = {
  data: Team;
};
export type AdminTeamUpdateSerializersTeamDetailResponseRead = {
  data: TeamRead;
};
export type PatchedAdminTeamUpdate = {
  name?: string;
  code?: string;
  description?: string;
  /** Null removes the team lead. */
  lead_id?: number | null;
  member_ids?: number[];
  is_active?: boolean;
  assignment_strategy?: AssignmentStrategyEnum;
  /** Automatic assignment skips members holding this many open tickets; null removes the cap. */
  max_open_tickets_per_member?: number | null;
};
export type TicketListSerializersTicketListPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type TicketListSerializersTicketListPaginationMeta = {
  pagination: TicketListSerializersTicketListPagination;
};
export type TicketList = {
  subject: string;
  /** Requester/agent-set target date, independent of the SLA. */
  due_date?: string | null;
  last_activity_at?: string;
  resolved_at?: string | null;
  closed_at?: string | null;
  version?: number;
};
export type SlaSummary = {};
export type SlaWindow = {};
export type SlaWindowRead = {
  state: ChoiceRead;
  due_at: string | null;
  breached_at: string | null;
};
export type SlaSummaryRead = {
  state: ChoiceRead;
  response: SlaWindowRead;
  resolution: SlaWindowRead;
  is_paused: boolean;
};
export type TicketListRead = {
  id: number;
  key: string;
  number: number;
  subject: string;
  ticket_type: ChoiceRead;
  source: ChoiceRead;
  impact: ChoiceRead | null;
  urgency: ChoiceRead | null;
  category: RelationRead | null;
  priority: RelationRead | null;
  status: RelationRead;
  requester: UserReferenceRead;
  assignee: UserReferenceRead | null;
  team: TeamSummaryRead | null;
  labels: RelationRead[];
  /** Requester/agent-set target date, independent of the SLA. */
  due_date?: string | null;
  created_at: string;
  updated_at: string;
  last_activity_at?: string;
  resolved_at?: string | null;
  closed_at?: string | null;
  sla: SlaSummaryRead;
  version?: number;
};
export type TicketListSerializersTicketListPaginatedResponse = {
  meta: TicketListSerializersTicketListPaginationMeta;
  data: TicketList[];
};
export type TicketListSerializersTicketListPaginatedResponseRead = {
  meta: TicketListSerializersTicketListPaginationMeta;
  data: TicketListRead[];
};
export type TicketDetail = {
  subject: string;
  description: string;
  /** Reference in an external system (vendor RMA / case number, legacy Jira key...). */
  external_reference?: string;
  /** Optional web app route path where the ticket or feedback was submitted. */
  page_path?: string;
  /** Requester/agent-set target date, independent of the SLA. */
  due_date?: string | null;
  last_activity_at?: string;
  first_response_at?: string | null;
  resolved_at?: string | null;
  closed_at?: string | null;
  reopen_count?: number;
  resolution_summary?: string;
  root_cause?: string;
  csat_score?: number | null;
  csat_comment?: string;
  csat_submitted_at?: string | null;
  version?: number;
};
export type TicketRef = {};
export type TicketRefRead = {
  id: number;
  name: string;
};
export type TicketLink = {};
export type TicketLinkRead = {
  id: number;
  link_type: ChoiceRead;
  direction: string;
  label: string;
  ticket: TicketRefRead;
  /** Workflow status of the linked ticket. */
  ticket_status: RelationRead;
  /** System state of the linked ticket's status (open, active, waiting, done). */
  ticket_system_state: ChoiceRead;
  created_at: string;
};
export type Watcher = {};
export type WatcherRead = {
  user: UserReferenceRead;
  created_at: string;
};
export type AvailableTicketTransition = {};
export type AvailableTicketTransitionRead = {
  id: number;
  status: RelationRead;
  system_state: ChoiceRead;
  is_final: boolean;
  is_sla_paused: boolean;
  is_reason_required: boolean;
  is_resolution_required: boolean;
  is_reopen: boolean;
};
export type TicketResourceLink = {
  is_active?: boolean;
  unlinked_at?: string | null;
  unlink_reason?: string;
};
export type LinkedResource = {};
export type LinkedResourceRead = {
  id: string;
  name: string;
  type: ResourceTypeEnum;
};
export type TicketResourceLinkRead = {
  id: number;
  resource: LinkedResourceRead;
  snapshot: {
    [key: string]: any;
  };
  is_active?: boolean;
  linked_at: string;
  linked_by: UserReferenceRead;
  unlinked_at?: string | null;
  unlinked_by: UserReferenceRead | null;
  unlink_reason?: string;
  badge: ChoiceRead | null;
};
export type TicketDetailRead = {
  id: number;
  key: string;
  number: number;
  subject: string;
  description: string;
  ticket_type: ChoiceRead;
  source: ChoiceRead;
  impact: ChoiceRead | null;
  urgency: ChoiceRead | null;
  /** Reference in an external system (vendor RMA / case number, legacy Jira key...). */
  external_reference?: string;
  /** Optional web app route path where the ticket or feedback was submitted. */
  page_path?: string;
  client_context: {
    [key: string]: string;
  };
  /** Requester/agent-set target date, independent of the SLA. */
  due_date?: string | null;
  category: RelationRead | null;
  priority: RelationRead | null;
  status: RelationRead;
  requester: UserReferenceRead;
  created_by: UserReferenceRead;
  assignee: UserReferenceRead | null;
  team: TeamSummaryRead | null;
  labels: RelationRead[];
  parent: TicketRefRead | null;
  children: TicketRefRead[];
  ticket_links: TicketLinkRead[];
  watchers: WatcherRead[];
  status_system_state: ChoiceRead;
  is_status_final: boolean;
  available_transitions: AvailableTicketTransitionRead[];
  is_watching: boolean;
  can_submit_csat: boolean;
  created_at: string;
  updated_at: string;
  last_activity_at?: string;
  first_response_at?: string | null;
  resolved_at?: string | null;
  closed_at?: string | null;
  resolved_by: UserReferenceRead | null;
  reopen_count?: number;
  resolution_code: ChoiceRead | null;
  resolution_summary?: string;
  root_cause?: string;
  csat_score?: number | null;
  csat_comment?: string;
  csat_submitted_at?: string | null;
  sla: SlaSummaryRead;
  version?: number;
  resource_links: TicketResourceLinkRead[];
  comments: {
    [key: string]: any;
  }[];
  attachments: {
    [key: string]: any;
  }[];
  activities: {
    [key: string]: any;
  }[];
};
export type TicketCreateSerializersTicketDetailDetailResponse = {
  data: TicketDetail;
};
export type TicketCreateSerializersTicketDetailDetailResponseRead = {
  data: TicketDetailRead;
};
export type UrgencyEnum = "1" | "2" | "3";
export type SourceEnum = "web" | "email" | "phone" | "walk_in" | "api";
export type LinkedResourceItem = {
  resource_type: ResourceTypeEnum;
  resource_id: string;
};
export type TicketCreateRequest = {
  subject: string;
  description: string;
  /** Optional: resolves to a matching active category or General when omitted. */
  category_id?: number | null;
  /** Optional: derived from impact/urgency, then the default priority, when omitted. */
  priority_id?: number | null;
  ticket_type?: TicketTypeEnum;
  impact?: UrgencyEnum | BlankEnum;
  urgency?: UrgencyEnum | BlankEnum;
  source?: SourceEnum;
  external_reference?: string;
  /** Optional relative web app route (e.g. /booking-calendar) where the ticket was opened. */
  page_path?: string;
  /** Optional non-sensitive client diagnostics (browser, os, viewport, theme, app_version, language). */
  client_context?: {
    [key: string]: string;
  };
  due_date?: string | null;
  team_id?: number | null;
  /** Existing label ids to tag the ticket with (REL-9). */
  label_ids?: number[];
  parent_key?: string | null;
  watcher_ids?: number[];
  linked_resources?: LinkedResourceItem[];
  assignee_id?: number | null;
  on_behalf_of_id?: number | null;
  idempotency_key?: string | null;
};
export type TicketDetailSerializersTicketDetailDetailResponse = {
  data: TicketDetail;
};
export type TicketDetailSerializersTicketDetailDetailResponseRead = {
  data: TicketDetailRead;
};
export type TicketUpdateSerializersTicketDetailDetailResponse = {
  data: TicketDetail;
};
export type TicketUpdateSerializersTicketDetailDetailResponseRead = {
  data: TicketDetailRead;
};
export type PatchedTicketUpdateRequest = {
  version?: number;
  subject?: string;
  description?: string;
  category_id?: number;
  priority_id?: number;
  ticket_type?: TicketTypeEnum;
  impact?: UrgencyEnum | BlankEnum;
  urgency?: UrgencyEnum | BlankEnum;
  external_reference?: string;
  due_date?: string | null;
  team_id?: number | null;
  /** Existing label ids; replaces the ticket's labels (REL-9). */
  label_ids?: number[];
  parent_key?: string | null;
};
export type TicketAssignSerializersTicketDetailDetailResponse = {
  data: TicketDetail;
};
export type TicketAssignSerializersTicketDetailDetailResponseRead = {
  data: TicketDetailRead;
};
export type TicketAssignRequest = {
  assignee_id: number | null;
  version?: number | null;
};
export type TicketCsatSerializersTicketDetailDetailResponse = {
  data: TicketDetail;
};
export type TicketCsatSerializersTicketDetailDetailResponseRead = {
  data: TicketDetailRead;
};
export type CsatRequest = {
  score: number;
  comment?: string;
};
export type TicketTransitionSerializersTicketDetailDetailResponse = {
  data: TicketDetail;
};
export type TicketTransitionSerializersTicketDetailDetailResponseRead = {
  data: TicketDetailRead;
};
export type ResolutionCodeEnum =
  | "fixed"
  | "workaround"
  | "cannot_reproduce"
  | "duplicate"
  | "wont_fix"
  | "user_error"
  | "vendor"
  | "fulfilled"
  | "partially_fulfilled"
  | "guidance_provided"
  | "change_implemented"
  | "declined"
  | "withdrawn";
export type TicketTransitionRequest = {
  to_status_id: number;
  version: number;
  reason?: string;
  resolution_summary?: string;
  root_cause?: string;
  resolution_code?: ResolutionCodeEnum | BlankEnum;
};
export type TicketActivityListSerializersTicketActivityPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type TicketActivityListSerializersTicketActivityPaginationMeta = {
  pagination: TicketActivityListSerializersTicketActivityPagination;
};
export type TicketActivity = {
  actor_name: string;
  payload?: any;
};
export type TicketActivityRead = {
  id: number;
  event_type: ChoiceRead;
  actor_name: string;
  occurred_at: string;
  payload?: any;
  correlation_key: string;
};
export type TicketActivityListSerializersTicketActivityPaginatedResponse = {
  meta: TicketActivityListSerializersTicketActivityPaginationMeta;
  data: TicketActivity[];
};
export type TicketActivityListSerializersTicketActivityPaginatedResponseRead = {
  meta: TicketActivityListSerializersTicketActivityPaginationMeta;
  data: TicketActivityRead[];
};
export type TicketAttachment = {
  content_type: string;
  /** Restricted attachments are visible only to service desk agents and administrators. */
  is_restricted?: boolean;
};
export type TicketAttachmentRead = {
  id: number;
  name: string;
  content_type: string;
  size_bytes: number;
  status: ChoiceRead;
  /** Restricted attachments are visible only to service desk agents and administrators. */
  is_restricted?: boolean;
  created_at: string;
  uploaded_by: UserReferenceRead;
  download_url: string;
};
export type TicketAttachmentCreateSerializersTicketAttachmentDetailResponse = {
  data: TicketAttachment;
};
export type TicketAttachmentCreateSerializersTicketAttachmentDetailResponseRead =
  {
    data: TicketAttachmentRead;
  };
export type AttachmentUploadRequest = {
  file: Blob;
  comment_id?: number | null;
  is_restricted?: boolean;
};
export type TicketAttachmentDetailSerializersTicketAttachmentDetailResponse = {
  data: TicketAttachment;
};
export type TicketAttachmentDetailSerializersTicketAttachmentDetailResponseRead =
  {
    data: TicketAttachmentRead;
  };
export type TicketCommentListSerializersTicketCommentPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type TicketCommentListSerializersTicketCommentPaginationMeta = {
  pagination: TicketCommentListSerializersTicketCommentPagination;
};
export type TicketComment = {
  body: string;
  edited_at?: string | null;
};
export type TicketCommentRead = {
  id: number;
  author: UserReferenceRead;
  body: string;
  visibility: ChoiceRead;
  created_at: string;
  edited_at?: string | null;
};
export type TicketCommentListSerializersTicketCommentPaginatedResponse = {
  meta: TicketCommentListSerializersTicketCommentPaginationMeta;
  data: TicketComment[];
};
export type TicketCommentListSerializersTicketCommentPaginatedResponseRead = {
  meta: TicketCommentListSerializersTicketCommentPaginationMeta;
  data: TicketCommentRead[];
};
export type TicketCommentCreateSerializersTicketCommentDetailResponse = {
  data: TicketComment;
};
export type TicketCommentCreateSerializersTicketCommentDetailResponseRead = {
  data: TicketCommentRead;
};
export type VisibilityEnum = "public" | "internal";
export type CommentCreateRequest = {
  body: string;
  visibility?: VisibilityEnum;
};
export type TicketCommentDetailSerializersTicketCommentDetailResponse = {
  data: TicketComment;
};
export type TicketCommentDetailSerializersTicketCommentDetailResponseRead = {
  data: TicketCommentRead;
};
export type TicketCommentUpdateSerializersTicketCommentDetailResponse = {
  data: TicketComment;
};
export type TicketCommentUpdateSerializersTicketCommentDetailResponseRead = {
  data: TicketCommentRead;
};
export type PatchedCommentUpdateRequest = {
  body?: string;
};
export type TicketLinkListSerializersTicketLinkPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type TicketLinkListSerializersTicketLinkPaginationMeta = {
  pagination: TicketLinkListSerializersTicketLinkPagination;
};
export type TicketLinkListSerializersTicketLinkPaginatedResponse = {
  meta: TicketLinkListSerializersTicketLinkPaginationMeta;
  data: TicketLink[];
};
export type TicketLinkListSerializersTicketLinkPaginatedResponseRead = {
  meta: TicketLinkListSerializersTicketLinkPaginationMeta;
  data: TicketLinkRead[];
};
export type TicketLinkCreateSerializersTicketLinkDetailResponse = {
  data: TicketLink;
};
export type TicketLinkCreateSerializersTicketLinkDetailResponseRead = {
  data: TicketLinkRead;
};
export type LinkTypeEnum = "relates_to" | "duplicates" | "blocks" | "caused_by";
export type TicketLinkRequest = {
  target_key: string;
  link_type: LinkTypeEnum;
};
export type TicketLinkDetailSerializersTicketLinkDetailResponse = {
  data: TicketLink;
};
export type TicketLinkDetailSerializersTicketLinkDetailResponseRead = {
  data: TicketLinkRead;
};
export type TicketResourceLinkCreateSerializersTicketResourceLinkDetailResponse =
  {
    data: TicketResourceLink;
  };
export type TicketResourceLinkCreateSerializersTicketResourceLinkDetailResponseRead =
  {
    data: TicketResourceLinkRead;
  };
export type LinkResourceRequest = {
  resource_type: ResourceTypeEnum;
  resource_id: string;
};
export type TicketWatcherAddSerializersWatcherDetailResponse = {
  data: Watcher;
};
export type TicketWatcherAddSerializersWatcherDetailResponseRead = {
  data: WatcherRead;
};
export type WatcherRequest = {
  /** Defaults to the caller. */
  user_id?: number | null;
};
export type TicketWorkLogListWorkLogsTicketWorkLogPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type TicketWorkLogListWorkLogsTicketWorkLogPaginationMeta = {
  pagination: TicketWorkLogListWorkLogsTicketWorkLogPagination;
};
export type TicketWorkLog = {
  /** Effort spent in whole minutes (1 to 14,400). */
  time_spent_minutes: number;
};
export type TicketWorkLogRead = {
  id: number;
  author: UserReferenceRead;
  /** Effort spent in whole minutes (1 to 14,400). */
  time_spent_minutes: number;
  started_at: string;
  description: string;
  created_at: string;
  updated_at: string;
  can_manage: boolean;
  etag: string;
};
export type TicketWorkLogListWorkLogsTicketWorkLogPaginatedResponse = {
  meta: TicketWorkLogListWorkLogsTicketWorkLogPaginationMeta;
  data: TicketWorkLog[];
};
export type TicketWorkLogListWorkLogsTicketWorkLogPaginatedResponseRead = {
  meta: TicketWorkLogListWorkLogsTicketWorkLogPaginationMeta;
  data: TicketWorkLogRead[];
};
export type TicketWorkLogCreateWorkLogsTicketWorkLogDetailResponse = {
  data: TicketWorkLog;
};
export type TicketWorkLogCreateWorkLogsTicketWorkLogDetailResponseRead = {
  data: TicketWorkLogRead;
};
export type WorkLogRequest = {
  time_spent_minutes: number;
  started_at?: string;
  description?: string;
};
export type TicketWorkLogDetailWorkLogsTicketWorkLogDetailResponse = {
  data: TicketWorkLog;
};
export type TicketWorkLogDetailWorkLogsTicketWorkLogDetailResponseRead = {
  data: TicketWorkLogRead;
};
export type TicketWorkLogUpdateWorkLogsTicketWorkLogDetailResponse = {
  data: TicketWorkLog;
};
export type TicketWorkLogUpdateWorkLogsTicketWorkLogDetailResponseRead = {
  data: TicketWorkLogRead;
};
export type PatchedWorkLogRequest = {
  time_spent_minutes?: number;
  started_at?: string;
  description?: string;
};
export type QueueStatsPriorityItem = {
  /** Rank of the priority for ordering. */
  rank: number;
  /** Number of open tickets with this priority. */
  count: number;
};
export type QueueStatsPriorityItemRead = {
  /** The ticket priority (REL-14). */
  priority: RelationRead;
  /** Rank of the priority for ordering. */
  rank: number;
  /** Number of open tickets with this priority. */
  count: number;
};
export type QueueStatsTeamItem = {
  /** Number of open tickets assigned to this team. */
  count: number;
};
export type QueueStatsTeamItemRead = {
  /** The service desk team, or null if unassigned (REL-14). */
  team: RelationRead | null;
  /** Number of open tickets assigned to this team. */
  count: number;
};
export type QueueStatsAssigneeItem = {
  /** Number of open tickets assigned to this user. */
  count: number;
};
export type QueueStatsAssigneeItemRead = {
  /** The assigned user (REL-14). */
  assignee: UserReferenceRead;
  /** Number of open tickets assigned to this user. */
  count: number;
};
export type QueueStatsSla = {
  /** Count of tickets that breached response SLA. */
  response_breached: number;
  /** Count of tickets that breached resolution SLA. */
  resolution_breached: number;
  /** Count of open tickets overdue for resolution. */
  overdue_resolution: number;
  /** Count of tickets currently in SLA pause. */
  paused: number;
};
export type QueueStats = {
  /** Window in days used for recent throughput metrics. */
  window_days: number;
  /** Total number of active, non-done tickets. */
  open_total: number;
  /** Total number of tickets without an assignee. */
  unassigned: number;
  /** Total number of open tickets assigned to the calling agent. */
  mine_open: number;
  /** Unfinished tickets past their resolution SLA (running, SLA-bound types) or their due date; the same tickets the list returns for `overdue=true`. */
  overdue: number;
  /** Ticket count grouped by system state. */
  by_state: {
    [key: string]: number;
  };
  /** Open ticket count grouped by ticket type. */
  by_type: {
    [key: string]: number;
  };
  /** Breakdown of open tickets by priority. */
  by_priority: QueueStatsPriorityItem[];
  /** Breakdown of open tickets by team. */
  by_team: QueueStatsTeamItem[];
  /** Breakdown of open tickets by assignee (top 20). */
  by_assignee: QueueStatsAssigneeItem[];
  /** Current SLA breach and pause counters. */
  sla: QueueStatsSla;
  /** Total tickets created within the window. */
  created: number;
  /** Total tickets resolved within the window. */
  resolved: number;
  /** Total tickets reopened within the window. */
  reopened: number;
  /** Average first response time in minutes. */
  avg_first_response_minutes: number | null;
  /** Average resolution time in minutes. */
  avg_resolution_minutes: number | null;
  /** Average CSAT rating within the window (1.0 to 5.0). */
  csat_average: number | null;
  /** Number of CSAT ratings submitted within the window. */
  csat_responses: number;
};
export type QueueStatsRead = {
  /** Window in days used for recent throughput metrics. */
  window_days: number;
  /** Total number of active, non-done tickets. */
  open_total: number;
  /** Total number of tickets without an assignee. */
  unassigned: number;
  /** Total number of open tickets assigned to the calling agent. */
  mine_open: number;
  /** Unfinished tickets past their resolution SLA (running, SLA-bound types) or their due date; the same tickets the list returns for `overdue=true`. */
  overdue: number;
  /** Ticket count grouped by system state. */
  by_state: {
    [key: string]: number;
  };
  /** Open ticket count grouped by ticket type. */
  by_type: {
    [key: string]: number;
  };
  /** Breakdown of open tickets by priority. */
  by_priority: QueueStatsPriorityItemRead[];
  /** Breakdown of open tickets by team. */
  by_team: QueueStatsTeamItemRead[];
  /** Breakdown of open tickets by assignee (top 20). */
  by_assignee: QueueStatsAssigneeItemRead[];
  /** Current SLA breach and pause counters. */
  sla: QueueStatsSla;
  /** Total tickets created within the window. */
  created: number;
  /** Total tickets resolved within the window. */
  resolved: number;
  /** Total tickets reopened within the window. */
  reopened: number;
  /** Average first response time in minutes. */
  avg_first_response_minutes: number | null;
  /** Average resolution time in minutes. */
  avg_resolution_minutes: number | null;
  /** Average CSAT rating within the window (1.0 to 5.0). */
  csat_average: number | null;
  /** Number of CSAT ratings submitted within the window. */
  csat_responses: number;
};
export type ServiceDeskQueueStatsSerializersQueueStatsDetailResponse = {
  data: QueueStats;
};
export type ServiceDeskQueueStatsSerializersQueueStatsDetailResponseRead = {
  data: QueueStatsRead;
};
export type WorkLogReportListWorkLogsWorkLogReportEntryPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type WorkLogReportListWorkLogsWorkLogReportEntryPaginationMeta = {
  pagination: WorkLogReportListWorkLogsWorkLogReportEntryPagination;
};
export type WorkLogReportEntry = {
  /** Effort spent in whole minutes (1 to 14,400). */
  time_spent_minutes: number;
};
export type WorkLogTicket = {};
export type WorkLogTicketRead = {
  id: number;
  key: string;
  subject: string;
};
export type WorkLogReportEntryRead = {
  id: number;
  author: UserReferenceRead;
  /** Effort spent in whole minutes (1 to 14,400). */
  time_spent_minutes: number;
  started_at: string;
  description: string;
  created_at: string;
  updated_at: string;
  can_manage: boolean;
  etag: string;
  ticket: WorkLogTicketRead;
};
export type WorkLogReportListWorkLogsWorkLogReportEntryPaginatedResponse = {
  meta: WorkLogReportListWorkLogsWorkLogReportEntryPaginationMeta;
  data: WorkLogReportEntry[];
};
export type WorkLogReportListWorkLogsWorkLogReportEntryPaginatedResponseRead = {
  meta: WorkLogReportListWorkLogsWorkLogReportEntryPaginationMeta;
  data: WorkLogReportEntryRead[];
};
export type WorkLogContributorsWorkLogsWorkLogContributorPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type WorkLogContributorsWorkLogsWorkLogContributorPaginationMeta = {
  pagination: WorkLogContributorsWorkLogsWorkLogContributorPagination;
};
export type WorkLogContributor = {};
export type WorkLogContributorRead = {
  id: number;
  name: string;
  total_minutes: number;
  entry_count: number;
  ticket_count: number;
};
export type WorkLogContributorsWorkLogsWorkLogContributorPaginatedResponse = {
  meta: WorkLogContributorsWorkLogsWorkLogContributorPaginationMeta;
  data: WorkLogContributor[];
};
export type WorkLogContributorsWorkLogsWorkLogContributorPaginatedResponseRead =
  {
    meta: WorkLogContributorsWorkLogsWorkLogContributorPaginationMeta;
    data: WorkLogContributorRead[];
  };
export type WorkLogReportSummary = {};
export type WorkLogReportSummaryRead = {
  total_minutes: number;
  my_minutes: number;
  entry_count: number;
  ticket_count: number;
  contributor_count: number;
};
export type WorkLogReportSummaryWorkLogsWorkLogReportSummaryDetailResponse = {
  data: WorkLogReportSummary;
};
export type WorkLogReportSummaryWorkLogsWorkLogReportSummaryDetailResponseRead =
  {
    data: WorkLogReportSummaryRead;
  };
export type UserGroupListApiUserGroupPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type UserGroupListApiUserGroupPaginationMeta = {
  pagination: UserGroupListApiUserGroupPagination;
};
export type UserGroup = {};
export type UserGroupRead = {
  id: number;
  name: string;
  user_count: number;
  users_url: string;
};
export type UserGroupListApiUserGroupPaginatedResponse = {
  meta: UserGroupListApiUserGroupPaginationMeta;
  data: UserGroup[];
};
export type UserGroupListApiUserGroupPaginatedResponseRead = {
  meta: UserGroupListApiUserGroupPaginationMeta;
  data: UserGroupRead[];
};
export type UserGroupMemberListApiUserGroupMemberPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type UserGroupMemberListApiUserGroupMemberPaginationMeta = {
  pagination: UserGroupMemberListApiUserGroupMemberPagination;
};
export type UserGroupMember = {};
export type UserGroupMemberRead = {
  id: number;
  name: string;
};
export type UserGroupMemberListApiUserGroupMemberPaginatedResponse = {
  meta: UserGroupMemberListApiUserGroupMemberPaginationMeta;
  data: UserGroupMember[];
};
export type UserGroupMemberListApiUserGroupMemberPaginatedResponseRead = {
  meta: UserGroupMemberListApiUserGroupMemberPaginationMeta;
  data: UserGroupMemberRead[];
};
export type UsersSerializersUserPagination = {
  count: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
};
export type UsersSerializersUserPaginationMeta = {
  pagination: UsersSerializersUserPagination;
};
export type User = {
  /** Required. 150 characters or fewer. Letters, digits and @/./+/-/_ only. */
  username: string;
  display_name?: string;
};
export type UserRead = {
  id: number;
  /** Required. 150 characters or fewer. Letters, digits and @/./+/-/_ only. */
  username: string;
  display_name?: string;
  avatar_url: string | null;
};
export type UsersSerializersUserPaginatedResponse = {
  meta: UsersSerializersUserPaginationMeta;
  data: User[];
};
export type UsersSerializersUserPaginatedResponseRead = {
  meta: UsersSerializersUserPaginationMeta;
  data: UserRead[];
};
export type UserSerializersUserDetailResponse = {
  data: User;
};
export type UserSerializersUserDetailResponseRead = {
  data: UserRead;
};
export type PatchedUpdateUser = {
  display_name?: string;
  name?: string;
  department?: string;
};
export type UserAvatarRead = {};
export type UserAvatarReadRead = {
  avatar_url: string | null;
};
export type UserAvatarSerializersUserAvatarReadDetailResponse = {
  data: UserAvatarRead;
};
export type UserAvatarSerializersUserAvatarReadDetailResponseRead = {
  data: UserAvatarReadRead;
};
export type UserAvatarUpload = {
  avatar: Blob;
};
export type UserWithPermission = {
  /** Required. 150 characters or fewer. Letters, digits and @/./+/-/_ only. */
  username: string;
  display_name?: string;
};
export type GroupPermission = {
  name: string;
};
export type GroupPermissionRead = {
  id: number;
  name: string;
};
export type EffectiveRoles = {};
export type EffectiveRolesRead = {
  labs: string[];
};
export type EffectivePermissions = {};
export type EffectivePermissionsRead = {
  /** Effective Labs permissions (`value` is the code, `label` describes it), sorted by code. Show or hide actions with these; the server decides. Codes: docs/architecture/access-matrix.md. */
  labs: ChoiceRead[];
};
export type UserWithPermissionRead = {
  id: number;
  /** Required. 150 characters or fewer. Letters, digits and @/./+/-/_ only. */
  username: string;
  display_name?: string;
  avatar_url: string | null;
  groups: GroupPermissionRead[];
  effective_roles: EffectiveRolesRead;
  effective_permissions: EffectivePermissionsRead;
};
export type CurrentUserSerializersUserWithPermissionDetailResponse = {
  data: UserWithPermission;
};
export type CurrentUserSerializersUserWithPermissionDetailResponseRead = {
  data: UserWithPermissionRead;
};
export type ModeEnum = "delta" | "reset";
export type OpEnum = "upsert" | "delete";
export type ChangeItem = {
  version: number;
  op: OpEnum;
  key: string;
  state?: string;
  data?: {
    [key: string]: any;
  };
};
export type ChangesResponseData = {
  backend_id: string;
  entity_type: string;
  epoch: string;
  mode: ModeEnum;
  version?: number;
  head_version: number;
  has_more?: boolean;
  oldest_retained_version?: number;
  changes?: ChangeItem[];
  reason?: string;
};
export type ChangesResponse = {
  data: ChangesResponseData;
};
export type DigestResponseData = {
  entity_type: string;
  epoch: string;
  version: number;
  count: number;
  checksum: string;
};
export type DigestResponse = {
  data: DigestResponseData;
};
export type SyncStreamEntityInfo = {
  version: number;
  epoch: string;
};
export type SyncStreamLimits = {
  snapshot_max_limit: number;
  changes_max_limit: number;
  longpoll_max_wait_s: number;
};
export type SyncInfoResponseData = {
  backend_id: string;
  server_time: string;
  entities: {
    [key: string]: SyncStreamEntityInfo;
  };
  limits: SyncStreamLimits;
};
export type SyncInfoResponse = {
  data: SyncInfoResponseData;
};
export type SnapshotItem = {
  key: string;
  version: number;
  state: string;
  data: {
    [key: string]: any;
  };
};
export type SnapshotResponseData = {
  backend_id: string;
  entity_type: string;
  epoch: string;
  head_version: number;
  items: SnapshotItem[];
  next_after: string | null;
};
export type SnapshotResponse = {
  data: SnapshotResponseData;
};
export const {
  useAgentCheckInBookingMutation,
  useAgentCompleteBookingMutation,
  useAgentExtendBookingMutation,
  useAgentValidateBookingMutation,
  useAgentDeviceObservationsActionsReportCreateMutation,
  useEnrollAgentMutation,
  useAgentReportActivityMutation,
  useAgentReportComputingProfileMutation,
  useAgentHeartbeatMutation,
  useGetAgentInfoQuery,
  useAgentLicenseChecksRetrieveQuery,
  useAgentLicenseChecksActionsReportCreateByCheckKeyMutation,
  useAgentMonitoringPolicyRetrieveQuery,
  useAgentRecordSessionLogMutation,
  useAgentReportStorageQuotasMutation,
  useAgentTelemetryConfigRetrieveQuery,
  useAgentTelemetryDiscoveriesCreateMutation,
  useAgentTelemetrySamplesBulkCreateMutation,
  useAgentCheckUserAccessMutation,
  useAadLoginCreateMutation,
  useListAgentsQuery,
  useCreateAgentGrantMutation,
  useGetAgentDetailQuery,
  useDecommissionAgentMutation,
  useRevokeAgentMutation,
  useListAgentGrantsQuery,
  useCreateAgentRecoveryGrantMutation,
  useRevokeAgentGrantMutation,
  useBenchBookingCalendarFeedIcsQuery,
  useCsrfTokenRetrieveQuery,
  useLabsAnalyticsBenchGroupRetrieveQuery,
  useLabsAnalyticsBookedVsUsedRetrieveQuery,
  useLabsAnalyticsBookingRetrieveQuery,
  useLabsAnalyticsEquipmentAvailabilityRetrieveQuery,
  useLabsAnalyticsFinanceExpenseTypeBreakdownRetrieveQuery,
  useLabsAnalyticsFinanceMonthlyTrendsRetrieveQuery,
  useLabsAnalyticsFinanceSummaryRetrieveQuery,
  useLabsAnalyticsLabCountRetrieveQuery,
  useLabsAnalyticsLabEfficiencyRetrieveQuery,
  useLabsAnalyticsLabEquipmentStatusRetrieveQuery,
  useLabsAnalyticsLabUsageByTimeframeRetrieveQuery,
  useLabsAnalyticsLabVisitsRetrieveQuery,
  useLabsAnalyticsLabVisitsCreateMutation,
  useLabsAnalyticsNoShowsRetrieveQuery,
  useLabsAnalyticsProjectUsageRetrieveQuery,
  useLabsAnalyticsStorageQuotaRetrieveQuery,
  useLabsAnalyticsStorageQuotaCreateMutation,
  useLabsAnalyticsUserBookingEfficiencyRetrieveQuery,
  useLabsAnalyticsUserCountRetrieveQuery,
  useLabsAnalyticsUserLabUsageRetrieveQuery,
  useLabsAuditCatalogRetrieveQuery,
  useLabsAuditSessionsRetrieveQuery,
  useLabsAuditSessionsCreateMutation,
  useLabsAuditSessionsRetrieveBySessionIdQuery,
  useLabsAuditSessionsPartialUpdateBySessionIdMutation,
  useLabsAuditSessionsActionsCancelCreateBySessionIdMutation,
  useLabsAuditSessionsActionsCompleteCreateBySessionIdMutation,
  useLabsAuditSessionsItemsRetrieveBySessionIdQuery,
  useLabsAuditSessionsScansCreateBySessionIdMutation,
  useLabsAuditSessionsSummaryRetrieveBySessionIdQuery,
  useLabsAuditSessionsPreviewRetrieveQuery,
  useLabsAuditsRetrieveQuery,
  useLabsAuditsRetrieveByAuditIdQuery,
  useLabsAuditsPartialUpdateByAuditIdMutation,
  useLabsAuditsDestroyByAuditIdMutation,
  useLabsBenchBookingSeriesCreateMutation,
  useLabsBenchBookingSeriesRetrieveBySeriesIdQuery,
  useLabsBenchBookingSeriesActionsCancelCreateBySeriesIdMutation,
  useLabsBenchBookingSeriesActionsCheckCreateMutation,
  useLabsBenchBookingsRetrieveQuery,
  useLabsBenchBookingsCreateMutation,
  useLabsBenchBookingsRetrieveByBookingIdQuery,
  useLabsBenchBookingsPartialUpdateByBookingIdMutation,
  useLabsBenchBookingsActionsApproveCreateByBookingIdMutation,
  useLabsBenchBookingsActionsCancelCreateByBookingIdMutation,
  useLabsBenchBookingsActionsCompleteCreateByBookingIdMutation,
  useLabsBenchBookingsActionsFollowCreateByBookingIdMutation,
  useLabsBenchBookingsActionsRejectCreateByBookingIdMutation,
  useLabsBenchBookingsActionsCheckCreateMutation,
  useLabsBenchBookingsCalendarFeedRetrieveQuery,
  useLabsBenchBookingsCalendarFeedActionsDisableCreateMutation,
  useLabsBenchBookingsCalendarFeedActionsResetCreateMutation,
  useLabsBenchBookingsCodeRetrieveByBookingCodeQuery,
  useLabsBenchBookingsCodePartialUpdateByBookingCodeMutation,
  useLabsBenchBookingsCodeActionsCancelCreateByBookingCodeMutation,
  useLabsBenchBookingsPolicyRetrieveQuery,
  useLabsBenchBookingsReferenceDataProjectsRetrieveQuery,
  useLabsBenchBookingsReferenceDataProjectsCreateMutation,
  useLabsBenchBookingsReferenceDataProjectsRetrieveByReferenceIdQuery,
  useLabsBenchGroupsRetrieveQuery,
  useLabsBenchGroupsCreateMutation,
  useLabsBenchGroupsRetrieveByReferenceIdQuery,
  useLabsBenchGroupsPartialUpdateByReferenceIdMutation,
  useLabsBenchGroupsDestroyByReferenceIdMutation,
  useLabsBenchGroupsOptionsRetrieveQuery,
  useLabsBenchSetupTemplatesRetrieveQuery,
  useLabsBenchSetupTemplatesCreateMutation,
  useLabsBenchSetupTemplatesRetrieveByTemplateIdQuery,
  useLabsBenchSetupTemplatesUpdateByTemplateIdMutation,
  useLabsBenchSetupTemplatesDestroyByTemplateIdMutation,
  useLabsBenchSetupTemplatesCheckRetrieveByTemplateIdQuery,
  useLabsBenchSlotWatchesRetrieveQuery,
  useLabsBenchSlotWatchesCreateMutation,
  useLabsBenchSlotWatchesRetrieveByWatchIdQuery,
  useLabsBenchSlotWatchesActionsCancelCreateByWatchIdMutation,
  useLabsBenchTypesRetrieveQuery,
  useLabsBenchTypesCreateMutation,
  useLabsBenchTypesRetrieveByReferenceIdQuery,
  useLabsBenchTypesPartialUpdateByReferenceIdMutation,
  useLabsBenchTypesDestroyByReferenceIdMutation,
  useLabsBenchTypesOptionsRetrieveQuery,
  useLabsBenchesRetrieveQuery,
  useLabsBenchesCreateMutation,
  useLabsBenchesRetrieveByBenchIdQuery,
  useLabsBenchesUpdateByBenchIdMutation,
  useLabsBenchesPartialUpdateByBenchIdMutation,
  useLabsBenchesDestroyByBenchIdMutation,
  useLabsBenchesActionsChangeLifecycleCreateByBenchIdMutation,
  useLabsBenchesActionsFavoriteCreateByBenchIdMutation,
  useLabsBenchesActionsFavoriteDestroyByBenchIdMutation,
  useLabsBenchesActionsForceDeleteCreateByBenchIdMutation,
  useLabsBenchesActionsPlaceCreateByBenchIdMutation,
  useLabsBenchesActionsPlacePartialUpdateByBenchIdMutation,
  useLabsBenchesEquipmentRetrieveByBenchIdQuery,
  useLabsBenchesEquipmentCandidatesRetrieveByBenchIdQuery,
  useLabsBenchesImageRetrieveByBenchIdQuery,
  useLabsBenchesImageUpdateByBenchIdMutation,
  useLabsBenchesImageDestroyByBenchIdMutation,
  useLabsBenchesLayoutRetrieveByBenchIdQuery,
  useLabsBenchesLayoutUpdateByBenchIdMutation,
  useLabsBenchesAssessmentRetrieveByIdQuery,
  useLabsBenchesProfileRetrieveByIdQuery,
  useLabsBenchesVisualModelRetrieveByIdQuery,
  useLabsBenchesVisualModelUpdateByIdMutation,
  useLabsBenchesWeeklyUsageRetrieveByIdQuery,
  useLabsBenchesMappingRetrieveByResourceIdQuery,
  useLabsBenchesAvailabilityRetrieveQuery,
  useLabsBenchesBookingChoicesRetrieveQuery,
  useLabsBenchesFiltersRetrieveQuery,
  useLabsBenchesOptionsRetrieveQuery,
  useLabsBenchesReferenceDataRetrieveQuery,
  useLabsBenchesReferenceDataGroupsRetrieveQuery,
  useLabsBenchesReferenceDataGroupsCreateMutation,
  useLabsBenchesReferenceDataGroupsRetrieveByReferenceIdQuery,
  useLabsBenchesReferenceDataTypesRetrieveQuery,
  useLabsBenchesReferenceDataTypesCreateMutation,
  useLabsBenchesReferenceDataTypesRetrieveByReferenceIdQuery,
  useLabsBenchesStatusSummaryRetrieveQuery,
  useLabsBuildingsRetrieveQuery,
  useLabsBuildingsRetrieveByBuildingIdQuery,
  useLabsBuildingsOptionsRetrieveQuery,
  useLabsCitiesRetrieveQuery,
  useLabsCitiesRetrieveByCityIdQuery,
  useLabsCitiesOptionsRetrieveQuery,
  useLabsCountriesRetrieveQuery,
  useLabsCountriesRetrieveByCountryIdQuery,
  useLabsCountriesOptionsRetrieveQuery,
  useLabsCurrenciesRetrieveQuery,
  useLabsDashboardRetrieveQuery,
  useLabsDashboardBenchesRetrieveByBenchIdQuery,
  useLabsDashboardRoomsRetrieveQuery,
  useLabsDashboardRoomsLayoutRetrieveByResourceIdQuery,
  useLabsDashboardSummaryRetrieveQuery,
  useLabsDcimContainmentZonesPartialUpdateByZoneIdMutation,
  useLabsDcimContainmentZonesDestroyByZoneIdMutation,
  useLabsDcimLinksPartialUpdateByLinkIdMutation,
  useLabsDcimLinksDestroyByLinkIdMutation,
  useLabsDcimNodesPartialUpdateByNodeIdMutation,
  useLabsDcimNodesDestroyByNodeIdMutation,
  useLabsDepartmentsRetrieveQuery,
  useLabsDepartmentsRetrieveByDepartmentIdQuery,
  useLabsDepartmentsOptionsRetrieveQuery,
  useLabsDeviceConnectionsRetrieveQuery,
  useLabsDeviceConnectionsRetrieveByConnectionIdQuery,
  useLabsDeviceConnectionsActionsLinkCreateByConnectionIdMutation,
  useLabsDeviceConnectionsSummaryRetrieveQuery,
  useLabsDowntimesRetrieveQuery,
  useLabsDowntimesCreateMutation,
  useLabsDowntimesRetrieveByDowntimeIdQuery,
  useLabsDowntimesActionsCancelCreateByDowntimeIdMutation,
  useLabsDowntimesActionsChangeBookingAccessCreateByDowntimeIdMutation,
  useLabsDowntimesActionsEndCreateByDowntimeIdMutation,
  useLabsEquipmentRetrieveQuery,
  useLabsEquipmentCreateMutation,
  useLabsEquipmentCategoriesRetrieveQuery,
  useLabsEquipmentCategoriesRetrieveByCategoryIdQuery,
  useLabsEquipmentCategoriesVisualModelRetrieveByIdQuery,
  useLabsEquipmentCategoriesVisualModelUpdateByIdMutation,
  useLabsEquipmentCategoriesOptionsRetrieveQuery,
  useLabsEquipmentKindsRetrieveQuery,
  useLabsEquipmentKindsRetrieveByKindIdQuery,
  useLabsEquipmentKindsOptionsRetrieveQuery,
  useLabsEquipmentLoanBatchesRetrieveByBatchIdQuery,
  useLabsEquipmentLoansRetrieveQuery,
  useLabsEquipmentLoansCreateMutation,
  useLabsEquipmentLoansActionsExtendCreateMutation,
  useLabsEquipmentLoansActionsReturnCreateMutation,
  useLabsEquipmentManufacturersRetrieveQuery,
  useLabsEquipmentManufacturersRetrieveByManufacturerIdQuery,
  useLabsEquipmentManufacturersOptionsRetrieveQuery,
  useLabsEquipmentProductModelsRetrieveQuery,
  useLabsEquipmentProductModelsRetrieveByModelIdQuery,
  useLabsEquipmentProductModelsVisualModelRetrieveByIdQuery,
  useLabsEquipmentProductModelsVisualModelUpdateByIdMutation,
  useLabsEquipmentProductModelsOptionsRetrieveQuery,
  useLabsEquipmentReservationsRetrieveQuery,
  useLabsEquipmentReservationsCreateMutation,
  useLabsEquipmentReservationsRetrieveByBatchIdQuery,
  useLabsEquipmentReservationsPartialUpdateByBatchIdMutation,
  useLabsEquipmentReservationsActionsCancelCreateByBatchIdMutation,
  useLabsEquipmentReservationsActionsHandOverCreateByBatchIdMutation,
  useLabsEquipmentTypesRetrieveQuery,
  useLabsEquipmentTypesRetrieveByTypeIdQuery,
  useLabsEquipmentTypesOptionsRetrieveQuery,
  useLabsEquipmentActionsChangeConditionCreateByEquipmentIdMutation,
  useLabsEquipmentActionsChangeLifecycleCreateByEquipmentIdMutation,
  useLabsEquipmentActionsExtendLoanCreateByEquipmentIdMutation,
  useLabsEquipmentActionsForceDeleteCreateByEquipmentIdMutation,
  useLabsEquipmentActionsHandOverCreateByEquipmentIdMutation,
  useLabsEquipmentActionsReturnCreateByEquipmentIdMutation,
  useLabsEquipmentActivityRetrieveByEquipmentIdQuery,
  useLabsEquipmentHardwareIdsRetrieveByEquipmentIdQuery,
  useLabsEquipmentHardwareIdsCreateByEquipmentIdMutation,
  useLabsEquipmentHardwareIdsDestroyByEquipmentIdHardwareIdIdMutation,
  useLabsEquipmentImageRetrieveByEquipmentIdQuery,
  useLabsEquipmentImageUpdateByEquipmentIdMutation,
  useLabsEquipmentImageDestroyByEquipmentIdMutation,
  useLabsEquipmentLoanRetrieveByEquipmentIdQuery,
  useLabsEquipmentPlacementRetrieveByEquipmentIdQuery,
  useLabsEquipmentPlacementUpdateByEquipmentIdMutation,
  useLabsEquipmentPlacementDestroyByEquipmentIdMutation,
  useLabsEquipmentStatusChangesRetrieveByEquipmentIdQuery,
  useLabsEquipmentRetrieveByIdQuery,
  useLabsEquipmentPartialUpdateByIdMutation,
  useLabsEquipmentDestroyByIdMutation,
  useLabsEquipmentVisualModelRetrieveByIdQuery,
  useLabsEquipmentVisualModelUpdateByIdMutation,
  useLabsEquipmentMappingRetrieveByResourceIdQuery,
  useLabsEquipmentActionsMatchCreateMutation,
  useLabsEquipmentComputingActivitySummaryRetrieveQuery,
  useLabsEquipmentFacetsRetrieveQuery,
  useLabsEquipmentFiltersRetrieveQuery,
  useLabsEquipmentOptionsRetrieveQuery,
  useLabsEquipmentReferenceDataRetrieveQuery,
  useLabsEquipmentReferenceDataCategoriesRetrieveQuery,
  useLabsEquipmentReferenceDataCategoriesRetrieveByReferenceIdQuery,
  useLabsEquipmentReferenceDataDepartmentsRetrieveQuery,
  useLabsEquipmentReferenceDataDepartmentsCreateMutation,
  useLabsEquipmentReferenceDataDepartmentsRetrieveByReferenceIdQuery,
  useLabsEquipmentReferenceDataDisplayResolutionsRetrieveQuery,
  useLabsEquipmentReferenceDataDisplayResolutionsCreateMutation,
  useLabsEquipmentReferenceDataDisplayResolutionsRetrieveByReferenceIdQuery,
  useLabsEquipmentReferenceDataDisplaySizesRetrieveQuery,
  useLabsEquipmentReferenceDataDisplaySizesCreateMutation,
  useLabsEquipmentReferenceDataDisplaySizesRetrieveByReferenceIdQuery,
  useLabsEquipmentReferenceDataGroupsRetrieveQuery,
  useLabsEquipmentReferenceDataGroupsCreateMutation,
  useLabsEquipmentReferenceDataGroupsRetrieveByReferenceIdQuery,
  useLabsEquipmentReferenceDataInterfacesRetrieveQuery,
  useLabsEquipmentReferenceDataInterfacesCreateMutation,
  useLabsEquipmentReferenceDataInterfacesRetrieveByReferenceIdQuery,
  useLabsEquipmentReferenceDataKindsRetrieveQuery,
  useLabsEquipmentReferenceDataKindsCreateMutation,
  useLabsEquipmentReferenceDataKindsRetrieveByReferenceIdQuery,
  useLabsEquipmentReferenceDataManufacturersRetrieveQuery,
  useLabsEquipmentReferenceDataManufacturersCreateMutation,
  useLabsEquipmentReferenceDataManufacturersRetrieveByReferenceIdQuery,
  useLabsEquipmentReferenceDataMaterialsRetrieveQuery,
  useLabsEquipmentReferenceDataMaterialsCreateMutation,
  useLabsEquipmentReferenceDataMaterialsRetrieveByReferenceIdQuery,
  useLabsEquipmentReferenceDataNetworkingProtocolsRetrieveQuery,
  useLabsEquipmentReferenceDataNetworkingProtocolsCreateMutation,
  useLabsEquipmentReferenceDataNetworkingProtocolsRetrieveByReferenceIdQuery,
  useLabsEquipmentReferenceDataProductModelSpecificationsRetrieveQuery,
  useLabsEquipmentReferenceDataProductModelSpecificationsCreateMutation,
  useLabsEquipmentReferenceDataProductModelSpecificationsRetrieveByReferenceIdQuery,
  useLabsEquipmentReferenceDataProductModelsRetrieveQuery,
  useLabsEquipmentReferenceDataProductModelsCreateMutation,
  useLabsEquipmentReferenceDataProductModelsRetrieveByReferenceIdQuery,
  useLabsEquipmentReferenceDataSampleCharacteristicsRetrieveQuery,
  useLabsEquipmentReferenceDataSampleCharacteristicsCreateMutation,
  useLabsEquipmentReferenceDataSampleCharacteristicsRetrieveByReferenceIdQuery,
  useLabsEquipmentReferenceDataSampleCustomersRetrieveQuery,
  useLabsEquipmentReferenceDataSampleCustomersCreateMutation,
  useLabsEquipmentReferenceDataSampleCustomersRetrieveByReferenceIdQuery,
  useLabsEquipmentReferenceDataSpecificationDefinitionsRetrieveQuery,
  useLabsEquipmentReferenceDataSpecificationDefinitionsCreateMutation,
  useLabsEquipmentReferenceDataSpecificationDefinitionsRetrieveByReferenceIdQuery,
  useLabsEquipmentReferenceDataTechnicalUsersRetrieveQuery,
  useLabsEquipmentReferenceDataTechnicalUsersCreateMutation,
  useLabsEquipmentReferenceDataTechnicalUsersRetrieveByReferenceIdQuery,
  useLabsEquipmentReferenceDataTypesRetrieveQuery,
  useLabsEquipmentReferenceDataTypesCreateMutation,
  useLabsEquipmentReferenceDataTypesRetrieveByReferenceIdQuery,
  useLabsEquipmentStatusSummaryRetrieveQuery,
  useLabsExpectedDevicesRetrieveQuery,
  useLabsExpectedDevicesCreateMutation,
  useLabsExpectedDevicesPartialUpdateByExpectedDeviceIdMutation,
  useLabsExpectedDevicesDestroyByExpectedDeviceIdMutation,
  useLabsExpensesRetrieveQuery,
  useLabsExpensesCreateMutation,
  useLabsExpensesPaymentsRetrieveByExpenseIdQuery,
  useLabsExpensesPaymentsCreateByExpenseIdMutation,
  useLabsExpensesReportRetrieveQuery,
  useLabsGoodsReceiptsRetrieveQuery,
  useLabsGoodsReceiptsActionsRecordDeliveryCreateMutation,
  useLabsGroupsRetrieveQuery,
  useLabsGroupsRetrieveByGroupIdQuery,
  useLabsGroupsOptionsRetrieveQuery,
  useLabsKeyBookingsRetrieveQuery,
  useLabsKeyBookingsCreateMutation,
  useLabsKeyBookingsRetrieveByBookingIdQuery,
  useLabsKeyBookingsActionsCancelCreateByBookingIdMutation,
  useLabsKeyBookingsPolicyRetrieveQuery,
  useLabsKeyDeviceObservationsRetrieveQuery,
  useLabsKeyDeviceObservationsActionsResolveCreateByObservationIdMutation,
  useLabsKeyDevicesRetrieveQuery,
  useLabsKeyDevicesActionsReportCreateByDeviceIdMutation,
  useLabsKeyEventsRetrieveQuery,
  useLabsKeyLoansRetrieveQuery,
  useLabsKeyLoansCreateMutation,
  useLabsKeyLoansActionsMarkLostCreateByLoanIdMutation,
  useLabsKeyLoansActionsReturnCreateByLoanIdMutation,
  useLabsKeyLockersRetrieveQuery,
  useLabsKeyLockersCreateMutation,
  useLabsKeyLockersRetrieveByLockerIdQuery,
  useLabsLabDashboardRetrieveQuery,
  useLabsLabKeysCreateMutation,
  useLabsLabKeysRetrieveByKeyIdQuery,
  useLabsLabKeysPartialUpdateByKeyIdMutation,
  useLabsLabProjectsRetrieveQuery,
  useLabsLabProjectsRetrieveByProjectIdQuery,
  useLabsLabProjectsOptionsRetrieveQuery,
  useLabsLabSessionsRetrieveQuery,
  useLabsLeaderboardExportRetrieveQuery,
  useLabsLeaderboardLabRetrieveQuery,
  useLabsLeaderboardPersonaRetrieveQuery,
  useLabsLeaderboardUsersAssessmentRetrieveByIdQuery,
  useLabsLeaderboardUsersProfileRetrieveByIdQuery,
  useLabsLeaderboardUsersWeeklyUsageRetrieveByIdQuery,
  useLabsLicenseCategoriesRetrieveQuery,
  useLabsLicenseCategoriesRetrieveByCategoryIdQuery,
  useLabsLicenseCategoriesOptionsRetrieveQuery,
  useLabsLicenseChecksRetrieveQuery,
  useLabsLicenseChecksCreateMutation,
  useLabsLicenseChecksRetrieveByCheckIdQuery,
  useLabsLicenseChecksPartialUpdateByCheckIdMutation,
  useLabsLicenseChecksDestroyByCheckIdMutation,
  useLabsLicenseChecksRunsRetrieveByCheckIdQuery,
  useLabsLicenseChecksPresetsRetrieveQuery,
  useLabsLicenseObservationsRetrieveQuery,
  useLabsLicenseProductsRetrieveQuery,
  useLabsLicenseProductsRetrieveByProductIdQuery,
  useLabsLicenseProductsOptionsRetrieveQuery,
  useLabsLicenseRestrictionsRetrieveQuery,
  useLabsLicenseRestrictionsRetrieveByRestrictionIdQuery,
  useLabsLicenseRestrictionsOptionsRetrieveQuery,
  useLabsLicenseTypesRetrieveQuery,
  useLabsLicenseTypesRetrieveByTypeIdQuery,
  useLabsLicenseTypesOptionsRetrieveQuery,
  useLabsLicenseVendorsRetrieveQuery,
  useLabsLicenseVendorsRetrieveByVendorIdQuery,
  useLabsLicenseVendorsOptionsRetrieveQuery,
  useLabsLicensesRetrieveQuery,
  useLabsLicensesCreateMutation,
  useLabsLicensesRetrieveByLicenseIdQuery,
  useLabsLicensesPartialUpdateByLicenseIdMutation,
  useLabsLicensesDestroyByLicenseIdMutation,
  useLabsLicensesActionsAssignCreateByLicenseIdMutation,
  useLabsLicensesActionsAssignDestroyByLicenseIdMutation,
  useLabsLicensesActionsChangeStatusCreateByLicenseIdMutation,
  useLabsLicensesActionsUnassignCreateByLicenseIdMutation,
  useLabsLicensesHistoryRetrieveByLicenseIdQuery,
  useLabsLicensesImageRetrieveByLicenseIdQuery,
  useLabsLicensesImageUpdateByLicenseIdMutation,
  useLabsLicensesImageDestroyByLicenseIdMutation,
  useLabsLicensesCategoriesSummaryRetrieveQuery,
  useLabsLicensesFiltersRetrieveQuery,
  useLabsLicensesReferenceDataCategoriesRetrieveQuery,
  useLabsLicensesReferenceDataCategoriesCreateMutation,
  useLabsLicensesReferenceDataCategoriesRetrieveByReferenceIdQuery,
  useLabsLicensesReferenceDataProductsRetrieveQuery,
  useLabsLicensesReferenceDataProductsCreateMutation,
  useLabsLicensesReferenceDataProductsRetrieveByReferenceIdQuery,
  useLabsLicensesReferenceDataRestrictionsRetrieveQuery,
  useLabsLicensesReferenceDataRestrictionsCreateMutation,
  useLabsLicensesReferenceDataRestrictionsRetrieveByReferenceIdQuery,
  useLabsLicensesReferenceDataTypesRetrieveQuery,
  useLabsLicensesReferenceDataTypesCreateMutation,
  useLabsLicensesReferenceDataTypesRetrieveByReferenceIdQuery,
  useLabsLicensesReferenceDataVendorsRetrieveQuery,
  useLabsLicensesReferenceDataVendorsCreateMutation,
  useLabsLicensesReferenceDataVendorsRetrieveByReferenceIdQuery,
  useLabsLicensesStatusSummaryRetrieveQuery,
  useLabsLocationsReferenceDataBuildingsRetrieveQuery,
  useLabsLocationsReferenceDataBuildingsCreateMutation,
  useLabsLocationsReferenceDataBuildingsRetrieveByReferenceIdQuery,
  useLabsLocationsReferenceDataCitiesRetrieveQuery,
  useLabsLocationsReferenceDataCitiesCreateMutation,
  useLabsLocationsReferenceDataCitiesRetrieveByReferenceIdQuery,
  useLabsLocationsReferenceDataCountriesRetrieveQuery,
  useLabsLocationsReferenceDataCountriesCreateMutation,
  useLabsLocationsReferenceDataCountriesRetrieveByReferenceIdQuery,
  useLabsLocationsReferenceDataStationTypesRetrieveQuery,
  useLabsLocationsReferenceDataStationTypesCreateMutation,
  useLabsLocationsReferenceDataStationTypesRetrieveByReferenceIdQuery,
  useLabsMonitoringEventsRetrieveQuery,
  useLabsMonitoringEventsCreateMutation,
  useLabsMonitoringEventsRetrieveByIdQuery,
  useLabsMonitoringEventsExportRetrieveQuery,
  useLabsRequisitionItemsResourcesRetrieveByRequisitionItemIdQuery,
  useLabsRequisitionItemsResourcesCreateByRequisitionItemIdMutation,
  useLabsRequisitionItemsResourcesActionsReleaseCreateByRequisitionItemIdAllocationIdMutation,
  useLabsRequisitionLinesOutstandingRetrieveQuery,
  useLabsRequisitionPrioritiesRetrieveQuery,
  useLabsRequisitionsRetrieveQuery,
  useLabsRequisitionsCreateMutation,
  useLabsRequisitionsRetrieveByRequisitionIdQuery,
  useLabsRequisitionsActionsAmendOrderCreateByRequisitionIdMutation,
  useLabsRequisitionsActionsApplyLineChangesCreateByRequisitionIdMutation,
  useLabsRequisitionsActionsApproveCreateByRequisitionIdMutation,
  useLabsRequisitionsActionsChangeStatusCreateByRequisitionIdMutation,
  useLabsRequisitionsActionsCloseRemainingCreateByRequisitionIdMutation,
  useLabsRequisitionsActionsDuplicateCreateByRequisitionIdMutation,
  useLabsRequisitionsActionsRecordReturnCreateByRequisitionIdMutation,
  useLabsRequisitionsActionsRejectCreateByRequisitionIdMutation,
  useLabsRequisitionsActionsReportPresenceCreateByRequisitionIdMutation,
  useLabsRequisitionsActionsRequestApprovalCreateByRequisitionIdMutation,
  useLabsRequisitionsActionsRevisePricesCreateByRequisitionIdMutation,
  useLabsRequisitionsActionsUpdateReferencesCreateByRequisitionIdMutation,
  useLabsRequisitionsApproverCandidatesRetrieveByRequisitionIdQuery,
  useLabsRequisitionsAuditEventsRetrieveByRequisitionIdQuery,
  useLabsRequisitionsAuditIntegrityRetrieveByRequisitionIdQuery,
  useLabsRequisitionsCollaboratorCandidatesRetrieveByRequisitionIdQuery,
  useLabsRequisitionsCollaboratorsRetrieveByRequisitionIdQuery,
  useLabsRequisitionsCollaboratorsUpdateByRequisitionIdUserIdMutation,
  useLabsRequisitionsCollaboratorsDestroyByRequisitionIdUserIdMutation,
  useLabsRequisitionsDocumentsRetrieveByRequisitionIdQuery,
  useLabsRequisitionsDocumentsCreateByRequisitionIdMutation,
  useLabsRequisitionsDocumentsActionsVoidCreateByRequisitionIdDocumentIdMutation,
  useLabsRequisitionsDocumentsDownloadRetrieveByRequisitionIdDocumentIdQuery,
  useLabsRequisitionsDraftPartialUpdateByRequisitionIdMutation,
  useLabsRequisitionsItemsRetrieveByRequisitionIdQuery,
  useLabsRequisitionsItemsCreateByRequisitionIdMutation,
  useLabsRequisitionsItemsRetrieveByRequisitionIdItemIdQuery,
  useLabsRequisitionsItemsPartialUpdateByRequisitionIdItemIdMutation,
  useLabsRequisitionsItemsDestroyByRequisitionIdItemIdMutation,
  useLabsRequisitionsItemsActionsReplaceCreateByRequisitionIdRequisitionItemIdMutation,
  useLabsRequisitionsItemsDraftRetrieveByRequisitionIdQuery,
  useLabsRequisitionsItemsDraftCreateByRequisitionIdMutation,
  useLabsRequisitionsLineCellChangesRetrieveByRequisitionIdQuery,
  useLabsRequisitionsReceiptsRetrieveByRequisitionIdQuery,
  useLabsRequisitionsReceiptsCreateByRequisitionIdMutation,
  useLabsRequisitionsReceiptsRetrieveByRequisitionIdReceiptIdQuery,
  useLabsRequisitionsReceiptsActionsVoidCreateByRequisitionIdReceiptIdMutation,
  useLabsRequisitionsReceiptsRecordRetrieveByRequisitionIdReceiptIdQuery,
  useLabsRequisitionsRequestFormRetrieveByRequisitionIdQuery,
  useLabsRequisitionsTransactionsRetrieveByRequisitionIdQuery,
  useLabsRequisitionsTransactionsCreateByRequisitionIdMutation,
  useLabsRequisitionsSourcePeopleRetrieveQuery,
  useLabsRequisitionsSourceUnitsRetrieveQuery,
  useLabsRequisitionsSummaryRetrieveQuery,
  useLabsResourceMappingsRetrieveQuery,
  useLabsResourcesLookupRetrieveQuery,
  useLabsResourcesUidAuditsRetrieveByUidQuery,
  useLabsResourcesUidAuditsCreateByUidMutation,
  useLabsRoomsRetrieveQuery,
  useLabsRoomsCreateMutation,
  useLabsRoomsMappingRetrieveByResourceIdQuery,
  useLabsRoomsRetrieveByRoomIdQuery,
  useLabsRoomsUpdateByRoomIdMutation,
  useLabsRoomsPartialUpdateByRoomIdMutation,
  useLabsRoomsDestroyByRoomIdMutation,
  useLabsRoomsActionsChangeLifecycleCreateByRoomIdMutation,
  useLabsRoomsActionsForceDeleteCreateByRoomIdMutation,
  useLabsRoomsActionsGenerateSlotsCreateByRoomIdMutation,
  useLabsRoomsActionsPlaceSlotsCreateByRoomIdMutation,
  useLabsRoomsDcimContainmentZonesCreateByRoomIdMutation,
  useLabsRoomsDcimLinksCreateByRoomIdMutation,
  useLabsRoomsDcimNodesCreateByRoomIdMutation,
  useLabsRoomsDcimTopologyRetrieveByRoomIdQuery,
  useLabsRoomsDcimTopologyActionsBootstrapCreateByRoomIdMutation,
  useLabsRoomsExpensesRetrieveByRoomIdQuery,
  useLabsRoomsExpensesCreateByRoomIdMutation,
  useLabsRoomsExpensesReportRetrieveByRoomIdQuery,
  useLabsRoomsHistoryRetrieveByRoomIdQuery,
  useLabsRoomsImageRetrieveByRoomIdQuery,
  useLabsRoomsImageUpdateByRoomIdMutation,
  useLabsRoomsImageDestroyByRoomIdMutation,
  useLabsRoomsObservationsRetrieveByRoomIdQuery,
  useLabsRoomsObservationsCreateByRoomIdMutation,
  useLabsRoomsPlacementReviewRetrieveByRoomIdQuery,
  useLabsRoomsSlotsRetrieveByRoomIdQuery,
  useLabsRoomsSlotsActionsReleaseCreateByRoomIdSlotIdMutation,
  useLabsRoomsSlotsActionsReserveCreateByRoomIdSlotIdMutation,
  useLabsRoomsFiltersRetrieveQuery,
  useLabsRoomsOptionsRetrieveQuery,
  useLabsRoomsStatusSummaryRetrieveQuery,
  useLabsServiceRecordsRetrieveQuery,
  useLabsServiceRecordsCreateMutation,
  useLabsServiceRecordsRetrieveByServiceRecordIdQuery,
  useLabsServiceRecordsActionsAttachCertificateCreateByServiceRecordIdMutation,
  useServiceRecordCertificateDownloadQuery,
  useLabsServiceRecordsDueRetrieveQuery,
  useLabsStationTypesRetrieveQuery,
  useLabsStationTypesCreateMutation,
  useLabsStationTypesVisualModelRetrieveByIdQuery,
  useLabsStationTypesVisualModelUpdateByIdMutation,
  useLabsStationTypesRetrieveByTypeIdQuery,
  useLabsStationTypesPartialUpdateByTypeIdMutation,
  useLabsStationTypesDestroyByTypeIdMutation,
  useLabsStationTypesOptionsRetrieveQuery,
  useLabsStationsRetrieveQuery,
  useLabsStationsCreateMutation,
  useLabsStationsVisualModelRetrieveByIdQuery,
  useLabsStationsVisualModelUpdateByIdMutation,
  useLabsStationsMappingRetrieveByResourceIdQuery,
  useLabsStationsRetrieveByStationIdQuery,
  useLabsStationsUpdateByStationIdMutation,
  useLabsStationsPartialUpdateByStationIdMutation,
  useLabsStationsDestroyByStationIdMutation,
  useLabsStationsActionsChangeLifecycleCreateByStationIdMutation,
  useLabsStationsActionsForceDeleteCreateByStationIdMutation,
  useLabsStationsActionsPlaceCreateByStationIdMutation,
  useLabsStationsActionsPlacePartialUpdateByStationIdMutation,
  useLabsStationsHistoryRetrieveByStationIdQuery,
  useLabsStationsImageRetrieveByStationIdQuery,
  useLabsStationsImageUpdateByStationIdMutation,
  useLabsStationsImageDestroyByStationIdMutation,
  useLabsStationsSlotsRetrieveByStationIdQuery,
  useLabsStationsSlotsCreateByStationIdMutation,
  useLabsStationsSlotsRetrieveByStationIdSlotIdQuery,
  useLabsStationsSlotsUpdateByStationIdSlotIdMutation,
  useLabsStationsSlotsPartialUpdateByStationIdSlotIdMutation,
  useLabsStationsSlotsDestroyByStationIdSlotIdMutation,
  useLabsStationsStorageLayoutRetrieveByStationIdQuery,
  useLabsStationsStorageLayoutUpdateByStationIdMutation,
  useLabsStationsFiltersRetrieveQuery,
  useLabsStationsOptionsRetrieveQuery,
  useLabsStationsReferenceDataRetrieveQuery,
  useLabsStationsStatusSummaryRetrieveQuery,
  useLabsTelemetryChannelsRetrieveByChannelIdQuery,
  useLabsTelemetryChannelsPartialUpdateByChannelIdMutation,
  useLabsTelemetryChannelsActionsBindTargetCreateByChannelIdMutation,
  useLabsTelemetryChannelsActionsUnbindCreateByChannelIdMutation,
  useLabsTelemetryDeviceProfilesRetrieveQuery,
  useLabsTelemetryDeviceProfilesCreateMutation,
  useLabsTelemetryDeviceProfilesRetrieveByProfileIdQuery,
  useLabsTelemetryDeviceProfilesActionsApproveCreateByProfileIdMutation,
  useLabsTelemetryDevicesRetrieveQuery,
  useLabsTelemetryDevicesRetrieveByDeviceIdQuery,
  useLabsTelemetryDevicesActionsClaimCreateByDeviceIdMutation,
  useLabsTelemetryDevicesActionsRetireCreateByDeviceIdMutation,
  useLabsTelemetryGatewaysCreateMutation,
  useLabsTelemetryGatewaysPartialUpdateByDeviceIdMutation,
  useLabsTelemetryGatewaysActionsBindScopeCreateByDeviceIdMutation,
  useLabsTelemetryMetricsRetrieveQuery,
  useLabsTelemetryRoomsSceneRetrieveByRoomIdQuery,
  useLabsTelemetrySourcesCreateMutation,
  useLabsTelemetrySourcesPartialUpdateByDeviceIdMutation,
  useLabsTelemetrySourcesActionsBindTargetCreateByDeviceIdMutation,
  useLabsTelemetrySourcesActionsRequestScanCreateByDeviceIdMutation,
  useLabsTelemetrySourcesChannelsRetrieveByDeviceIdQuery,
  useLabsTelemetrySourcesChannelsCreateByDeviceIdMutation,
  useLabsTelemetryTargetsRetrieveByTargetTypeResourceIdQuery,
  useLabsTelemetryTargetsEnergyRetrieveByTargetTypeResourceIdQuery,
  useLabsTelemetryTargetsHistoryRetrieveByTargetTypeResourceIdQuery,
  useLabsTelemetryTargetsLatestRetrieveByTargetTypeResourceIdQuery,
  useLabsTelemetryThresholdsRetrieveQuery,
  useLabsTelemetryThresholdsCreateMutation,
  useLabsTelemetryThresholdsPartialUpdateByThresholdIdMutation,
  useLabsTelemetryThresholdsDestroyByThresholdIdMutation,
  useLabsVisualModelAssetsRetrieveQuery,
  useLabsVisualModelAssetsCreateMutation,
  useLabsVisualModelAssetsUpdateByAssetIdMutation,
  useLabsVisualModelAssetsDestroyByAssetIdMutation,
  useLabsVisualModelSelectionsBenchesRetrieveQuery,
  useLabsVisualModelSelectionsEquipmentRetrieveQuery,
  useLabsVisualModelSelectionsEquipmentCategoriesRetrieveQuery,
  useLabsVisualModelSelectionsEquipmentProductModelsRetrieveQuery,
  useLabsVisualModelSelectionsStationTypesRetrieveQuery,
  useLabsVisualModelSelectionsStationsRetrieveQuery,
  useLabsWorkbookImportsActionsApplyCreateMutation,
  useLabsWorkbookImportsActionsCheckCreateMutation,
  useLabsWorkbookImportsExportRetrieveQuery,
  useLabsWorkbookImportsProgressRetrieveByProgressKeyQuery,
  useLabsWorkbookImportsTemplateRetrieveQuery,
  useLoginCreateMutation,
  useLogoutCreateMutation,
  useNotificationsListQuery,
  useNotificationsCreateMutation,
  useNotificationsActionsMarkReadCreateByNotificationIdMutation,
  useNotificationsActionsMarkAllReadCreateMutation,
  useNotificationsUnreadCountRetrieveQuery,
  useRefreshTokenCreateMutation,
  useSchemaRetrieveQuery,
  useSendOtpCreateMutation,
  useServiceDeskAdminCannedResponsesRetrieveQuery,
  useServiceDeskAdminCannedResponsesCreateMutation,
  useServiceDeskAdminCannedResponsesRetrieveByResponseIdQuery,
  useServiceDeskAdminCannedResponsesPartialUpdateByResponseIdMutation,
  useServiceDeskAdminCannedResponsesDestroyByResponseIdMutation,
  useServiceDeskAdminSettingsRetrieveQuery,
  useServiceDeskAdminSettingsPartialUpdateMutation,
  useServiceDeskAdminTransitionsRetrieveQuery,
  useServiceDeskAdminTransitionsCreateMutation,
  useServiceDeskAdminTransitionsRetrieveByTransitionIdQuery,
  useServiceDeskAdminTransitionsPartialUpdateByTransitionIdMutation,
  useServiceDeskAdminTransitionsDestroyByTransitionIdMutation,
  useServiceDeskAttachmentsDownloadRetrieveByAttachmentIdQuery,
  useServiceDeskCannedResponsesRetrieveQuery,
  useServiceDeskCategoriesRetrieveQuery,
  useServiceDeskCategoriesCreateMutation,
  useServiceDeskCategoriesRetrieveByCategoryIdQuery,
  useServiceDeskCategoriesPartialUpdateByCategoryIdMutation,
  useServiceDeskCategoriesDestroyByCategoryIdMutation,
  useServiceDeskCategoriesOptionsRetrieveQuery,
  useServiceDeskLabelsRetrieveQuery,
  useServiceDeskLabelsCreateMutation,
  useServiceDeskLabelsRetrieveByLabelIdQuery,
  useServiceDeskLabelsPartialUpdateByLabelIdMutation,
  useServiceDeskLabelsDestroyByLabelIdMutation,
  useServiceDeskLabelsOptionsRetrieveQuery,
  useServiceDeskPeopleOptionsRetrieveQuery,
  useServiceDeskPrioritiesRetrieveQuery,
  useServiceDeskPrioritiesCreateMutation,
  useServiceDeskPrioritiesRetrieveByPriorityIdQuery,
  useServiceDeskPrioritiesPartialUpdateByPriorityIdMutation,
  useServiceDeskPrioritiesDestroyByPriorityIdMutation,
  useServiceDeskPrioritiesOptionsRetrieveQuery,
  useServiceDeskResourcesTicketsRetrieveByResourceTypeResourceIdQuery,
  useServiceDeskStatusesRetrieveQuery,
  useServiceDeskStatusesCreateMutation,
  useServiceDeskStatusesRetrieveByStatusIdQuery,
  useServiceDeskStatusesPartialUpdateByStatusIdMutation,
  useServiceDeskStatusesOptionsRetrieveQuery,
  useServiceDeskTeamsRetrieveQuery,
  useServiceDeskTeamsCreateMutation,
  useServiceDeskTeamsRetrieveByTeamIdQuery,
  useServiceDeskTeamsPartialUpdateByTeamIdMutation,
  useServiceDeskTeamsDestroyByTeamIdMutation,
  useServiceDeskTeamsOptionsRetrieveQuery,
  useServiceDeskTicketsRetrieveQuery,
  useServiceDeskTicketsCreateMutation,
  useServiceDeskTicketsRetrieveByKeyQuery,
  useServiceDeskTicketsPartialUpdateByKeyMutation,
  useServiceDeskTicketsActionsAssignCreateByKeyMutation,
  useServiceDeskTicketsActionsSubmitCsatCreateByKeyMutation,
  useServiceDeskTicketsActionsTransitionCreateByKeyMutation,
  useServiceDeskTicketsActivityRetrieveByKeyQuery,
  useServiceDeskTicketsAttachmentsCreateByKeyMutation,
  useServiceDeskTicketsAttachmentsRetrieveByKeyAttachmentIdQuery,
  useServiceDeskTicketsAttachmentsDestroyByKeyAttachmentIdMutation,
  useServiceDeskTicketsCommentsRetrieveByKeyQuery,
  useServiceDeskTicketsCommentsCreateByKeyMutation,
  useServiceDeskTicketsCommentsRetrieveByKeyCommentIdQuery,
  useServiceDeskTicketsCommentsPartialUpdateByKeyCommentIdMutation,
  useServiceDeskTicketsCommentsDestroyByKeyCommentIdMutation,
  useServiceDeskTicketsLinksRetrieveByKeyQuery,
  useServiceDeskTicketsLinksCreateByKeyMutation,
  useServiceDeskTicketsLinksRetrieveByKeyLinkIdQuery,
  useServiceDeskTicketsLinksDestroyByKeyLinkIdMutation,
  useServiceDeskTicketsResourcesCreateByKeyMutation,
  useServiceDeskTicketsResourcesDestroyByKeyResourceTypeResourceIdMutation,
  useServiceDeskTicketsWatchersCreateByKeyMutation,
  useServiceDeskTicketsWatchersDestroyByKeyUserIdMutation,
  useServiceDeskTicketsWorkLogsRetrieveByKeyQuery,
  useServiceDeskTicketsWorkLogsCreateByKeyMutation,
  useServiceDeskTicketsWorkLogsRetrieveByKeyWorkLogIdQuery,
  useServiceDeskTicketsWorkLogsPartialUpdateByKeyWorkLogIdMutation,
  useServiceDeskTicketsWorkLogsDestroyByKeyWorkLogIdMutation,
  useServiceDeskTicketsStatsRetrieveQuery,
  useServiceDeskWorkLogsRetrieveQuery,
  useServiceDeskWorkLogsContributorsRetrieveQuery,
  useServiceDeskWorkLogsSummaryRetrieveQuery,
  useUserGroupsRetrieveQuery,
  useUserGroupsUsersRetrieveByGroupIdQuery,
  useUsersRetrieveQuery,
  useUsersRetrieveByIdQuery,
  useUsersPartialUpdateByIdMutation,
  useUsersAvatarRetrieveQuery,
  useUsersAvatarCreateMutation,
  useUsersAvatarDestroyMutation,
  useUsersMeRetrieveQuery,
  useGetInternalChangesQuery,
  useGetInternalDigestQuery,
  useGetInternalInfoQuery,
  useGetInternalSnapshotQuery,
} = injectedRtkApi;
