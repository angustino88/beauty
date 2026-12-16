import { baseApi } from '@/shared/lib/api';
import { rememberCurrencyDigits } from './format';

/** One currency from the admin-managed list (`GET /api/labs/currencies`). */
export interface ICurrency {
  code: string;
  name: string;
  symbol: string;
  minor_units: number;
  is_active: boolean;
  is_default: boolean;
}

export function mapCurrencies(res: unknown): ICurrency[] {
  const rows = (res as { data?: unknown })?.data ?? res;
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    const r = row as Partial<ICurrency>;
    if (typeof r.code !== 'string' || !/^[A-Z]{3}$/.test(r.code)) return [];
    return [
      {
        code: r.code,
        name: typeof r.name === 'string' && r.name ? r.name : r.code,
        symbol: typeof r.symbol === 'string' ? r.symbol : '',
        minor_units: typeof r.minor_units === 'number' ? r.minor_units : 2,
        is_active: r.is_active !== false,
        is_default: r.is_default === true,
      },
    ];
  });
}

export const currencyApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /** Active currencies (for new records); `includeInactive` adds switched-off ones (reports on old records). */
    getCurrencies: build.query<ICurrency[], { includeInactive?: boolean } | void>({
      query: (args) => ({
        url: '/api/labs/currencies',
        params: args && args.includeInactive ? { include_inactive: 'true' } : undefined,
      }),
      transformResponse: (res: unknown) => {
        const currencies = mapCurrencies(res);
        rememberCurrencyDigits(currencies);
        return currencies;
      },
      keepUnusedDataFor: 600,
    }),
  }),
});

export const { useGetCurrenciesQuery } = currencyApi;
