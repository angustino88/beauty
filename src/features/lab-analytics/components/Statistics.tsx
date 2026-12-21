import { Button, Col, Modal, Row } from '@/components/ui/controls';
import { InlineAlert } from '@/shared/notifications';
import { useMemo, useState } from 'react';
import { ExportOutlined } from '@/shared/icons';
import { MiniBars, StatTriplet, TrendChip, useChartTheme } from '@/shared/charts';
import { Skeleton } from '@/components/ui/skeleton';
import styles from './Statistics.module.css';
import {
  useGetBookingCountStatisticsQuery,
  useGetBookingTrendSeriesQuery,
  useGetLabCountStatisticsQuery,
  useGetLabCountTrendSeriesQuery,
  useGetLabVisitStatisticsQuery,
  useGetLabVisitTrendSeriesQuery,
  useGetUserCountStatisticsQuery,
  useGetUserCountTrendSeriesQuery,
} from '../api/statisticsEndpoints';
import type { StatisticUnit } from '../types';
import { analyticsColumnIndex, processDateLabels } from '../utils/charts';
import { exportRowsToExcel } from '../utils/export';
import { StatisticsChart } from './charts';
import { DateUnitFilter } from './filters';
import { ContentLoader } from '@/shared/components/ContentLoader';

type StatKey = 'labVisitChart' | 'bookingCountChart' | 'userCountChart' | 'labCountChart';

const DAY_PARAMS = { unit: 'day' as const };

