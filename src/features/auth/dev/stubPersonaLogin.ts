/**
 * Developer sign-in as a stub persona (local development only).
 *
 * The backend's stub Entra issuer (`python -m tools.stubs entra serve --browser-login`, see the backend's
 * tools/stubs/README.md) mints an ID token for a persona. The frontend sends it to the unchanged
 * `POST /api/aad-login`, exactly like the token from a Microsoft redirect, so nothing in the backend's
 * validation is bypassed. Enabled only under `npm run dev` with `VITE_STUB_ENTRA_URL` set.
 */

type EnvRecord = Record<string, string | boolean | undefined>;

export interface StubPersona {
  key: string;
  name: string;
  username: string;
  /** Main role: "", "member", "coord" or "admin". */
  labs_role: string;
  /** Extra roles ("storekeeper", "finance"); the backend counts them only for "coord" and "admin". */
  extra_labs_roles?: string[];
  backend: string;
  bound: boolean;
  active: boolean;
}

export interface StubIdToken {
  id_token: string;
  nonce_secret: string;
}

const STUB_SESSION_KEY = 'lm:stubPersona';

function readViteEnv(): EnvRecord {
  return ((import.meta as unknown as { env?: EnvRecord }).env ?? {}) as EnvRecord;
}

/** The stub issuer's URL, or null outside `npm run dev` or when it is not configured or not on loopback. */
export function resolveStubEntraUrl(env: EnvRecord = readViteEnv()): string | null {
  if (env.DEV !== true) return null;
  const raw = typeof env.VITE_STUB_ENTRA_URL === 'string' ? env.VITE_STUB_ENTRA_URL.trim().replace(/\/+$/, '') : '';
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    const loopback = host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.localhost');
    return loopback ? raw : null;
  } catch {
    return null;
  }
}

/** `olivia.localhost` → `olivia`: the persona a per-user host name is meant for. */
export function personaKeyFromHostname(hostname: string): string | null {
  const match = /^([a-z0-9-]+)\.localhost$/i.exec(hostname);
  return match ? match[1].toLowerCase() : null;
}

/** Usable personas first, then by role (approvers and owners up top), then name. */
export function sortPersonas(personas: StubPersona[]): StubPersona[] {
  const rank: Record<string, number> = { admin: 0, coord: 1, member: 2, '': 3 };
  return [...personas].sort((a, b) => {
    const usable = Number(b.active && b.bound) - Number(a.active && a.bound);
    if (usable) return usable;
    const role = (rank[a.labs_role] ?? 5) - (rank[b.labs_role] ?? 5);
    return role || a.name.localeCompare(b.name);
  });
}

export async function fetchStubPersonas(baseUrl: string): Promise<StubPersona[]> {
  const response = await fetch(`${baseUrl}/browser/personas`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Stub issuer answered ${response.status}. Is it running with --browser-login?`);
  const payload = (await response.json()) as { personas?: StubPersona[] };
  return payload.personas ?? [];
}

export async function mintStubIdToken(baseUrl: string, persona: string): Promise<StubIdToken> {
  const response = await fetch(`${baseUrl}/browser/id-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ persona }),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Stub issuer refused persona ${persona} (${response.status}).`);
  return (await response.json()) as StubIdToken;
}

/** Remembers that this tab's session came from a stub persona, so sign-out does not redirect to Microsoft. */
export const stubSession = {
  set: (persona: string): void => localStorage.setItem(STUB_SESSION_KEY, persona),
  clear: (): void => localStorage.removeItem(STUB_SESSION_KEY),
  get: (): string | null => {
    try {
      return localStorage.getItem(STUB_SESSION_KEY);
    } catch {
      return null;
    }
  },
};
