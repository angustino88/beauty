/** What the browser knows about countries, so nobody has to look up a code or a time zone. */

/** Chromium lists some zones under names the time zone database gave up; nobody would look for those. */
const CURRENT_NAMES: Record<string, string> = {
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Europe/Kiev': 'Europe/Kyiv',
};
const currentName = (zone: string) => CURRENT_NAMES[zone] ?? zone;

/** The browser's own list lacks UTC, which the backend accepts. */
export const TIMEZONES = ['UTC', ...Intl.supportedValuesOf('timeZone').filter((name) => name.includes('/'))]
  .map(currentName)
  .map((value) => ({ value, label: value.replaceAll('_', ' ') }));

/** "Hồ Chí Minh City", "Ho Chi Minh  city" and "ho chi minh city" are one place. */
export const placeKey = (name: string) =>
  name.normalize('NFD').replace(/đ/gi, 'd').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();

let codes: Map<string, string> | null = null;

function countryCodes(): Map<string, string> {
  const names = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' });
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  const found = letters.flatMap((first) => letters.flatMap((second): [string, string][] => {
    const code = first + second;
    // A withdrawn code (VD, North Vietnam) answers with the name of the country that took its place.
    const name = new Intl.Locale(`und-${code}`).region === code ? names.of(code) : undefined;
    return name ? [[placeKey(name), code]] : [];
  }));
  return new Map(found);
}

/** ISO code of a country by its English name; null when the browser does not know the name. */
export function countryCode(name: string): string | null {
  codes ??= countryCodes();
  return codes.get(placeKey(name)) ?? null;
}

/** The time zone of a country that has only one. */
export function onlyTimezone(country: string): string | null {
  const code = countryCode(country);
  if (!code) return null;
  // Too new for TypeScript's own types; older browsers have the getter, others neither.
  const locale = new Intl.Locale(`und-${code}`) as Intl.Locale & { getTimeZones?: () => string[]; timeZones?: string[] };
  const zones = locale.getTimeZones?.() ?? locale.timeZones ?? [];
  return zones.length === 1 ? currentName(zones[0]) : null;
}
