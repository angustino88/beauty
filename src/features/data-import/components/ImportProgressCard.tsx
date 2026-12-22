import { CircleAlert, CircleCheck, Hourglass, LoaderCircle } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import type { ImportProgress } from '../types.ts';
import { describeImportProgress, type ProgressAction, type ProgressTone } from '../progressView.ts';
import styles from './ImportProgressCard.module.css';

interface Props {
  progress: ImportProgress | null;
  action: ProgressAction;
  fileName: string | null | undefined;
  className?: string;
}

const TONE: Record<ProgressTone, { tile: string; fill: string; percent: string }> = {
  active: { tile: 'tw:bg-primary-bg tw:text-primary-fg', fill: 'tw:bg-primary', percent: 'tw:text-foreground' },
  waiting: { tile: 'tw:bg-warning-bg tw:text-warning-fg', fill: 'tw:bg-warning-solid', percent: 'tw:text-text-secondary' },
  done: { tile: 'tw:bg-success-bg tw:text-success-fg', fill: 'tw:bg-success-solid', percent: 'tw:text-success-fg' },
  failed: { tile: 'tw:bg-danger-bg tw:text-danger-fg', fill: 'tw:bg-danger-solid', percent: 'tw:text-danger-fg' },
};

function ToneIcon({ tone }: { tone: ProgressTone }) {
  const className = 'tw:size-icon-md';
  switch (tone) {
    case 'waiting':
      return <Hourglass className={className} strokeWidth={2} aria-hidden="true" />;
    case 'done':
      return <CircleCheck className={className} strokeWidth={2} aria-hidden="true" />;
    case 'failed':
      return <CircleAlert className={className} strokeWidth={2} aria-hidden="true" />;
    default:
      return <LoaderCircle className={cn(className, styles.spin)} strokeWidth={2} aria-hidden="true" />;
  }
}

/**
 * The card that follows a workbook check or import: what is being done, a full-width bar with the
 * percentage beside the title, and the row and sheet counts once under the bar.
 */
export function ImportProgressCard({ progress, action, fileName, className }: Props) {
  const view = describeImportProgress(progress, action, fileName);
  const tone = TONE[view.tone];
  const indeterminate = view.percent === null;
  const assertive = view.tone === 'failed';

  return (
    <section
      aria-label={action === 'apply' ? 'Import progress' : 'Check progress'}
      className={cn(
        'tw:flex tw:flex-col tw:gap-3 tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-card tw:p-4 tw:shadow-xs',
        className,
      )}
    >
      <div className="tw:flex tw:items-center tw:gap-3">
        <span
          className={cn(
            'tw:inline-flex tw:size-9 tw:shrink-0 tw:items-center tw:justify-center tw:rounded-md',
            tone.tile,
          )}
        >
          <ToneIcon tone={view.tone} />
        </span>
        {/* Only the title and the line under it are announced; the counts change twice a second. */}
        <div
          className="tw:flex tw:min-w-0 tw:flex-1 tw:flex-col tw:gap-0.5"
          role={assertive ? 'alert' : 'status'}
          aria-live={assertive ? 'assertive' : 'polite'}
        >
          <p className="tw:m-0 tw:truncate tw:text-md tw:font-strong tw:text-foreground" title={view.title}>
            {view.title}
          </p>
          <p className="tw:m-0 tw:truncate tw:text-sm tw:text-text-secondary" title={view.detail}>
            {view.detail}
          </p>
        </div>
        {!indeterminate && (
          <span className={cn('tw:shrink-0 tw:text-xl tw:font-strong tw:tabular-nums', tone.percent)}>
            {view.percent}
            <span className="tw:ml-px tw:text-sm tw:font-medium tw:text-text-secondary">%</span>
          </span>
        )}
      </div>

      <div
        role="progressbar"
        aria-label={view.title}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={indeterminate ? undefined : view.percent ?? undefined}
        aria-valuetext={indeterminate ? view.detail : `${view.percent}%${view.rows ? `, ${view.rows}` : ''}`}
        className="tw:relative tw:h-2 tw:w-full tw:overflow-hidden tw:rounded-full tw:bg-surface-muted"
      >
        {indeterminate ? (
          <span className={cn('tw:absolute tw:inset-y-0 tw:rounded-full', tone.fill, styles.indeterminate)} />
        ) : (
          <span
            className={cn(
              'tw:absolute tw:inset-y-0 tw:left-0 tw:rounded-full',
              tone.fill,
              styles.fill,
              view.tone === 'active' && styles.sheen,
            )}
            // At least a sliver, so a running job at 0–1% still shows the bar has started.
            style={{ width: `${Math.max(view.percent ?? 0, view.tone === 'active' ? 2 : 0)}%` }}
          />
        )}
      </div>

      {(view.rows || view.sheets) && (
        <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-x-4 tw:gap-y-1 tw:text-sm tw:text-text-secondary tw:tabular-nums">
          <span>{view.rows}</span>
          <span>{view.sheets}</span>
        </div>
      )}
    </section>
  );
}