export function Statistics() {
  const chartTheme = useChartTheme();
  const [modalOpen, setModalOpen] = useState<StatKey | ''>('');
  const [unitByKey, setUnitByKey] = useState<Record<StatKey, StatisticUnit>>({
    labVisitChart: 'day',
    bookingCountChart: 'day',
    userCountChart: 'day',
    labCountChart: 'day',
  });

  const { data: labVisits, isFetching: labVisitLoading, isError: labVisitError, refetch: retryLabVisits } = useGetLabVisitStatisticsQuery();
  const { data: bookingCount, isFetching: bookingCountLoading, isError: bookingCountError, refetch: retryBookings } = useGetBookingCountStatisticsQuery();
  const { data: userCount, isFetching: userCountLoading, isError: userCountError, refetch: retryUsers } = useGetUserCountStatisticsQuery();
  const { data: labCount, isFetching: labCountLoading, isError: labCountError, refetch: retryLabs } = useGetLabCountStatisticsQuery();

  // KPI cards always show the daily sparkline so switching the modal's bucket size doesn't mutate the cards.
  const { data: labVisitDaily = [], isError: labVisitDailyError, refetch: retryLabVisitDaily } = useGetLabVisitTrendSeriesQuery(DAY_PARAMS);
  const { data: bookingDaily = [], isError: bookingDailyError, refetch: retryBookingDaily } = useGetBookingTrendSeriesQuery(DAY_PARAMS);
  const { data: userDaily = [], isError: userDailyError, refetch: retryUserDaily } = useGetUserCountTrendSeriesQuery(DAY_PARAMS);
  const { data: labDaily = [], isError: labDailyError, refetch: retryLabDaily } = useGetLabCountTrendSeriesQuery(DAY_PARAMS);

  // Modal trend series (shares RTK Query cache with the daily series when unit === 'day').
  const labVisitModal = useGetLabVisitTrendSeriesQuery({ unit: unitByKey.labVisitChart }, { skip: modalOpen !== 'labVisitChart' });
  const bookingModal = useGetBookingTrendSeriesQuery({ unit: unitByKey.bookingCountChart }, { skip: modalOpen !== 'bookingCountChart' });
  const userModal = useGetUserCountTrendSeriesQuery({ unit: unitByKey.userCountChart }, { skip: modalOpen !== 'userCountChart' });
  const labModal = useGetLabCountTrendSeriesQuery({ unit: unitByKey.labCountChart }, { skip: modalOpen !== 'labCountChart' });

  const statisticsMap = useMemo(
    () => [
      {
        statistics: labVisits,
        title: 'Weekly visitors',
        key: 'labVisitChart' as const,
        unit: 'visits',
        colorIndex: 0,
        loading: labVisitLoading,
        error: labVisitError || labVisitDailyError,
        modalError: labVisitError || labVisitModal.isError,
        modalLoading: labVisitModal.isFetching,
        retry: () => { void retryLabVisits(); void retryLabVisitDaily(); if (modalOpen === 'labVisitChart') void labVisitModal.refetch(); },
        cardData: labVisitDaily,
        modalData: labVisitModal.currentData ?? [],
      },
      {
        statistics: bookingCount,
        title: 'Weekly bookings',
        key: 'bookingCountChart' as const,
        unit: 'bookings',
        colorIndex: 1,
        loading: bookingCountLoading,
        error: bookingCountError || bookingDailyError,
        modalError: bookingCountError || bookingModal.isError,
        modalLoading: bookingModal.isFetching,
        retry: () => { void retryBookings(); void retryBookingDaily(); if (modalOpen === 'bookingCountChart') void bookingModal.refetch(); },
        cardData: bookingDaily,
        modalData: bookingModal.currentData ?? [],
      },
      {
        statistics: userCount,
        title: 'Total users',
        key: 'userCountChart' as const,
        unit: 'users',
        colorIndex: 2,
        loading: userCountLoading,
        error: userCountError || userDailyError,
        modalError: userCountError || userModal.isError,
        modalLoading: userModal.isFetching,
        retry: () => { void retryUsers(); void retryUserDaily(); if (modalOpen === 'userCountChart') void userModal.refetch(); },
        cardData: userDaily,
        modalData: userModal.currentData ?? [],
      },
      {
        statistics: labCount,
        title: 'Total labs',
        key: 'labCountChart' as const,
        unit: 'labs',
        colorIndex: 4,
        loading: labCountLoading,
        error: labCountError || labDailyError,
        modalError: labCountError || labModal.isError,
        modalLoading: labModal.isFetching,
        retry: () => { void retryLabs(); void retryLabDaily(); if (modalOpen === 'labCountChart') void labModal.refetch(); },
        cardData: labDaily,
        modalData: labModal.currentData ?? [],
      },
    ],
    [
      modalOpen,
      labVisits, bookingCount, userCount, labCount,
      labVisitLoading, bookingCountLoading, userCountLoading, labCountLoading,
      labVisitDaily, bookingDaily, userDaily, labDaily,
      labVisitError, bookingCountError, userCountError, labCountError,
      labVisitDailyError, bookingDailyError, userDailyError, labDailyError,
      labVisitModal, bookingModal, userModal, labModal,
      retryLabVisits, retryBookings, retryUsers, retryLabs,
      retryLabVisitDaily, retryBookingDaily, retryUserDaily, retryLabDaily,
    ],
  );

  return (
    <Row gutter={[16, 16]}>
      {statisticsMap.map((entry) => {
        const color = chartTheme.series[entry.colorIndex];
        const cardSeries = processDateLabels(entry.cardData, 'day');
        const values = cardSeries.map((point) => Number(point.count));
        return (
          <Col xs={24} sm={12} xl={6} key={entry.key}>
            <button type="button" className={styles.kpi} onClick={() => setModalOpen(entry.key)} aria-label={`Open ${entry.title} trend`}>
              <span className={styles.kpiTitle}>{entry.title}</span>
              {entry.loading ? <Skeleton className="tw:my-1 tw:h-8 tw:w-24" /> : (
                <strong className={styles.kpiValue}>{entry.statistics?.count?.toLocaleString() ?? '—'}</strong>
              )}
              <span className={styles.kpiCompare}>Compared to last week</span>
              {entry.error ? <span className={styles.kpiError}>Unable to load metrics</span> : (
                <>
                  <div className={styles.kpiChartRow}>
                    {values.length > 1 ? <MiniBars values={values} color={color} /> : <span />}
                    <TrendChip value={entry.statistics?.trend} />
                  </div>
                  {values.length > 1 && <StatTriplet values={values} />}
                </>
              )}
            </button>
            <Modal
              width="min(1080px, calc(100vw - 32px))"
              key={entry.key}
              title={entry.title}
              open={modalOpen === entry.key}
              onCancel={() => setModalOpen('')}
              footer={entry.modalData.length ? [
                <Button key="export" icon={<ExportOutlined />} onClick={() => void exportRowsToExcel(entry.modalData, analyticsColumnIndex.statistics, entry.title.replace(/\s+/g, '_'), entry.title)}>
                  Export
                </Button>,
              ] : null}
              style={{ top: '10%' }}
            >
              {entry.modalError && (
                <InlineAlert
                  variant="error"
                  style={{ marginBottom: 12 }}
                  title="Unable to load metrics"
                  onRetry={entry.retry}
                />
              )}
              <DateUnitFilter
                filterParams={{ unit: unitByKey[entry.key] }}
                onChange={(params) => {
                  const unit = params.unit ?? 'day';
                  setUnitByKey((old) => ({ ...old, [entry.key]: unit }));
                }}
              />
              <div style={{ height: 12 }} />
              {entry.modalLoading ? (
                <ContentLoader rows={8} minHeight={340} label="Loading chart" />
              ) : (
                <StatisticsChart dataSource={entry.modalData} unit={entry.unit} bucketUnit={unitByKey[entry.key]} color={chartTheme.series[entry.colorIndex]} />
              )}
            </Modal>
          </Col>
        );
      })}
    </Row>
  );
}
