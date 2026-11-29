import {
  ClockCircleOutlined, DesktopOutlined, EnvironmentOutlined,
  FieldTimeOutlined, RadarChartOutlined,
  TeamOutlined, UserOutlined,
} from '@ant-design/icons';
import { Avatar, Modal, Segmented, Skeleton, Typography } from 'antd';
import { InlineAlert } from '@/shared/notifications';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { getAvatarUrl } from '@/shared/utils/avatar';
import type {
  LeaderboardFilter, RankedLabItem,
  RankedPersonaItem, TopProjectItem, WeeklyUsageItem,
} from '../../types';
import {
  useLazyGetUserProfileQuery, useLazyGetUserWeeklyUsageQuery,
  useLazyGetLabProfileQuery, useLazyGetLabWeeklyUsageQuery,
  useGetBenchAssessmentQuery, useGetUserAssessmentQuery,
} from '../../api';
import {
  toDateTime, toHours, toNumber, toPercent,
} from '../../formatters';
import { TopProjectsBar } from '../charts/TopProjectsBar';
import { WeeklyUsageHeatmap } from '../charts/WeeklyUsageHeatmap';
import { useAppSelector } from '@/app/store';
import { AssessmentReport } from '../assessment/AssessmentView';
import styles from './LeaderboardDetailModal.module.css';
import { usePermission } from '@/features/auth/hooks/useCan';

const { Text } = Typography;

interface Props {
  open: boolean;
  type: 'persona' | 'lab';
  userRow?: RankedPersonaItem | null;
  labRow?: RankedLabItem | null;
  filter: LeaderboardFilter;
  onClose: () => void;
}

interface MetricRowProps { icon: ReactNode; title: string; value: string; }

function MetricRow({ icon, title, value }: MetricRowProps) {
  return (
    <div className={styles.metricCard}>
      <div className={styles.metricCardIcon}>{icon}</div>
      <div className={styles.metricCardContent}>
        <div className={styles.metricCardLabel}>{title}</div>
        <div className={styles.metricCardValue}>{value}</div>
      </div>
    </div>
  );
}

