/**
 * Where the frontend sends its API, WebSocket and refresh-token requests.
 *
 * Two deployments:
 *
 * - `direct` (default): one backend at `VITE_API_URL`. Single-department deployment, no routing.
 * - `router`: several department backends behind the LabMango Tenant Resolver and its nginx at `VITE_ROUTER_URL`.
 *   After Microsoft sign-in the frontend asks the resolver which backends the user may use
 *   (`POST {VITE_ROUTER_URL}/routing/auth/backend-info/by-id-token/`), lets the user pick one when there are
 *   several, and then talks to that backend through its prefix: `{VITE_ROUTER_URL}/t/<prefix_key>/api/...`.
 *   The resolver endpoint is the only call made without a prefix.
 *
 * Router mode is chosen with `VITE_API_MODE=router`, or with `VITE_FEATURE_DYNAMIC_BACKEND_ROUTING` (old name
 * `VITE_DYNAMIC_BACKEND_ROUTING`) set to `1`, `true`, `yes` or `on`. The resolver's origin is `VITE_ROUTER_URL`,
 * else `VITE_API_URL`, else the page's own origin.
 *
 * The chosen backend is remembered in localStorage so a reload (or a new tab) reaches the same backend, and it
 * is cleared on sign-out. A tab keeps the backend it signed in to even if another tab signs in elsewhere.
 *
 * Everything that builds a backend URL goes through {@link getApiBaseUrl} / {@link getWsBaseUrl}.
 */

export type ApiMode = 'direct' | 'router';

/** A backend the resolver allows for the signed-in user. */
export interface RoutedBackend {
  /** The backend's `prefix_key` (the `<id>` of `/t/<id>`). */
  backendId: string;
  /** Display name of the backend (`backend_name`). */
  name: string;
  /** Path prefix on the resolver's nginx, `/t/<prefix_key>`. */
  prefix: string;
}

export interface BackendTargetConfig {
  mode: ApiMode;
  /** Backend origin in direct mode (`VITE_API_URL`). */
  apiUrl: string;
  /** Resolver/nginx origin in router mode (`VITE_ROUTER_URL`, else `VITE_API_URL`). */
  routerUrl: string;
}

/** Path of the resolver lookup on the resolver's nginx (rewritten to `/api/routing/...` there). */
export const RESOLVER_BY_ID_TOKEN_PATH = '/routing/auth/backend-info/by-id-token/';

const STORAGE_KEY = 'labmango.routedBackend';

type Env = Record<string, string | boolean | undefined>;

/** `import.meta.env` in the browser bundle; empty under the Node test runner. */
function viteEnv(): Env {
  return ((import.meta as unknown as { env?: Env }).env ?? {}) as Env;
}

const trimSlash = (url: string): string => url.trim().replace(/\/+$/, '');

const TRUTHY = new Set(['1', 'true', 'yes', 'on']);

/** `1`, `true`, `yes`, `on` (any case, surrounding spaces ignored). */
export function isTruthyFlag(raw: unknown): boolean {
  if (typeof raw === 'boolean') return raw;
  return typeof raw === 'string' && TRUTHY.has(raw.trim().toLowerCase());
}

export function resolveApiMode(raw: unknown, routingFlag: unknown = undefined): ApiMode {
  const value = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return value === 'router' || isTruthyFlag(routingFlag) ? 'router' : 'direct';
}

/** Origin of the page; used when the frontend is served behind its own nginx that proxies the API. */
function pageOrigin(): string {
  return typeof window === 'undefined' ? '' : window.location.origin;
}

/**
 * Empty `VITE_API_URL` / `VITE_ROUTER_URL` mean "same origin": the frontend's nginx proxies `/api/`, `/ws/`,
 * `/media/` (direct mode) or `/routing/`, `/t/` (router mode), so no CORS is involved.
 */
