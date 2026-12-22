import { readViteEnv, type EnvRecord } from './env.ts';

const DEFAULT_COMPANY_NAME = 'Bosch';
const DEFAULT_EMAIL_DOMAIN = 'bosch.com';
const BOSCH_TAGLINE = 'Invented for life';

export interface Company {
  /** Shown on the sign-in page, in the header and on printed equipment labels. */
  name: string;
  /** Completes a username into an email address; null when it isn't known for this company. */
  emailDomain: string | null;
  /** Printed beside the name on equipment labels; empty for none. */
  tagline: string;
}

/**
 * The company this deployment belongs to: `VITE_COMPANY_NAME` (default Bosch) and `VITE_COMPANY_EMAIL_DOMAIN`.
 * Bosch's email domain and tagline are defaults for Bosch only, so another company never shows them.
 */
export function resolveCompany(env: EnvRecord = readViteEnv()): Company {
  const read = (key: string) => {
    const value = env[key];
    return typeof value === 'string' ? value.trim() : '';
  };
  const name = read('VITE_COMPANY_NAME') || DEFAULT_COMPANY_NAME;
  const isDefault = name.toLowerCase() === DEFAULT_COMPANY_NAME.toLowerCase();
  const emailDomain = read('VITE_COMPANY_EMAIL_DOMAIN').replace(/^@/, '');
  return {
    name,
    emailDomain: emailDomain || (isDefault ? DEFAULT_EMAIL_DOMAIN : null),
    tagline: isDefault ? BOSCH_TAGLINE : '',
  };
}

/** `alex` → `alex@bosch.com`. A username that is already an address, or an unknown domain, stays as it is. */
export function companyEmail(username: string, company: Company): string {
  return username.includes('@') || !company.emailDomain ? username : `${username}@${company.emailDomain}`;
}

export const COMPANY = resolveCompany();
