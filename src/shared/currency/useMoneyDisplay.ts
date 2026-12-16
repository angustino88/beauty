import { useCallback, useMemo } from 'react';
import { useGetCurrenciesQuery } from './currencyApi';
import { buildRateTable, convertAmount, sumInCurrency } from './convert';
import { useDisplayCurrency } from './displayCurrency';
import { formatMoney } from './format';

/**
 * Formats amounts in the display currency the user picked (approximate, `≈ VND 27,500,000`), or in their own
 * currency when none is picked or a rate is missing. Stored amounts never change.
 */
export function useMoneyDisplay() {
  const [displayCurrency] = useDisplayCurrency();
  const { data: currencies } = useGetCurrenciesQuery({ includeInactive: true });
  const rates = useMemo(() => buildRateTable(currencies ?? []), [currencies]);
  const target = displayCurrency && rates.has(displayCurrency) ? displayCurrency : null;

  const format = useCallback(
    (amount: number, currency: string): string => {
      if (!target || target === currency) return formatMoney(amount, currency);
      const converted = convertAmount(amount, currency, target, rates);
      return converted === null ? formatMoney(amount, currency) : `≈ ${formatMoney(converted, target)}`;
    },
    [target, rates],
  );

  /** Original amount, for a tooltip next to a converted one; undefined when nothing was converted. */
  const original = useCallback(
    (amount: number, currency: string): string | undefined =>
      target && target !== currency && rates.has(currency) ? formatMoney(amount, currency) : undefined,
    [target, rates],
  );

  /** Sum of amounts in several currencies in the display currency; null when no display currency is picked. */
  const total = useCallback(
    (amounts: readonly { amount: number; currency: string }[]) => {
      if (!target) return null;
      const sum = sumInCurrency(amounts, target, rates);
      return { ...sum, text: `≈ ${formatMoney(sum.total, target)}` };
    },
    [target, rates],
  );

  return { displayCurrency: target, format, original, total };
}