export function readConfig(env: Env = viteEnv(), origin: string = pageOrigin()): BackendTargetConfig {
  const str = (name: string): string => (typeof env[name] === 'string' ? (env[name] as string) : '');
  const flag = env.VITE_FEATURE_DYNAMIC_BACKEND_ROUTING ?? env.VITE_DYNAMIC_BACKEND_ROUTING;
  const mode = resolveApiMode(env.VITE_API_MODE, flag);
  return {
    mode,
    apiUrl: trimSlash(str('VITE_API_URL') || origin),
    routerUrl: trimSlash(str('VITE_ROUTER_URL') || str('VITE_API_URL') || origin),
  };
}

/** `base` + `path` with exactly one slash between them. */
export function joinUrl(base: string, path: string): string {
  if (!path) return base;
  return `${trimSlash(base)}/${path.replace(/^\/+/, '')}`;
}

/** A prefix the resolver may return: `/t/<prefix_key>` only (never a host, never `..`). */
export function isSafePrefix(prefix: unknown): prefix is string {
  return typeof prefix === 'string' && /^\/t\/[A-Za-z0-9_-]{1,100}$/.test(prefix);
}

/** `t/42/`, `/t/42`, ` /t/42/ ` → `/t/42`; anything that is not a single `/t/<key>` segment → `null`. */
export function normalizeBackendPrefix(prefix: unknown): string | null {
  if (typeof prefix !== 'string') return null;
  const normalized = `/${prefix.trim().replace(/^\/+/, '').replace(/\/+$/, '')}`;
  return isSafePrefix(normalized) ? normalized : null;
}

// ------------------------------------------------------------------ selected backend (router mode)

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Reads and validates a stored selection. */
function parseStoredBackend(raw: string | null | undefined): RoutedBackend | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<RoutedBackend>;
    const prefix = normalizeBackendPrefix(parsed.prefix);
    if (!prefix) return null;
    return { backendId: String(parsed.backendId ?? prefix.slice(3)), name: String(parsed.name ?? ''), prefix };
  } catch {
    return null;
  }
}

/**
 * This tab's backend. Read from localStorage once (on reload or in a new tab) and then kept in memory, so a
 * sign-in to another backend in a second tab does not move this tab's requests to a backend its access token
 * does not belong to.
 */
let memorySelection: RoutedBackend | null = null;

export function getSelectedBackend(): RoutedBackend | null {
  if (memorySelection) return memorySelection;
  try {
    memorySelection = parseStoredBackend(storage()?.getItem(STORAGE_KEY));
  } catch {
    memorySelection = null;
  }
  return memorySelection;
}

export function setSelectedBackend(backend: RoutedBackend): void {
  const prefix = normalizeBackendPrefix(backend.prefix);
  if (!prefix) throw new BackendRoutingError('The resolver returned an invalid backend prefix.', null, 'invalid_prefix');
  memorySelection = { ...backend, prefix };
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(memorySelection));
  } catch {
    // Storage may be unavailable (private mode); the selection then lasts until the next reload.
  }
}

