/**
 * Money display shared by requisitions, expenses and finance reports.
 *
 * Decimal places follow the currency: the admin-managed list (`/api/labs/currencies`, `minor_units`) when it has
 * been loaded, else the ISO 4217 default the browser knows (2 for EUR and USD, 0 for JPY and VND).
 */

const listedDigits = new Map<string, number>();
const intlDigits = new Map<string, number>();

/** Called with the loaded currency list so formatting follows the admin's decimal places. */
export function rememberCurrencyDigits(currencies: readonly { code: string; minor_units: number }[]): void {
  for (const { code, minor_units } of currencies) listedDigits.set(code, minor_units);
}

export function currencyFractionDigits(currency: string): number {
  const listed = listedDigits.get(currency);
  if (listed !== undefined) return listed;
  let digits = intlDigits.get(currency);
  if (digits === undefined) {
    try {
      digits = new Intl.NumberFormat('en-US', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
    } catch {
      digits = 2; // not an ISO code the browser knows
    }
    intlDigits.set(currency, digits);
  }
  return digits;
}

/** `1,234.50` for EUR, `1,234,500` for VND: the amount alone, for tables that state the currency once. */
export function formatAmount(value: number, currency: string, locale?: string): string {
  const digits = currencyFractionDigits(currency);
  return value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** `EUR 1,234.50`, `VND 1,234,500`. */
export function formatMoney(value: number, currency: string): string {
  return `${currency} ${formatAmount(value, currency)}`;
}

/** Amount for a form input in this currency: no decimals for VND or JPY. */
export function inputPrecision(currency: string | undefined): number {
  return currency ? currencyFractionDigits(currency) : 2;
}
