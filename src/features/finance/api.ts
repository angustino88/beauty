import { baseApi } from '@/shared/lib/api';
import { readEveryPage } from '../requisition/everyPage.ts';
import { mapPage } from '../requisition/receivingMapper.ts';
import type {
  IFinanceAnalyticsParams,
  IFinanceExpenseTypeBreakdown,
  IFinanceMonthlyTrends,
  IFinanceSummary,
  IFinancialReport,
  IFinancialReportFilterParams,
} from './types';
import {
  mapFinanceExpenseTypeBreakdown,
  mapFinanceMonthlyTrends,
  mapFinanceSummary,
  mapFinancialReport,
  mapFinancialReportItem,
  reportQuery,
  type ReportQuery,
} from './mapper';

type FetchWithBQ = Parameters<typeof readEveryPage>[0];

/** The report totals, then every page of its rows with the same filters. */
async function readReport(fetchWithBQ: FetchWithBQ, url: string, query: ReportQuery) {
  const report = await fetchWithBQ({ url, params: query });
  if (report.error) return { error: report.error };
  const mapped = mapFinancialReport(report.data);
  const items = await readEveryPage(fetchWithBQ, `${url}/items`, query, (raw, page, size) =>
    mapPage(raw, (row) => mapFinancialReportItem(row, mapped.currency), page, size),
  );
  if ('error' in items) return { error: items.error };
  return { data: { ...mapped, items: items.data } };
}

export const financeApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getFinancialReport: build.query<IFinancialReport, IFinancialReportFilterParams | void>({
      queryFn: (params, _api, _extra, fetchWithBQ) =>
        readReport(fetchWithBQ, '/api/labs/expenses/report', reportQuery(params ?? {}, true)),
      providesTags: [
        { type: 'FinanceReport', id: 'REPORT' },
        { type: 'FinanceReport', id: 'SUMMARY' },
      ],
    }),

    getRoomFinancialReport: build.query<
      IFinancialReport,
      { roomId: number } & IFinancialReportFilterParams
    >({
      queryFn: ({ roomId, ...params }, _api, _extra, fetchWithBQ) =>
        readReport(fetchWithBQ, `/api/labs/rooms/${roomId}/expenses/report`, reportQuery(params, false)),
      providesTags: (_res, _err, { roomId }) => [
        { type: 'FinanceReport', id: `room-${roomId}` },
      ],
    }),

    getFinanceSummary: build.query<IFinanceSummary, IFinanceAnalyticsParams>({
      query: (params) => ({
        url: '/api/labs/analytics/finance/summary',
        params: {
          currency: params.currency,
          start_month: params.start_month,
          end_month: params.end_month,
          timezone: params.timezone,
        },
      }),
      transformResponse: (res: unknown) => mapFinanceSummary(res),
      providesTags: [{ type: 'FinanceReport', id: 'SUMMARY' }],
    }),

    getFinanceMonthlyTrends: build.query<
      IFinanceMonthlyTrends,
      IFinanceAnalyticsParams
    >({
      query: (params) => ({
        url: '/api/labs/analytics/finance/monthly-trends',
        params: {
          currency: params.currency,
          start_month: params.start_month,
          end_month: params.end_month,
          timezone: params.timezone,
        },
      }),
      transformResponse: (res: unknown) => mapFinanceMonthlyTrends(res),
      providesTags: [{ type: 'FinanceReport', id: 'TRENDS' }],
    }),

    getFinanceExpenseTypeBreakdown: build.query<
      IFinanceExpenseTypeBreakdown,
      IFinanceAnalyticsParams
    >({
      query: (params) => ({
        url: '/api/labs/analytics/finance/expense-type-breakdown',
        params: {
          currency: params.currency,
          start_month: params.start_month,
          end_month: params.end_month,
          timezone: params.timezone,
        },
      }),
      transformResponse: (res: unknown) => mapFinanceExpenseTypeBreakdown(res),
      providesTags: [{ type: 'FinanceReport', id: 'BREAKDOWN' }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetFinancialReportQuery,
  useGetRoomFinancialReportQuery,
  useGetFinanceSummaryQuery,
  useGetFinanceMonthlyTrendsQuery,
  useGetFinanceExpenseTypeBreakdownQuery,
} = financeApi;
