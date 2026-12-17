/**
 * Where the frontend sends its API, WebSocket and refresh-token requests.
 *
 * `VITE_API_MODE` switches between the two deployments:
 *
 * - `direct` (default): one backend at `VITE_API_URL`. Single-workspace deployment, no Router.
 * - `router`: several workspace backends behind the LabMango Router at `VITE_ROUTER_URL`. After Microsoft
 *   sign-in the frontend asks the Router which backend owns the user
 *   (`POST {VITE_ROUTER_URL}/routing/resolve/user`) and then talks to that backend through
 *   the Router's prefix: `{VITE_ROUTER_URL}/t/<prefix_key>/api/...`. The choice is remembered in
 *   localStorage so a reload (or a new tab) reaches the same backend, and it is cleared on sign-out.
 *
 * A user who belongs to several workspaces gets `409 ambiguous_route` from the Router. When the Router allows
 * it (`ROUTING_USER_BACKEND_CHOICE`), {@link resolveUserRoute} then fetches the list of that user's backends
 * (`POST /routing/resolve/user/choices`) and the sign-in page lets the user choose a workspace, like a server
 * list: each one is pinged ({@link pingBackend}) to show whether it is up and how fast it answers. The last
 * choice is remembered (not cleared on sign-out) only to preselect it next time.
 *
 * Everything that builds a backend URL goes through {@link getApiBaseUrl} / {@link getWsBaseUrl}.
 */

export type ApiMode = 'direct' | 'router';

/** The backend the Router resolved for the signed-in user. */
export interface RoutedBackend {
  /** The backend's logical id (`BACKEND_ID`). */
  backendId: string;
  /** Display name of the backend. */
  name: string;
  /** Path prefix on the Router, `/t/<prefix_key>`. */
  prefix: string;
}

export interface BackendTargetConfig {
  mode: ApiMode;
  /** Backend origin in direct mode (`VITE_API_URL`). */
  apiUrl: string;
  /** Router origin in router mode (`VITE_ROUTER_URL`). */
  routerUrl: string;
}

const STORAGE_KEY = 'labmango.routedBackend';
/** Backends the signed-in user could choose from (router mode, several workspaces); cleared on sign-out. */
const AVAILABLE_KEY = 'labmango.availableBackends';
/** Prefix of the backend the user chose last; kept across sign-outs to preselect it. */
const PREFERRED_KEY = 'labmango.preferredBackend';

type Env = Record<string, string | boolean | undefined>;

/** `import.meta.env` in the browser bundle; empty under the Node test runner. */
function viteEnv(): Env {
  return ((import.meta as unknown as { env?: Env }).env ?? {}) as Env;
}

const trimSlash = (url: string): string => url.trim().replace(/\/+$/, '');

export function resolveApiMode(raw: unknown): ApiMode {
  const value = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return value === 'router' ? 'router' : 'direct';
}

/** Origin of the page; used when the frontend is served behind its own nginx that proxies the API. */
function pageOrigin(): string {
  return typeof window === 'undefined' ? '' : window.location.origin;
}

/**
 * Empty `VITE_API_URL` / `VITE_ROUTER_URL` mean "same origin": the frontend's nginx proxies `/api/`, `/ws/`
 * (direct mode) or `/routing/`, `/t/` (router mode), so no CORS is involved.
 */
export function readConfig(env: Env = viteEnv(), origin: string = pageOrigin()): BackendTargetConfig {
  const str = (name: string): string => (typeof env[name] === 'string' ? (env[name] as string) : '');
  const mode = resolveApiMode(env.VITE_API_MODE);
  return {
    mode,
    apiUrl: trimSlash(str('VITE_API_URL') || origin),
    routerUrl: trimSlash(str('VITE_ROUTER_URL') || origin),
  };
}

/** `base` + `path` with exactly one slash between them. */
export function joinUrl(base: string, path: string): string {
  if (!path) return base;
  return `${trimSlash(base)}/${path.replace(/^\/+/, '')}`;
}

/** A prefix the Router may return: `/t/<prefix_key>` only (never a host, never `..`). */
export function isSafePrefix(prefix: unknown): prefix is string {
  return typeof prefix === 'string' && /^\/t\/[A-Za-z0-9_-]{1,100}$/.test(prefix);
}

// ------------------------------------------------------------------ selected backend (router mode)

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function getSelectedBackend(): RoutedBackend | null {
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RoutedBackend>;
    if (!isSafePrefix(parsed.prefix)) return null;
    return { backendId: String(parsed.backendId ?? ''), name: String(parsed.name ?? ''), prefix: parsed.prefix };
  } catch {
    return null;
  }
}

export function setSelectedBackend(backend: RoutedBackend): void {
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(backend));
  } catch {
    // Storage may be unavailable (private mode); the session then lasts until the next reload.
  }
  memorySelection = backend;
}

export function clearSelectedBackend(): void {
  memorySelection = null;
  try {
    storage()?.removeItem(STORAGE_KEY);
    storage()?.removeItem(AVAILABLE_KEY);
  } catch {
    // ignore
  }
}

