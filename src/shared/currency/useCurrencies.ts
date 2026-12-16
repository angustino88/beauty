import { useMemo } from 'react';
import { useGetCurrenciesQuery, type ICurrency } from './currencyApi';

/** Used only until the list loads, or if it cannot be loaded. */
export const FALLBACK_CURRENCY = 'EUR';

export interface CurrencySelectOption {
  label: string;
  value: string;
}

export function currencyLabel(currency: Pick<ICurrency, 'code' | 'symbol'>): string {
  return currency.symbol ? `${currency.code} (${currency.symbol})` : currency.code;
}

export interface UseCurrenciesOptions {
  /** A code the record already has: kept as an option even if an administrator has since switched it off. */
  keep?: string | null;
  /** List switched-off currencies too (finance reports over older records). */
  includeInactive?: boolean;
}

/** The currencies a new requisition or expense may use, for a select box, plus the default currency. */
export function useCurrencies({ keep, includeInactive = false }: UseCurrenciesOptions = {}) {
  const { data, isLoading, isError } = useGetCurrenciesQuery(includeInactive ? { includeInactive } : undefined);
  return useMemo(() => {
    const currencies = data ?? [];
    const options: CurrencySelectOption[] = currencies.map((c) => ({ label: currencyLabel(c), value: c.code }));
    if (keep && !options.some((o) => o.value === keep)) options.push({ label: keep, value: keep });
    if (options.length === 0) options.push({ label: FALLBACK_CURRENCY, value: FALLBACK_CURRENCY });
    const defaultCurrency = currencies.find((c) => c.is_default)?.code ?? currencies[0]?.code ?? FALLBACK_CURRENCY;
    return { currencies, options, defaultCurrency, isLoading, isError };
  }, [data, keep, isLoading, isError]);
}
