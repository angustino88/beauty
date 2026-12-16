import { baseApi } from '@/shared/lib/api';
import { rememberCurrencyDigits } from './format';

/** One currency from the admin-managed list (`GET /api/labs/currencies`). */
export interface ICurrency {
  code: string;
  name: string;
  symbol: string;
  minor_units: number;
  /** Units of this currency per 1 unit of the default currency (display conversion only); null: no rate. */
  exchange_rate: number | null;
  /** 'feed' (daily from the exchange-rate API) or 'manual' (typed by an administrator). */
  rate_source: string;
  rate_updated_at: string | null;
  is_active: boolean;
  is_default: boolean;
}

function readRate(value: unknown): number | null {
  const rate = typeof value === 'string' || typeof value === 'number' ? Number(value) : NaN;
  return Number.isFinite(rate) && rate > 0 ? rate : null;
}

function readChoiceValue(value: unknown): string {
  if (typeof value === 'string') return value;
  const choice = value as { value?: unknown } | null;
  return typeof choice?.value === 'string' ? choice.value : 'feed';
}

export function mapCurrencies(res: unknown): ICurrency[] {
  const rows = (res as { data?: unknown })?.data ?? res;
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    const raw = row as Record<string, unknown>;
    const r = row as Partial<ICurrency>;
    if (typeof r.code !== 'string' || !/^[A-Z]{3}$/.test(r.code)) return [];
    return [
      {
        code: r.code,
        name: typeof r.name === 'string' && r.name ? r.name : r.code,
        symbol: typeof r.symbol === 'string' ? r.symbol : '',
        minor_units: typeof r.minor_units === 'number' ? r.minor_units : 2,
        exchange_rate: readRate(raw.exchange_rate),
        rate_source: readChoiceValue(raw.rate_source),
        rate_updated_at: typeof raw.rate_updated_at === 'string' ? raw.rate_updated_at : null,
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
