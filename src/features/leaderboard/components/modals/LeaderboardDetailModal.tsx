import { DesktopOutlined, UserOutlined } from '@ant-design/icons';
import { Avatar, Modal, Segmented, Skeleton, Typography } from 'antd';
import { InlineAlert } from '@/shared/notifications';
import { useEffect, useMemo, useState } from 'react';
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

interface Fact { label: string; value: string; sub?: string; }
interface FactGroup { title: string; facts: Fact[]; }

function FactList({ group }: { group: FactGroup }) {
  return (
    <section className={styles.factGroup}>
      <h4 className={styles.factTitle}>{group.title}</h4>
      <dl className={styles.factList}>
        {group.facts.map((f) => (
          <div key={f.label} className={styles.factRow}>
            <dt>{f.label}</dt>
            <dd>
              <span className={styles.factValue}>{f.value}</span>
              {f.sub && <span className={styles.factSub}>{f.sub}</span>}
            </dd>
          </div>
        ))}
      </dl>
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
  // Headline KPIs first (scored), then context (not scored).
  const personaGroups = useMemo<FactGroup[]>(() => !userRow ? [] : [
    { title: 'Scorecard', facts: [
      { label: 'Booking attendance', value: toPercent(userRow.booking_attendance, 0), sub: `${userRow.attended_bookings} of ${userRow.resolved_bookings} finished bookings · target 90%` },
      { label: 'Booking utilization', value: toPercent(userRow.booking_utilization, 0), sub: 'target 75%' },
      { label: 'Release rate', value: toPercent(userRow.early_release_rate, 0), sub: `${toHours(userRow.released_hours)} released early · target 80%` },
      { label: 'Session hours', value: toHours(userRow.session_hours), sub: `target ${toHours(userRow.session_hours_target)}` },
    ] },
    { title: 'Activity', facts: [
      { label: 'Sessions', value: toNumber(userRow.total_sessions), sub: `last ${toDateTime(userRow.last_remote)}` },
      { label: 'Bookings', value: toNumber(userRow.total_bookings), sub: `${userRow.no_show_bookings} no-show` },
      { label: 'Slot adherence', value: toPercent(userRow.slot_adherence, 0) },
      { label: 'Unbooked sessions', value: toPercent(userRow.ad_hoc_rate, 0) },
      { label: 'After-hours share', value: toPercent(userRow.extended_hours_rate, 0), sub: '20:00–06:00' },
    ] },
  ], [userRow]);

  // The ranking row already carries these figures; the profile endpoint adds only the top projects.
  const labGroups = useMemo<FactGroup[]>(() => !labRow ? [] : [
    { title: 'Scorecard', facts: [
      { label: 'Availability', value: toPercent(labRow.availability, 0), sub: `${toHours(labRow.downtime_hours)} downtime · target 95%` },
      { label: 'Utilization', value: toPercent(labRow.utilization_rate, 0), sub: 'target 60%' },
      { label: 'Booking occupancy', value: toPercent(labRow.booking_fill, 0), sub: 'target 50%' },
      { label: 'Reserved unused', value: minutesAsHours(labRow.reserved_unused_minutes), sub: `${toPercent(labRow.reserved_unused_rate, 0)} of held time · target ≤ 10%` },
      { label: 'Session hours', value: toHours(labRow.session_hours), sub: `target ${toHours(labRow.session_hours_target)}` },
    ] },
    { title: 'Activity', facts: [
      { label: 'Users served', value: toNumber(labRow.active_users) },
      { label: 'Sessions', value: toNumber(labRow.total_sessions), sub: `last ${toDateTime(labRow.last_remote)}` },
      { label: 'Bookings', value: toNumber(labRow.total_bookings), sub: `${labRow.no_show_bookings} no-show` },
      { label: 'Booking attendance', value: toPercent(labRow.booking_attendance, 0) },
    ] },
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

  const groups = type === 'persona' ? personaGroups : labGroups;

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
              {groups.slice(0, 1).map((g) => <FactList key={g.title} group={g} />)}
              {type === 'persona' && userRow && (
                <section className={styles.factGroup}>
                  <h4 className={styles.factTitle}>Access location</h4>
                  <AccessBreakdown
                    office={userRow.office_session_rate}
                    home={userRow.home_session_rate}
                    unknown={userRow.unknown_location_rate}
                  />
                </section>
              )}
              {groups.slice(1).map((g) => <FactList key={g.title} group={g} />)}
              {topProjects.length > 0 && (
                <TopProjectsBar data={topProjects} />
              )}
            </div>
          )}

          <WeeklyUsageHeatmap data={weeklyUsage} loading={isLoading} />
        </>
      )}
    </Modal>
  );
}