/** Backends the signed-in user may switch between (empty unless they belong to several workspaces). */
export function getAvailableBackends(): RoutedBackend[] {
  try {
    const raw = storage()?.getItem(AVAILABLE_KEY);
    return raw ? parseRouteList(JSON.parse(raw).map(toWire)) : [];
  } catch {
    return [];
  }
}

export function setAvailableBackends(backends: RoutedBackend[]): void {
  try {
    storage()?.setItem(AVAILABLE_KEY, JSON.stringify(backends));
  } catch {
    // Storage unavailable: "Switch workspace" is then not offered; signing out and in still shows the choice.
  }
}

export function getPreferredBackendPrefix(): string | null {
  try {
    const raw = storage()?.getItem(PREFERRED_KEY);
    return isSafePrefix(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function setPreferredBackendPrefix(prefix: string): void {
  if (!isSafePrefix(prefix)) return;
  try {
    storage()?.setItem(PREFERRED_KEY, prefix);
  } catch {
    // ignore
  }
}

/** The choice to preselect: the remembered one when it is still offered, else none. */
export function preselectedChoice(choices: RoutedBackend[], preferredPrefix: string | null): RoutedBackend | null {
  return choices.find((c) => c.prefix === preferredPrefix) ?? null;
}

const toWire = (b: Partial<RoutedBackend>) => ({ backend_id: b.backendId, name: b.name, prefix: b.prefix });

/** Fallback when localStorage cannot be written. */
let memorySelection: RoutedBackend | null = null;

// ------------------------------------------------------------------ base URLs

/** Base URL for a given config and selection (pure; see {@link getApiBaseUrl}). */
export function apiBaseUrlFor(config: BackendTargetConfig, selected: RoutedBackend | null): string {
  if (config.mode === 'direct') return config.apiUrl;
  return selected ? joinUrl(config.routerUrl, selected.prefix) : config.routerUrl;
}

export function isRouterMode(): boolean {
  return readConfig().mode === 'router';
}

/** True when API calls can be made: always in direct mode, after the Router resolved a backend in router mode. */
export function hasBackendTarget(): boolean {
  return !isRouterMode() || (getSelectedBackend() ?? memorySelection) !== null;
}

/** Base of every backend request: `VITE_API_URL`, or `VITE_ROUTER_URL/t/<prefix_key>` in router mode. */
export function getApiBaseUrl(): string {
  return apiBaseUrlFor(readConfig(), getSelectedBackend() ?? memorySelection);
}

/** Same as {@link getApiBaseUrl} with `ws(s)://`. */
export function getWsBaseUrl(): string {
  return getApiBaseUrl().replace(/^http/, 'ws');
}

// ------------------------------------------------------------------ Router lookup

export class BackendRoutingError extends Error {
  readonly status: number | null;
  /** Error code of the Router (`not_routed`, `ambiguous_route`, `invalid_token`, ...), when it answered. */
  readonly code: string | null;
  constructor(message: string, status: number | null, code: string | null = null) {
    super(message);
    this.name = 'BackendRoutingError';
    this.status = status;
    this.code = code;
  }
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** The `data` of a successful `POST /routing/resolve/user`, or `null` when it is not a usable route. */
export function parseRoute(data: unknown): RoutedBackend | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as { backend_id?: unknown; name?: unknown; prefix?: unknown };
  if (!isSafePrefix(d.prefix)) return null;
  return { backendId: String(d.backend_id ?? ''), name: String(d.name ?? ''), prefix: d.prefix };
}

/** Valid routes of a `choices` answer, without duplicates (same prefix), in the Router's order. */
export function parseRouteList(data: unknown): RoutedBackend[] {
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  const routes: RoutedBackend[] = [];
  for (const item of data) {
    const route = parseRoute(item);
    if (route && !seen.has(route.prefix)) {
      seen.add(route.prefix);
      routes.push(route);
    }
  }
  return routes;
}

interface RouterOptions {
  routerUrl?: string;
  fetchImpl?: FetchLike;
}

type RouterBody = { data?: unknown; error?: { code?: unknown; message?: unknown } } | null;

/** POSTs `{id_token}` to a Router routing endpoint. */
async function postIdToken(
  path: string,
  idToken: string,
  options: RouterOptions,
): Promise<{ response: Response; body: RouterBody }> {
  const routerUrl = options.routerUrl ?? readConfig().routerUrl;
  const fetchImpl: FetchLike = options.fetchImpl ?? ((input, init) => fetch(input, init));
  if (!routerUrl) {
    throw new BackendRoutingError('VITE_ROUTER_URL is not configured.', null);
  }
  let response: Response;
  try {
    response = await fetchImpl(joinUrl(routerUrl, path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ id_token: idToken }),
    });
  } catch {
    throw new BackendRoutingError('The LabMango router is unreachable. Check your connection and try again.', null);
  }
  const body = (await response.json().catch(() => null)) as RouterBody;
  return { response, body };
}

/** Asks the Router which backend serves the user of `idToken` (the Microsoft ID token from MSAL). */
export async function resolveBackendForIdToken(idToken: string, options: RouterOptions = {}): Promise<RoutedBackend> {
  const { response, body } = await postIdToken('/routing/resolve/user', idToken, options);
  if (response.ok) {
    const route = parseRoute(body?.data);
    if (route) return route;
    throw new BackendRoutingError('The router returned no usable backend.', response.status);
  }
  const code = typeof body?.error?.code === 'string' ? body.error.code : null;
  const message = typeof body?.error?.message === 'string' ? body.error.message : null;
  if (code === 'not_routed') {
    throw new BackendRoutingError(
      'Your account is not assigned to a workspace yet. Please contact your administrator.',
      response.status,
      code,
    );
  }
  if (code === 'ambiguous_route') {
    throw new BackendRoutingError(
      'Your account is assigned to more than one workspace. Please contact your administrator.',
      response.status,
      code,
    );
  }
  if (code === 'invalid_token') {
    throw new BackendRoutingError('Microsoft sign-in could not be verified. Please try again.', response.status, code);
  }
  throw new BackendRoutingError(
    message ?? `The router answered with an error (${response.status}).`,
    response.status,
    code,
  );
}

/** Where a user signs in: one backend, or a choice among several (workspace membership). */
export type UserRoute = { kind: 'routed'; backend: RoutedBackend } | { kind: 'choose'; choices: RoutedBackend[] };

/**
 * Resolves the user's backend. A user claimed by several backends gets the list to choose from when the Router
 * offers it (`POST /routing/resolve/user/choices`); otherwise the original `ambiguous_route` error is thrown,
 * so an older Router, or one with choosing disabled, keeps the "contact your administrator" message.
 */
export async function resolveUserRoute(idToken: string, options: RouterOptions = {}): Promise<UserRoute> {
  try {
    return { kind: 'routed', backend: await resolveBackendForIdToken(idToken, options) };
  } catch (error) {
    if (!(error instanceof BackendRoutingError) || error.code !== 'ambiguous_route') throw error;
    let choices: RoutedBackend[] = [];
    try {
      const { response, body } = await postIdToken('/routing/resolve/user/choices', idToken, options);
      if (response.ok) choices = parseRouteList(body?.data);
    } catch {
      // Unreachable or unsupported: report the original conflict.
    }
    if (choices.length > 1) return { kind: 'choose', choices };
    if (choices.length === 1) return { kind: 'routed', backend: choices[0] };
    throw error;
  }
}

// ------------------------------------------------------------------ workspace status (server list)

export type BackendStatus =
  | { state: 'checking' }
  | { state: 'online'; latencyMs: number }
  | { state: 'offline' };

/** How long one ping may take before the workspace counts as offline. */
export const PING_TIMEOUT_MS = 4000;

/**
 * Pings a workspace through the Router (`GET /t/<prefix_key>/health/ready`, no credentials) twice and keeps the
 * faster answer, so connection set-up does not count as latency. Any error, timeout or non-2xx is offline:
 * readiness answers 503 when the workspace's database is down, so a workspace that cannot serve shows offline.
 */
export async function pingBackend(
  backend: RoutedBackend,
  options: RouterOptions & { timeoutMs?: number; now?: () => number; attempts?: number } = {},
): Promise<BackendStatus> {
  const routerUrl = options.routerUrl ?? readConfig().routerUrl;
  const fetchImpl: FetchLike = options.fetchImpl ?? ((input, init) => fetch(input, init));
  const now = options.now ?? (() => (typeof performance === 'undefined' ? Date.now() : performance.now()));
  const url = joinUrl(joinUrl(routerUrl, backend.prefix), '/health/ready');
  let best: number | null = null;
  for (let attempt = 0; attempt < (options.attempts ?? 2); attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? PING_TIMEOUT_MS);
    const started = now();
    try {
      const response = await fetchImpl(url, { method: 'GET', cache: 'no-store', credentials: 'omit', signal: controller.signal });
      if (!response.ok) return { state: 'offline' };
      const elapsed = Math.max(0, Math.round(now() - started));
      best = best === null ? elapsed : Math.min(best, elapsed);
    } catch {
      return { state: 'offline' };
    } finally {
      clearTimeout(timer);
    }
  }
  return best === null ? { state: 'offline' } : { state: 'online', latencyMs: best };
}

/** Signal bars (0..4) for a status: 4 under 80 ms, 3 under 200 ms, 2 under 500 ms, else 1; offline 0. */
export function signalBars(status: BackendStatus): number {
  if (status.state !== 'online') return 0;
  const ms = status.latencyMs;
  if (ms < 80) return 4;
  if (ms < 200) return 3;
  if (ms < 500) return 2;
  return 1;
}

/** The workspace used last first, the others in the Router's order (by name). */
export function orderChoices(choices: RoutedBackend[], preferredPrefix: string | null): RoutedBackend[] {
  const preferred = choices.filter((c) => c.prefix === preferredPrefix);
  return [...preferred, ...choices.filter((c) => c.prefix !== preferredPrefix)];
}
