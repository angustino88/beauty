export type EnvRecord = Record<string, string | boolean | undefined>;

export function readViteEnv(): EnvRecord {
  return ((import.meta as unknown as { env?: EnvRecord }).env ?? {}) as EnvRecord;
}

function readString(env: EnvRecord, key: string): string {
  const value = env[key];
  return typeof value === 'string' ? value.trim() : '';
}

function isValidUrl(value: string, allowedProtocols: readonly string[]): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return allowedProtocols.includes(parsed.protocol);
  } catch {
    return false;
  }
}

export interface MsalEnvConfig {
  clientId: string;
  tenantId: string;
  authority: string;
  redirectUri: string;
  isConfigured: boolean;
  missingKeys: string[];
}

export function readMsalEnv(env: EnvRecord = readViteEnv(), fallbackOrigin = ''): MsalEnvConfig {
  const clientId = readString(env, 'VITE_CLIENT_ID');
  const tenantId = readString(env, 'VITE_TENANT_ID');
  const redirectUri = readString(env, 'VITE_REDIRECT_URI') || (fallbackOrigin ? `${fallbackOrigin.replace(/\/+$/, '')}/about` : '');
  const missingKeys: string[] = [];
  if (!clientId) missingKeys.push('VITE_CLIENT_ID');
  if (!tenantId) missingKeys.push('VITE_TENANT_ID');
  if (!redirectUri) missingKeys.push('VITE_REDIRECT_URI');

  return {
    clientId,
    tenantId,
    authority: tenantId ? `https://login.microsoftonline.com/${tenantId}` : 'https://login.microsoftonline.com/common',
    redirectUri,
    isConfigured: missingKeys.length === 0,
    missingKeys,
  };
}

/**
 * Returns the chatbot WebSocket endpoint (`<VITE_WS_URL_CHATBOT>/booking`), or `null`
 * when the chatbot integration is not configured or has an invalid WebSocket URL.
 */
export function resolveChatbotWsUrl(env: EnvRecord = readViteEnv()): string | null {
  const raw = readString(env, 'VITE_WS_URL_CHATBOT').replace(/\/+$/, '');
  if (!raw || !isValidUrl(raw, ['ws:', 'wss:'])) return null;
  return `${raw}/booking`;
}

/**
 * Returns the chatbot's HTTP address, next to its WebSocket one (`wss://chat.example.com/ws` →
 * `https://chat.example.com`), or `null` when the chatbot is not configured.
 */
export function resolveChatbotHttpUrl(env: EnvRecord = readViteEnv()): string | null {
  const ws = resolveChatbotWsUrl(env);
  return ws && ws.replace(/\/booking$/, '').replace(/\/ws$/, '').replace(/^ws/i, 'http');
}

/** Optional external help/instructions URL shown on authentication error screens. */
export function resolveHelpUrl(env: EnvRecord = readViteEnv()): string | null {
  const raw = readString(env, 'VITE_HELP_URL');
  return isValidUrl(raw, ['https:', 'http:']) ? raw : null;
}

/** Optional client telemetry beacon URL for production error and Web Vitals reporting. */
export function resolveTelemetryEndpoint(env: EnvRecord = readViteEnv()): string | null {
  const raw = readString(env, 'VITE_TELEMETRY_ENDPOINT');
  if (!raw) return null;
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  return isValidUrl(raw, ['https:', 'http:']) ? raw : null;
}

export interface ErrorTrackingEnvConfig {
  dsn: string;
  environment: string;
  release: string | undefined;
}

/**
 * Self-hosted GlitchTip (Sentry-compatible) error tracking; `null` when `VITE_SENTRY_DSN` is unset or not an
 * http(s) URL. The DSN is public by design: it only lets a browser submit events to that one project.
 */
export function resolveErrorTrackingConfig(env: EnvRecord = readViteEnv()): ErrorTrackingEnvConfig | null {
  const dsn = readString(env, 'VITE_SENTRY_DSN');
  if (!isValidUrl(dsn, ['https:', 'http:'])) return null;
  return {
    dsn,
    environment: readString(env, 'VITE_SENTRY_ENVIRONMENT') || 'production',
    release: readString(env, 'VITE_SENTRY_RELEASE') || undefined,
  };
}
