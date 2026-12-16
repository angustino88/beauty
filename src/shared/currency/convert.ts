/**
 * Display conversion: show an amount in another currency using the exchange rates from `/api/labs/currencies`.
 * Rates are "units per 1 default currency" (the default's rate is 1). Stored amounts are never converted; a converted
 * amount is always marked approximate (≈).
 */

export type RateTable = ReadonlyMap<string, number>;

export function buildRateTable(currencies: readonly { code: string; exchange_rate: number | null }[]): RateTable {
  const table = new Map<string, number>();
  for (const { code, exchange_rate } of currencies) {
    if (exchange_rate !== null && Number.isFinite(exchange_rate) && exchange_rate > 0) table.set(code, exchange_rate);
  }
  return table;
}

/** `amount` in `from` expressed in `to`; null when either currency has no rate. */
export function convertAmount(amount: number, from: string, to: string, rates: RateTable): number | null {
  if (from === to) return amount;
  const fromRate = rates.get(from);
  const toRate = rates.get(to);
  if (fromRate === undefined || toRate === undefined) return null;
  return (amount / fromRate) * toRate;
}

/**
 * Sum amounts in several currencies in `to`. `complete` is false when some currency has no rate; those amounts are
 * left out and listed in `unconverted`.
 */
export function sumInCurrency(
  amounts: readonly { amount: number; currency: string }[],
  to: string,
  rates: RateTable,
): { total: number; complete: boolean; unconverted: string[] } {
  let total = 0;
  const unconverted = new Set<string>();
  for (const { amount, currency } of amounts) {
    const value = convertAmount(amount, currency, to, rates);
    if (value === null) unconverted.add(currency);
    else total += value;
  }
  return { total, complete: unconverted.size === 0, unconverted: [...unconverted] };
}
