import { useState } from 'react';
import { DatePicker, Typography } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { InlineAlert } from '@/shared/notifications';
import dayjs, { type Dayjs } from 'dayjs';
import {
  useLabsAnalyticsBookedVsUsedRetrieveQuery,
  useLabsAnalyticsEquipmentAvailabilityRetrieveQuery,
} from '@/shared/api/generated/api';
import { MeterStat, StatGrid, StatTile } from '@/shared/components/detail/DetailPrimitives';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { ChartEmpty, RankedList, formatNumber, useChartTheme } from '@/shared/charts';
import { equipmentStatusLabel, equipmentStatusTone } from '@/features/lab-equipment/shared/utils/equipmentStatus';
import { DEFAULT_DURATION, DEFAULT_TIMEZONE, lastShownDay, toDurationBounds } from '../../utils/charts';
import { getPeriodError } from '../../utils/periodError';
import styles from './OperationalAnalyticsCards.module.css';
import type { EquipmentAvailabilityItemRead } from '@/shared/api/generated/api';
import { ContentLoader } from '@/shared/components/ContentLoader';

const { RangePicker } = DatePicker;
const hours = (value: unknown) => `${formatNumber(Number(value ?? 0))} h`;

export function OperationalAnalyticsCards() {
  const theme = useChartTheme();
  const [range, setRange] = useState<[Dayjs, Dayjs]>(() => [
    dayjs(DEFAULT_DURATION.ends_at_gte).tz(DEFAULT_TIMEZONE),
    lastShownDay(DEFAULT_DURATION.starts_at_lt),
  ]);
  const bounds = toDurationBounds(range[0].format('YYYY-MM-DD'), range[1].format('YYYY-MM-DD'));
  const params = { endsAtGte: bounds.ends_at_gte, startsAtLt: bounds.starts_at_lt };
  const bookings = useLabsAnalyticsBookedVsUsedRetrieveQuery(params);
  const availability = useLabsAnalyticsEquipmentAvailabilityRetrieveQuery(params);
  const bookingPeriodError = getPeriodError(bookings.error);
  const bookingData = bookings.currentData?.data;
  const equipmentData = availability.currentData?.data;
  const topBookedBenches = (bookingData?.benches ?? [])
    .filter((bench) => bench.booked_hours > 0)
    .sort((a, b) => b.booked_hours - a.booked_hours)
    .slice(0, 5);

  return (
    <>
      <div className={styles.period}>
        <Typography.Text strong>Reporting period</Typography.Text>
        <RangePicker
          value={range}
          allowClear={false}
          format="DD MMM YYYY"
          disabledDate={(day) => day.isAfter(dayjs().tz(DEFAULT_TIMEZONE), 'day')}
          onChange={(dates) => {
            if (dates?.[0] && dates[1] && !dates[0].isAfter(dates[1])) setRange([dates[0], dates[1]]);
          }}
        />
      </div>
      <div className={styles.grid}>
        <section className={styles.card}>
          <header><h3>Booked vs used hours</h3><span>How much booked bench time was actually used</span></header>
          {bookings.isFetching ? <ContentLoader rows={5} minHeight={180} label="Loading booking utilization" />
            : bookingPeriodError ? <InlineAlert variant="error" title="This period cannot be shown" description={bookingPeriodError} />
            : bookings.isError ? <InlineAlert variant="error" title="Unable to load booking utilization" onRetry={() => void bookings.refetch()} />
              : bookingData ? (
                <>
                  <StatGrid>
                    <MeterStat
                      higherIsBetter
                      label="Used of booked"
                      used={Number((bookingData.total_used_hours ?? 0).toFixed(1))}
                      total={Number((bookingData.total_booked_hours ?? 0).toFixed(1))}
                      unit="h"
                      detail={bookingData.used_to_booked_ratio == null ? 'Ratio not available' : `${formatNumber((bookingData.used_to_booked_ratio ?? 0) * 100)}% utilisation`}
                    />
                    <StatTile label="Booked of working time" value={hours(bookingData.total_booked_hours)} detail={`${hours(bookingData.official_working_hours)} official working time`} />
                  </StatGrid>
                  <h4 className={styles.subhead}>Most booked benches</h4>
                  {topBookedBenches.length ? (
                    <RankedList
                      color={theme.series[0]}
                      unit="h"
                      items={topBookedBenches.map((bench) => ({
                        key: String(bench.bench.id),
                        label: bench.bench.name,
                        value: bench.booked_hours,
                      }))}
                    />
                  ) : <ChartEmpty>No bench bookings in this period</ChartEmpty>}
                </>
              ) : <ChartEmpty>No utilization data</ChartEmpty>}
        </section>

        <section className={styles.card}>
          <header><h3>Equipment availability</h3><span>Uptime and outages per tracked device</span></header>
          {availability.isFetching ? <ContentLoader rows={5} minHeight={180} label="Loading equipment availability" />
            : availability.isError ? <InlineAlert variant="error" title="Unable to load equipment availability" onRetry={() => void availability.refetch()} />
              : equipmentData ? (
                <>
                  <StatGrid>
                    <StatTile label="Tracked equipment" value={formatNumber(equipmentData.equipment_count)} />
                    <StatTile label="Average uptime" value={equipmentData.average_uptime_percent == null ? 'N/A' : `${formatNumber(equipmentData.average_uptime_percent)}%`} />
                  </StatGrid>
                  <Table
                    className={styles.table}
                    rowKey={(row) => String(row.equipment.id)}
                    size="small"
                    scroll={{ x: 520 }}
                    pagination={{ pageSize: 5, hideOnSinglePage: true }}
                    dataSource={equipmentData.items}
                    columns={[
                      { title: 'Equipment', key: 'equipment', ellipsis: true, render: (_: unknown, row: EquipmentAvailabilityItemRead) => row.equipment.name },
                      {
                        title: 'Uptime', dataIndex: 'uptime_percent', width: 132,
                        render: (value: number) => {
                          const pct = Math.max(0, Math.min(100, Number(value ?? 0)));
                          const color = pct >= 98 ? theme.tone.success : pct >= 95 ? theme.tone.warning : theme.tone.danger;
                          return (
                            <span className={styles.uptime}>
                              <span className={styles.uptimeTrack}><span style={{ width: `${pct}%`, background: color }} /></span>
                              {formatNumber(pct)}%
                            </span>
                          );
                        },
                      },
                      {
                        title: 'Downtime', dataIndex: 'unavailable_hours', align: 'right', width: 110,
                        render: (value: number, row: EquipmentAvailabilityItemRead) => (
                          <span className={styles.downtime}>{hours(value)}<small>{row.outage_count ?? 0} {row.outage_count === 1 ? 'outage' : 'outages'}</small></span>
                        ),
                      },
                      { title: 'Status', dataIndex: 'current_status', width: 140, render: (status: string) => <StatusBadge tone={equipmentStatusTone(status)} label={equipmentStatusLabel(status)} /> },
                    ]}
                  />
                </>
              ) : <ChartEmpty>No availability data</ChartEmpty>}
        </section>
      </div>
    </>
  );
}