export function clearSelectedBackend(): void {
  memorySelection = null;
  try {
    storage()?.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

/** Forgets this tab's in-memory selection so the next read comes from storage (tests, sign-out in another tab). */
export function resetSelectedBackendCache(): void {
  memorySelection = null;
}

// ------------------------------------------------------------------ base URLs

/** Base URL for a given config and selection (pure; see {@link getApiBaseUrl}). */
export function apiBaseUrlFor(config: BackendTargetConfig, selected: RoutedBackend | null): string {
  if (config.mode === 'direct') return config.apiUrl;
  return selected ? joinUrl(config.routerUrl, selected.prefix) : config.routerUrl;
}

export function isRouterMode(): boolean {
  return readConfig().mode === 'router';
}

/** True when API calls can be made: always in direct mode, once a backend is chosen in router mode. */
export function hasBackendTarget(): boolean {
  return !isRouterMode() || getSelectedBackend() !== null;
}

/** Base of every backend request: `VITE_API_URL`, or `<resolver origin>/t/<prefix_key>` in router mode. */
export function getApiBaseUrl(): string {
  return apiBaseUrlFor(readConfig(), getSelectedBackend());
}

/** Same as {@link getApiBaseUrl} with `ws(s)://`. */
export function getWsBaseUrl(): string {
  return getApiBaseUrl().replace(/^http/, 'ws');
}

// ------------------------------------------------------------------ resolver lookup

export type BackendRoutingErrorCode = 'no_backend' | 'invalid_token' | 'unreachable' | 'invalid_prefix' | 'lookup_failed';

export class BackendRoutingError extends Error {
  readonly status: number | null;
  readonly code: BackendRoutingErrorCode;
  constructor(message: string, status: number | null, code: BackendRoutingErrorCode) {
    super(message);
    this.name = 'BackendRoutingError';
    this.status = status;
    this.code = code;
  }
}

export const NO_BACKEND_MESSAGE = 'You do not have access to any LabMango backend.';
export const LOOKUP_FAILED_MESSAGE = 'Could not find your backend.';

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * The `mappings` of a resolver answer (`{"mappings": [{"backend_name", "prefix"}]}`), validated: entries with a
 * prefix other than `/t/<prefix_key>` are dropped, and a prefix listed twice is kept once.
 */
export function parseMappings(body: unknown): RoutedBackend[] {
  const list = (body as { mappings?: unknown } | null)?.mappings;
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: RoutedBackend[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const m = item as { backend_name?: unknown; prefix?: unknown };
    const prefix = normalizeBackendPrefix(m.prefix);
    if (!prefix || seen.has(prefix)) continue;
    seen.add(prefix);
    const backendId = prefix.slice('/t/'.length);
    const name = typeof m.backend_name === 'string' && m.backend_name.trim() ? m.backend_name.trim() : backendId;
    out.push({ backendId, name, prefix });
  }
  return out;
}

/**
 * Asks the Tenant Resolver which backends the user of `idToken` (the Microsoft ID token from MSAL) may use.
 * Always resolves to at least one backend; every failure is a {@link BackendRoutingError}.
 */
export async function resolveBackendsForIdToken(
  idToken: string,
  options: { routerUrl?: string; fetchImpl?: FetchLike } = {},
): Promise<RoutedBackend[]> {
  const routerUrl = options.routerUrl ?? readConfig().routerUrl;
  const fetchImpl: FetchLike = options.fetchImpl ?? ((input, init) => fetch(input, init));
  if (!routerUrl) {
    throw new BackendRoutingError('VITE_ROUTER_URL is not configured.', null, 'lookup_failed');
  }
  let response: Response;
  try {
    response = await fetchImpl(joinUrl(routerUrl, RESOLVER_BY_ID_TOKEN_PATH), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ id_token: idToken }),
    });
  } catch {
    throw new BackendRoutingError(
      'The LabMango routing service is unreachable. Check your connection and try again.',
      null,
      'unreachable',
    );
  }
  const body: unknown = await response.json().catch(() => null);
  if (response.ok) {
    const mappings = parseMappings(body);
    if (mappings.length > 0) return mappings;
    throw new BackendRoutingError(NO_BACKEND_MESSAGE, response.status, 'no_backend');
  }
  if (response.status === 404) {
    throw new BackendRoutingError(NO_BACKEND_MESSAGE, response.status, 'no_backend');
  }
  if (response.status === 400) {
    // `{"detail": "Microsoft Token is invalid or expired"}` or a missing tid/oid claim.
    throw new BackendRoutingError(
      'Microsoft sign-in could not be verified. Please sign in again.',
      response.status,
      'invalid_token',
    );
  }
  throw new BackendRoutingError(LOOKUP_FAILED_MESSAGE, response.status, 'lookup_failed');
}
