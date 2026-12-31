import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { refreshOnce } from './refreshMutex';
import { getCsrfToken } from './csrf';
import { getRefreshCsrfToken } from './refreshCsrf';
import { getApiBaseUrl, joinUrl } from './backendTarget';
import { resolveFailedRefreshToken } from './refreshPolicy';

// Minimal state shape needed for auth header injection.
// Avoids circular dep with store.ts (which imports this file).
type ApiAuthState = {
  auth: {
    accessToken: string | null;
    isLoggedIn: boolean;
    bootstrapStatus: 'loading' | 'authenticated' | 'unauthenticated';
  };
};

/** A full URL goes to another service (the chatbot), not to the LabMango backend. */
const isOtherService = (args: string | FetchArgs): boolean =>
  /^https?:\/\//i.test(typeof args === 'string' ? args : args.url);

const createRawBaseQuery = (baseUrl: string) => fetchBaseQuery({
  baseUrl,
  credentials: 'include', // sends HttpOnly REFRESH_TOKEN_COOKIE_NAME automatically
  timeout: 30000, // 30 seconds timeout to prevent hanging requests
  prepareHeaders: (headers, { getState, arg }) => {
    const token = (getState() as ApiAuthState).auth?.accessToken;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const csrfToken = getCsrfToken();
    if (csrfToken && !isOtherService(arg)) headers.set('X-CSRFToken', csrfToken);
    return headers;
  },
});

// The base URL is read per request: in router mode it is only known after sign-in (see backendTarget.ts).
let rawBaseQueryCache: { baseUrl: string; query: ReturnType<typeof fetchBaseQuery> } | null = null;
const rawBaseQuery: ReturnType<typeof fetchBaseQuery> = (args, api, extraOptions) => {
  const baseUrl = getApiBaseUrl();
  if (!rawBaseQueryCache || rawBaseQueryCache.baseUrl !== baseUrl) {
    rawBaseQueryCache = { baseUrl, query: createRawBaseQuery(baseUrl) };
  }
  return rawBaseQueryCache.query(args, api, extraOptions);
};

type RefreshResponsePayload = {
  access?: string;
  access_token?: string;
  data?: {
    access?: string;
    access_token?: string;
  };
};

const readAccessToken = (payload: unknown): string | null => {
  if (!payload || typeof payload !== 'object') return null;
  const data = payload as RefreshResponsePayload;
  return data.access ?? data.access_token ?? data.data?.access ?? data.data?.access_token ?? null;
};

type DispatchLike = (action: { type: string; payload?: string }) => void;

function dispatchLogoutAndReset(dispatch: DispatchLike): void {
  dispatch({ type: 'auth/logout' });
  dispatch({ type: baseApi.util.resetApiState.type });
}

export async function attemptRefreshAccessToken(
  dispatch: DispatchLike,
  getState?: () => ApiAuthState,
): Promise<string | null> {
  return refreshOnce(async () => {
    const previousToken = getState?.().auth.accessToken ?? null;
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      headers['X-CSRFToken'] = await getRefreshCsrfToken();

      const response = await fetch(joinUrl(getApiBaseUrl(), '/api/refresh-token'), {
        method: 'POST',
        credentials: 'include',
        headers,
        body: '{}',
      });

      if (!response.ok) {
        const currentToken = getState?.().auth.accessToken ?? null;
        const freshToken = resolveFailedRefreshToken(previousToken, currentToken);
        if (!freshToken) {
          dispatchLogoutAndReset(dispatch);
        }
        return freshToken;
      }

      const payload = await response.json().catch(() => ({}));
      const token = readAccessToken(payload);
      if (!token) {
        dispatchLogoutAndReset(dispatch);
        return null;
      }

      dispatch({ type: 'auth/setAccessToken', payload: token });
      return token;
    } catch {
      dispatchLogoutAndReset(dispatch);
      return null;
    }
  });
}

/**
 * Wraps rawBaseQuery with automatic token refresh on 401.
 * - Calls POST /api/refresh-token (HttpOnly cookie sent by browser)
 * - On success: stores new access token and retries original request
 * - On failure: dispatches logout action and resets RTK Query cache
 * - Mutex ensures only ONE refresh call fires at a time
 */
const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions);

  if (result.error?.status === 401) {
    const authState = (api.getState() as ApiAuthState).auth;
    const canAttemptRefresh = authState.isLoggedIn && authState.bootstrapStatus === 'authenticated';

    if (!canAttemptRefresh) return result; // Don't attempt refresh if user isn't logged in or bootstrap not done

    const token = await attemptRefreshAccessToken(
      api.dispatch as DispatchLike,
      api.getState as () => ApiAuthState,
    );

    if (token) {
      result = await rawBaseQuery(args, api, extraOptions);
      // Another service that does not accept a fresh token is set up wrongly; that must not sign anyone out.
      if (result.error?.status === 401 && !isOtherService(args)) {
        dispatchLogoutAndReset(api.dispatch as DispatchLike);
      }
    }
  }

  return result;
};

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  // Keep cached data for 5 minutes after last subscriber unmounts.
  // Prevents "empty table" flash when user switches tabs and returns.
  keepUnusedDataFor: 300,
  // Serve fresh data within a 30s window to avoid mount storms on multi-query pages, while still
  // revalidating on reconnect and allowing live dashboards/inboxes to opt into refetchOnFocus.
  refetchOnMountOrArgChange: 30,
  refetchOnFocus: false,
  refetchOnReconnect: true,
  tagTypes: [
    // Auth
    'Me',
    // Equipment & Spaces
    'Equipment',
    'ResourceMapping', 'Bench', 'Station', 'Room', 'Site', 'DcimTopology', 'License', 'ChangeLog',
    // Computing agents
    'Agent', 'AgentGrant', 'AgentCommand', 'AgentSoftware', 'SoftwarePackage', 'SoftwareJob', 'SoftwareRule',
    // Dashboard
    'LabDevice', 'DashboardStats',
    // Booking
    'Booking', 'LabProject', 'SlotWatch',
    // Header bell (notification inbox)
    'Notification',
    // Downtime & Resource Status
    'Downtime',
    // What is connected to what on a bench, and the set-ups a bench can follow
    'EquipmentConnection', 'BenchSetupTemplate',
    // Maintenance (service records)
    'ServiceRecord',
    // Monitoring
    'Monitoring', 'LicenseCheck',
    // Leaderboard
    'Leaderboard',
    // Service desk
    'ServiceDeskTicket',
    // Analytics
    'Analytics',
    // Telemetry (sensors, gateways, device profiles)
    'TelemetryDevice', 'TelemetryProfile', 'TelemetryTarget', 'TelemetryThreshold', 'TelemetryScene',
    // Procurement & Finance
    'Requisition',
    'Expense',
    'FinanceReport',
    // Resource auditing
    'ResourceAudit',
    'AuditSession',
    // 5S workplace audits
    'FiveSAudit',
    'FiveSOverview',
    'FiveSFix',
    'FiveSSchedule',
    'FiveSTemplate',
    'FiveSReferencePhoto',
    // Documents the chat assistant answers from
    'AssistantDocument',
  ],
  endpoints: () => ({}),
});
