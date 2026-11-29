import {
  CalendarOutlined, CheckCircleOutlined, ClockCircleOutlined, DesktopOutlined, FieldTimeOutlined,
  PieChartOutlined, RadarChartOutlined, SafetyCertificateOutlined, TeamOutlined, UnlockOutlined, UserOutlined,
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
import { AccessBreakdown } from '../charts/AccessBreakdown';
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

interface MetricRowProps { icon: ReactNode; title: string; value: string; hint?: string; }

function MetricRow({ icon, title, value, hint }: MetricRowProps) {
  return (
    <div className={styles.metricCard}>
      <div className={styles.metricCardIcon}>{icon}</div>
      <div className={styles.metricCardContent}>
        <div className={styles.metricCardLabel}>{title}</div>
        <div className={styles.metricCardValue}>{value}</div>
        {hint && <div className={styles.metricCardHint}>{hint}</div>}
      </div>
    </div>
  );
}

function MetricSection({ title, metrics }: { title: string; metrics: MetricRowProps[] }) {
  return (
    <section className={styles.metricSection}>
      <h4 className={styles.metricSectionTitle}>{title}</h4>
      <div className={styles.metricsGrid}>
        {metrics.map((m) => <MetricRow key={m.title} {...m} />)}
      </div>
    </section>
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
  // Scorecard (the KPIs behind the score), then context: every other figure of the ranking row.
  const personaScorecard = useMemo<MetricRowProps[]>(() => !userRow ? [] : [
    { icon: <CheckCircleOutlined />, title: 'Booking Attendance', value: toPercent(userRow.booking_attendance, 0), hint: `${userRow.attended_bookings} of ${userRow.resolved_bookings} finished · target 90%` },
    { icon: <PieChartOutlined />, title: 'Booking Utilization', value: toPercent(userRow.booking_utilization, 0), hint: 'Target 75%' },
    { icon: <UnlockOutlined />, title: 'Release Rate', value: toPercent(userRow.early_release_rate, 0), hint: `${toHours(userRow.released_hours)} released early · target 80%` },
    { icon: <FieldTimeOutlined />, title: 'Session Hours', value: toHours(userRow.session_hours), hint: `Target ${toHours(userRow.session_hours_target)}` },
  ], [userRow]);
  const personaContext = useMemo<MetricRowProps[]>(() => !userRow ? [] : [
    { icon: <ClockCircleOutlined />, title: 'Last Remote', value: toDateTime(userRow.last_remote) },
    { icon: <TeamOutlined />, title: 'Total Sessions', value: toNumber(userRow.total_sessions) },
    { icon: <FieldTimeOutlined />, title: 'Total Usage', value: minutesAsHours(userRow.total_usage_minutes) },
    { icon: <FieldTimeOutlined />, title: 'Active Usage', value: minutesAsHours(userRow.active_usage_minutes) },
    { icon: <FieldTimeOutlined />, title: 'Avg Session', value: minutesAsHours(userRow.avg_session_minutes) },
    { icon: <FieldTimeOutlined />, title: 'Longest Session', value: minutesAsHours(userRow.longest_session_minutes) },
    { icon: <RadarChartOutlined />, title: 'Active Time Ratio', value: toPercent(userRow.active_rate, 0) },
    { icon: <DesktopOutlined />, title: 'Labs Accessed', value: toNumber(userRow.labs_accessed) },
    { icon: <CalendarOutlined />, title: 'Bookings (No-shows)', value: `${userRow.total_bookings} (${userRow.no_show_bookings})` },
    { icon: <CalendarOutlined />, title: 'Slot Adherence', value: toPercent(userRow.slot_adherence, 0) },
    { icon: <CalendarOutlined />, title: 'Unbooked Sessions', value: toPercent(userRow.ad_hoc_rate, 0) },
    { icon: <FieldTimeOutlined />, title: 'Idle Reserved Time', value: minutesAsHours(userRow.idle_reserved_minutes) },
    { icon: <ClockCircleOutlined />, title: 'After-Hours Share', value: toPercent(userRow.extended_hours_rate, 0), hint: '20:00–06:00' },
  ], [userRow]);

  // The ranking row already carries these figures; the profile endpoint adds only the top projects.
  const labScorecard = useMemo<MetricRowProps[]>(() => !labRow ? [] : [
    { icon: <SafetyCertificateOutlined />, title: 'Availability', value: toPercent(labRow.availability, 0), hint: `${toHours(labRow.downtime_hours)} downtime · target 95%` },
    { icon: <RadarChartOutlined />, title: 'Utilization', value: toPercent(labRow.utilization_rate, 0), hint: 'Target 60%' },
    { icon: <CalendarOutlined />, title: 'Booking Occupancy', value: toPercent(labRow.booking_fill, 0), hint: 'Target 50%' },
    { icon: <UnlockOutlined />, title: 'Reserved Unused', value: toPercent(labRow.reserved_unused_rate, 0), hint: `${minutesAsHours(labRow.reserved_unused_minutes)} of held time · target ≤ 10%` },
    { icon: <FieldTimeOutlined />, title: 'Session Hours', value: toHours(labRow.session_hours), hint: `Target ${toHours(labRow.session_hours_target)}` },
  ], [labRow]);
  const labContext = useMemo<MetricRowProps[]>(() => !labRow ? [] : [
    { icon: <ClockCircleOutlined />, title: 'Last Remote', value: toDateTime(labRow.last_remote) },
    { icon: <TeamOutlined />, title: 'Total Sessions', value: toNumber(labRow.total_sessions) },
    { icon: <UserOutlined />, title: 'Users Served', value: toNumber(labRow.active_users) },
    { icon: <FieldTimeOutlined />, title: 'Active Usage', value: minutesAsHours(labRow.total_usage_minutes) },
    { icon: <FieldTimeOutlined />, title: 'Available Hours', value: minutesAsHours(labRow.available_minutes) },
    { icon: <FieldTimeOutlined />, title: 'Booked (Held) Hours', value: minutesAsHours(labRow.held_minutes) },
    { icon: <CalendarOutlined />, title: 'Bookings (No-shows)', value: `${labRow.total_bookings} (${labRow.no_show_bookings})` },
    { icon: <CheckCircleOutlined />, title: 'Booking Attendance', value: toPercent(labRow.booking_attendance, 0) },
    { icon: <PieChartOutlined />, title: 'Booking Utilization', value: toPercent(labRow.booking_utilization, 0) },
    { icon: <UnlockOutlined />, title: 'Release Rate', value: toPercent(labRow.early_release_rate, 0) },
    { icon: <FieldTimeOutlined />, title: 'Idle Reserved Time', value: minutesAsHours(labRow.idle_reserved_minutes) },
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

  const scorecard = type === 'persona' ? personaScorecard : labScorecard;
  const context = type === 'persona' ? personaContext : labContext;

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
            <div className={styles.overview}>
              <MetricSection title="Scorecard" metrics={scorecard} />
              {type === 'persona' && userRow && (
                <section className={styles.metricSection}>
                  <h4 className={styles.metricSectionTitle}>Access Location</h4>
                  <AccessBreakdown
                    office={userRow.office_session_rate}
                    home={userRow.home_session_rate}
                    unknown={userRow.unknown_location_rate}
                  />
                </section>
              )}
              <MetricSection title="Context" metrics={context} />
              {topProjects.length > 0 && <TopProjectsBar data={topProjects} />}
            </div>
          )}

          <WeeklyUsageHeatmap data={weeklyUsage} loading={isLoading} />
        </>
      )}
    </Modal>
  );
}
