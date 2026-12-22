import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { usePermission } from '@/features/auth/hooks/useCan';
import { cn } from '@/shared/lib/utils';
import { useListFiveSFixesQuery } from '../api';
import { FIVE_S_CHECKLISTS, FIVE_S_FIXES, FIVE_S_HOME, FIVE_S_SCHEDULES } from '../utils/paths';

interface FiveSTab {
  to: string;
  label: string;
  count?: number;
}

/** The header of the four 5S list pages: one title, one row of tabs. The sidebar has a single "5S audit" entry. */
export function FiveSHeader({ description, controls }: { description: ReactNode; controls?: ReactNode }) {
  const canManage = usePermission('five_s_audit.manage');
  const { data: myOpenFixes } = useListFiveSFixesQuery({ isMine: true, status: 'open', page: 1, pageSize: 1 });
  const tabs: FiveSTab[] = [
    { to: FIVE_S_HOME, label: 'Places' },
    { to: FIVE_S_FIXES, label: 'Fixes', count: myOpenFixes?.count },
    ...(canManage
      ? [
          { to: FIVE_S_SCHEDULES, label: 'Schedules' },
          { to: FIVE_S_CHECKLISTS, label: 'Checklists' },
        ]
      : []),
  ];

  return (
    <div className="tw:flex tw:flex-col tw:gap-3">
      <PageHeader title="5S audit" description={description} controls={controls} />
      <nav
        aria-label="5S audit pages"
        className="tw:flex tw:gap-6 tw:overflow-x-auto tw:border-0 tw:border-b tw:border-solid tw:border-border"
      >
        {tabs.map(({ to, label, count }) => (
          <NavLink
            key={to}
            to={to}
            end={to === FIVE_S_HOME}
            className={({ isActive }) =>
              cn(
                'tw:inline-flex tw:min-h-control-lg tw:shrink-0 tw:items-center tw:gap-2 tw:border-0 tw:border-b-2 tw:border-solid tw:text-sm tw:font-medium tw:no-underline',
                isActive
                  ? 'tw:border-primary tw:text-primary-fg'
                  : 'tw:border-transparent tw:text-text-secondary tw:hover:text-foreground',
              )
            }
          >
            {label}
            {count ? (
              <span
                className="tw:rounded-full tw:bg-primary-bg tw:px-2 tw:text-xs tw:text-primary-fg tw:tabular-nums"
                title={`${count} open ${count === 1 ? 'fix' : 'fixes'} for you`}
              >
                {count}
                <span className="tw:sr-only"> open for you</span>
              </span>
            ) : null}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