export function LeaderboardDetailModal({ open, type, userRow, labRow, filter, onClose }: Props) {
  const selectedId = type === 'persona' ? userRow?.id : labRow?.id;

  // Use local state (same as old FE) to avoid stale data flash between selections.
  // mounted flag prevents state updates after modal closes (race condition guard).
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [weeklyUsage, setWeeklyUsage] = useState<WeeklyUsageItem[]>([]);
  const [topProjects, setTopProjects] = useState<TopProjectItem[]>([]);

  const [fetchUserProfile]     = useLazyGetUserProfileQuery();
  const [fetchUserWeeklyUsage] = useLazyGetUserWeeklyUsageQuery();
  const [fetchLabProfile]      = useLazyGetLabProfileQuery();
  const [fetchLabWeeklyUsage]  = useLazyGetLabWeeklyUsageQuery();

  useEffect(() => {
    if (!open || !selectedId) return;

    let mounted = true;
    const arg = { id: selectedId, filter };

    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        if (type === 'persona') {
          const [profileResult, usageResult] = await Promise.all([
            fetchUserProfile(arg).unwrap(),
            fetchUserWeeklyUsage(arg).unwrap(),
          ]);
          if (!mounted) return;
          setWeeklyUsage(usageResult);
          setTopProjects(profileResult.top_projects ?? []);
        } else {
          const [profileResult, usageResult] = await Promise.all([
            fetchLabProfile(arg).unwrap(),
            fetchLabWeeklyUsage(arg).unwrap(),
          ]);
          if (!mounted) return;
          setWeeklyUsage(usageResult);
          setTopProjects(profileResult.top_projects ?? []);
        }
      } catch {
        if (mounted) setError('Failed to load profile. Please try again.');
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    void load();
    return () => {
      mounted = false;
    };
  }, [open, type, selectedId, filter]); // eslint-disable-line react-hooks/exhaustive-deps

  const avatarSrc = getAvatarUrl(userRow?.avatar ?? null, userRow?.username ?? null) ?? undefined;

  const minutesAsHours = (v: number | null | undefined) => toHours(v != null ? v / 60 : undefined);
  // Headline KPIs first (scored), then context (not scored).
  const personaMetrics = useMemo<MetricRowProps[]>(() => [
    { icon: <DesktopOutlined />,     title: 'Booking Attendance',  value: userRow ? `${toPercent(userRow.booking_attendance, 0)} (${userRow.attended_bookings} of ${userRow.resolved_bookings})` : '—' },
    { icon: <DesktopOutlined />,     title: 'Booking Utilization', value: toPercent(userRow?.booking_utilization, 0) },
    { icon: <DesktopOutlined />,     title: 'Release Rate',        value: userRow ? `${toPercent(userRow.early_release_rate, 0)} (${toHours(userRow.released_hours)} released)` : '—' },
    { icon: <FieldTimeOutlined />,   title: 'Session Hours',       value: userRow ? `${toHours(userRow.session_hours)} (target ${toHours(userRow.session_hours_target)})` : '—' },
    { icon: <EnvironmentOutlined />, title: 'Access Location',     value: userRow ? `Office ${toPercent(userRow.office_session_rate, 0)} · Home ${toPercent(userRow.home_session_rate, 0)} · Unknown ${toPercent(userRow.unknown_location_rate, 0)}` : '—' },
    { icon: <DesktopOutlined />,     title: 'Slot Adherence',      value: toPercent(userRow?.slot_adherence, 0) },
    { icon: <DesktopOutlined />,     title: 'Unbooked Sessions',   value: toPercent(userRow?.ad_hoc_rate, 0) },
    { icon: <FieldTimeOutlined />,   title: 'After-Hours Share',   value: toPercent(userRow?.extended_hours_rate, 0) },
    { icon: <TeamOutlined />,        title: 'Total Sessions',      value: toNumber(userRow?.total_sessions) },
    { icon: <ClockCircleOutlined />, title: 'Last Remote',         value: toDateTime(userRow?.last_remote) },
  ], [userRow]);

  // The ranking row already carries these figures; the profile endpoint adds only the top projects.
  const labMetrics = useMemo<MetricRowProps[]>(() => [
    { icon: <RadarChartOutlined />,  title: 'Availability',        value: labRow ? `${toPercent(labRow.availability, 0)} (${toHours(labRow.downtime_hours)} downtime)` : '—' },
    { icon: <RadarChartOutlined />,  title: 'Utilization',         value: toPercent(labRow?.utilization_rate, 0) },
    { icon: <RadarChartOutlined />,  title: 'Booking Occupancy',   value: toPercent(labRow?.booking_fill, 0) },
    { icon: <FieldTimeOutlined />,   title: 'Reserved Unused',     value: labRow ? `${minutesAsHours(labRow.reserved_unused_minutes)} (${toPercent(labRow.reserved_unused_rate, 0)} of held time)` : '—' },
    { icon: <FieldTimeOutlined />,   title: 'Session Hours',       value: labRow ? `${toHours(labRow.session_hours)} (target ${toHours(labRow.session_hours_target)})` : '—' },
    { icon: <UserOutlined />,        title: 'Users Served',        value: toNumber(labRow?.active_users) },
    { icon: <DesktopOutlined />,     title: 'Bookings (no-shows)', value: labRow ? `${labRow.total_bookings} (${labRow.no_show_bookings})` : '—' },
    { icon: <DesktopOutlined />,     title: 'Booking Attendance',  value: toPercent(labRow?.booking_attendance, 0) },
    { icon: <TeamOutlined />,        title: 'Total Sessions',      value: toNumber(labRow?.total_sessions) },
    { icon: <ClockCircleOutlined />, title: 'Last Remote',         value: toDateTime(labRow?.last_remote) },
  ], [labRow]);

  // Holders of assessment.read_any (lab operators) see every assessment; a user sees their own. The API enforces the same rule.
  const myId = useAppSelector((state) => state.me.id);
  const canReadAnyAssessment = usePermission('assessment.read_any');
  const isOwn = type === 'persona' && myId != null && userRow?.id === myId;
  const canSeeAssessment = canReadAnyAssessment || isOwn;
  const assessmentArg = { id: selectedId ?? 0, filter };
  // The chosen tab belongs to the subject shown: opening another user or bench starts on Overview.
  const subjectKey = `${type}:${selectedId ?? ''}`;
  const [tabState, setTabState] = useState<{ subject: string; tab: 'overview' | 'assessment' }>({ subject: '', tab: 'overview' });
  const tab = open && tabState.subject === subjectKey ? tabState.tab : 'overview';
  const setTab = (next: 'overview' | 'assessment') => setTabState({ subject: subjectKey, tab: next });
  const showAssessment = open && canSeeAssessment && tab === 'assessment' && Boolean(selectedId);
  const userAssessment = useGetUserAssessmentQuery(assessmentArg, { skip: !showAssessment || type !== 'persona' });
  const benchAssessment = useGetBenchAssessmentQuery(assessmentArg, { skip: !showAssessment || type !== 'lab' });
  const assessmentQuery = type === 'persona' ? userAssessment : benchAssessment;

  const metrics = type === 'persona' ? personaMetrics : labMetrics;

  return (
    <Modal open={open} title={type === 'persona' ? 'User Profile' : 'Lab Profile'}
      onCancel={onClose} footer={null} destroyOnHidden width={canSeeAssessment ? 880 : 760}>

      {type === 'persona' ? (
        <div className={styles.header}>
          <Avatar size={72} src={avatarSrc} icon={!avatarSrc ? <UserOutlined /> : undefined} className={styles.avatar} />
          <div className={styles.headerText}>
            <h3 className={styles.headerTitle}>{userRow?.display_name || userRow?.username || '—'}</h3>
            <div className={styles.headerSub}><Text>{userRow?.username || '—'}</Text></div>
            <div className={styles.headerMeta}>
              <span className={styles.rankBadge}>#{userRow?.rank ?? '—'}</span>
              <span className={styles.pointsBadge}>Score {userRow?.score ?? '—'}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className={styles.header}>
          <div className={styles.headerIcon}><DesktopOutlined /></div>
          <div className={styles.headerText}>
            <h3 className={styles.headerTitle}>{labRow?.lab_name || '—'}</h3>
            {labRow?.computer_name && <div className={styles.headerSub}><Text>{labRow.computer_name}</Text></div>}
            <div className={styles.headerMeta}>
              <span className={styles.rankBadge}>#{labRow?.rank ?? '—'}</span>
              <span className={styles.pointsBadge}>Score {labRow?.score ?? '—'}</span>
            </div>
          </div>
        </div>
      )}

      {canSeeAssessment && (
        <Segmented
          className={styles.viewSwitch}
          value={tab}
          onChange={(value) => setTab(value as 'overview' | 'assessment')}
          options={[
            { label: 'Overview', value: 'overview' },
            { label: 'Assessment', value: 'assessment' },
          ]}
        />
      )}

      {tab === 'assessment' ? (
        <AssessmentReport
          assessment={assessmentQuery.currentData}
          loading={assessmentQuery.isFetching}
          error={assessmentQuery.isError}
          audience={type === 'lab' ? 'bench' : isOwn ? 'self' : 'user'}
        />
      ) : (
        <>
          {error && <InlineAlert variant="error" title={error} style={{ marginBottom: 12 }} />}

          {isLoading ? (
            <Skeleton active paragraph={{ rows: type === 'persona' ? 7 : 6 }} />
          ) : !error && (
            <div className={styles.metricsGrid}>
              {metrics.map((m) => <MetricRow key={m.title} {...m} />)}
              {topProjects.length > 0 && (
                <div className={styles.metricsGridFull}><TopProjectsBar data={topProjects} /></div>
              )}
            </div>
          )}

          <WeeklyUsageHeatmap data={weeklyUsage} loading={isLoading} />
        </>
      )}
    </Modal>
  );
}
