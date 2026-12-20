import { Card, Segmented, Space, Typography } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { useMemo, useState } from 'react';
import { baseApi } from '@/shared/lib/api';
import { InlineAlert } from '@/shared/notifications';
import { lastDays, mapNoShowReport, type NoShowGroup, type NoShowReport, type NoShowRow } from './noShows';

const noShowApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getNoShowReport: build.query<NoShowReport, { from_date_time: string; to_date_time: string; group_by: NoShowGroup }>({
      query: (params) => ({ url: '/api/labs/analytics/no-shows', params }),
      transformResponse: mapNoShowReport,
    }),
  }),
  overrideExisting: false,
});

const { useGetNoShowReportQuery } = noShowApi;

/** Who and which benches book without turning up (P2.3). A report only: nothing changes for the people listed. */
export function NoShowReportCard() {
  const [days, setDays] = useState(30);
  const [groupBy, setGroupBy] = useState<NoShowGroup>('user');
  // The window is fixed per selection so the query key stays stable between renders.
  const period = useMemo(() => lastDays(days), [days]);
  const { data, isFetching, isError, refetch } = useGetNoShowReportQuery({ ...period, group_by: groupBy });

  return (
    <Card
      title="No-shows"
      extra={
        <Space wrap>
          <Segmented
            value={groupBy}
            onChange={(value) => setGroupBy(value as NoShowGroup)}
            options={[
              { value: 'user', label: 'By person' },
              { value: 'bench', label: 'By bench' },
            ]}
          />
          <Segmented
            value={days}
            onChange={(value) => setDays(Number(value))}
            options={[30, 90, 365].map((d) => ({ value: d, label: `${d} days` }))}
          />
        </Space>
      }
    >
      {isError ? (
        <InlineAlert variant="warning" title="The no-show report could not be loaded" onRetry={() => void refetch()} />
      ) : (
        <>
          <Typography.Paragraph type="secondary">
            Approved bookings nobody checked in to within 10 minutes of the start
            {data ? `: ${data.totalNoShows} of ${data.totalBookings} bookings in this period.` : '.'}
          </Typography.Paragraph>
          <Table<NoShowRow>
            size="small"
            rowKey="key"
            loading={isFetching}
            dataSource={data?.rows ?? []}
            pagination={{ pageSize: 10, hideOnSinglePage: true }}
            locale={{ emptyText: 'No no-shows in this period' }}
            columns={[
              { title: groupBy === 'user' ? 'Person' : 'Bench', dataIndex: 'name' },
              { title: 'No-shows', dataIndex: 'noShows', align: 'right', width: 110 },
              { title: 'Bookings', dataIndex: 'bookings', align: 'right', width: 110 },
              {
                title: 'Rate',
                dataIndex: 'rate',
                align: 'right',
                width: 90,
                render: (rate: number) => `${Math.round(rate * 100)}%`,
              },
            ]}
          />
        </>
      )}
    </Card>
  );
}

export default NoShowReportCard;
