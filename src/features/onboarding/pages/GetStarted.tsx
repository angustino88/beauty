import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, Compass, LifeBuoy, ListChecks, MapPin, PlayCircle, RotateCcw, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Checkbox } from '@/components/ui/checkbox';
import { useAppSelector } from '@/app/store';
import { InlineAlert, notify } from '@/shared/notifications';
import { cn } from '@/shared/lib/utils';
import { formatDate } from '@/shared/utils/formatDate';
import { GuideIconTile } from '../components/icons';
import { GuideMascot } from '../components/GuideMascot';
import { useOnboardingProgress } from '../hooks/useOnboardingProgress';
import {
  finishedModules,
  isTrackDone,
  minutesLeft,
  nextModuleIndex,
  summarize,
  type TrackAction,
  type TrackProgress,
} from '../progress';
import { useStartTour, useTour } from '../TourContext';
import { LAB_RULES, trackMinutes, type GuideTrack } from '../tracks';

type Act = (action: TrackAction) => Promise<void>;

/** Progress as a ring, for the overview. */
function ProgressRing({ value, max }: { value: number; max: number }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const share = max === 0 ? 0 : value / max;
  return (
    <div className="tw:relative tw:size-16 tw:shrink-0" role="img" aria-label={`${value} of ${max} parts done`}>
      <svg viewBox="0 0 64 64" className="tw:size-16 tw:-rotate-90" aria-hidden="true">
        <circle cx="32" cy="32" r={radius} fill="none" strokeWidth="6" className="tw:stroke-muted" />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - share)}
          className={cn(
            'tw:transition-[stroke-dashoffset] tw:duration-(--lm-duration-slow) tw:ease-standard tw:motion-reduce:transition-none',
            share === 1 ? 'tw:stroke-success-solid' : 'tw:stroke-primary',
          )}
        />
      </svg>
      <span className="tw:absolute tw:inset-0 tw:flex tw:items-center tw:justify-center tw:text-sm tw:font-strong tw:text-foreground tw:tabular-nums" aria-hidden="true">
        {Math.round(share * 100)}%
      </span>
    </div>
  );
}

/** One segment per part, so progress reads as "parts done" rather than a vague bar. */
function SegmentBar({ track, progress }: { track: GuideTrack; progress: TrackProgress }) {
  const done = finishedModules(track, progress);
  return (
    <div
      role="progressbar"
      aria-label={`${track.title} progress`}
      aria-valuemin={0}
      aria-valuemax={track.modules.length}
      aria-valuenow={done}
      aria-valuetext={`${done} of ${track.modules.length} parts done`}
      className="tw:flex tw:gap-1"
    >
      {track.modules.map((module) => (
        <span
          key={module.id}
          className={cn('tw:h-1.5 tw:flex-1 tw:rounded-full', progress.completedSteps.includes(module.id) ? 'tw:bg-success-solid' : 'tw:bg-muted')}
        />
      ))}
    </div>
  );
}

function Overview() {
  const { tracks, progressOf } = useOnboardingProgress();
  const startTour = useStartTour();
  const { tour, finished } = useTour();
  const displayName = useAppSelector((state) => state.me.displayName);
  const summary = summarize(tracks, progressOf);
  if (tracks.length === 0) return null;

  const firstName = displayName.trim().split(/\s+/)[0];
  const allDone = summary.next === null;
  const fresh = summary.done === 0;
  const continueTour = () => {
    if (!summary.next) return;
    const { track } = summary.next;
    const remaining = track.modules.filter((module) => !progressOf(track.key).completedSteps.includes(module.id)).map((module) => module.id);
    startTour(track, remaining);
  };

  return (
    <Card className="tw:flex tw:flex-wrap tw:items-center tw:gap-5 tw:p-5 tw:sm:p-6">
      {/* One mango on screen at a time: the tour's card has its own while a tour runs. */}
      {!tour && !finished && <GuideMascot anim={allDone ? 'standHappy' : 'idle'} once={false} className="tw:max-sm:hidden" />}
      <ProgressRing value={summary.done} max={summary.total} />
      <div className="tw:min-w-[220px] tw:flex-1">
        <h2 className="tw:m-0 tw:text-xl tw:font-strong tw:text-foreground">
          {allDone
            ? `You're all set${firstName ? `, ${firstName}` : ''}`
            : fresh
              ? `Welcome${firstName ? `, ${firstName}` : ''}. Let's get you started`
              : `${summary.done} of ${summary.total} parts done`}
        </h2>
        <p className="tw:m-0 tw:mt-1 tw:text-sm tw:text-text-secondary">
          {allDone
            ? 'Every guide is done. Replay any part below whenever you need a refresher.'
            : `About ${summary.minutesLeft} ${summary.minutesLeft === 1 ? 'minute' : 'minutes'} left. Each part is a short tour of the real page, and you can stop at any time.`}
        </p>
      </div>
      {summary.next && (
        <div className="tw:flex tw:flex-col tw:items-start tw:gap-1 tw:max-sm:w-full">
          <span className="tw:text-xs tw:text-muted-foreground">{fresh ? 'Start with' : 'Up next'}: {summary.next.module.title}</span>
          <Button size="lg" onClick={continueTour} className="tw:max-sm:w-full">
            <PlayCircle aria-hidden="true" />
            {fresh ? 'Start the tour' : 'Continue the tour'}
          </Button>
        </div>
      )}
    </Card>
  );
}

function RulesCheck({ track, progress, act }: { track: GuideTrack; progress: TrackProgress; act: Act }) {
  const checkboxId = useId();
  const [saving, setSaving] = useState(false);
  const acknowledged = Boolean(progress.rulesAcknowledgedAt);

  const acknowledge = async () => {
    setSaving(true);
    try {
      await act({ type: 'acknowledge-rules' });
    } catch {
      notify.error('Your answer was not saved', { description: 'Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-labelledby={`${checkboxId}-title`} className="tw:flex tw:gap-3 tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-surface-subtle tw:p-4">
      <span
        aria-hidden="true"
        className={cn(
          'tw:inline-flex tw:size-control-md tw:shrink-0 tw:items-center tw:justify-center tw:rounded-md tw:[&_svg]:size-icon-md',
          acknowledged ? 'tw:bg-success-bg tw:text-success-fg' : 'tw:bg-primary-bg tw:text-primary-fg',
        )}
      >
        <ShieldCheck />
      </span>
      <div className="tw:min-w-0 tw:flex-1">
        <h3 id={`${checkboxId}-title`} className="tw:m-0 tw:text-md tw:font-strong tw:text-foreground">Lab rules to know</h3>
        <ol className="tw:m-0 tw:mt-2 tw:flex tw:flex-col tw:gap-1.5 tw:pl-5 tw:text-sm tw:text-text-secondary">
          {LAB_RULES.map((rule) => <li key={rule}>{rule}</li>)}
        </ol>
        {acknowledged ? (
          <p className="tw:m-0 tw:mt-3 tw:flex tw:items-center tw:gap-2 tw:text-sm tw:text-success-fg">
            <CheckCircle2 className="tw:size-icon-md" aria-hidden="true" />
            You confirmed these on {formatDate(progress.rulesAcknowledgedAt)}.
          </p>
        ) : (
          <div className="tw:mt-3 tw:flex tw:flex-wrap tw:items-center tw:gap-x-2 tw:gap-y-1">
            <Checkbox id={checkboxId} checked={false} disabled={saving} onCheckedChange={(checked) => { if (checked) void acknowledge(); }} />
            <label htmlFor={checkboxId} className="tw:cursor-pointer tw:text-sm tw:font-medium tw:text-foreground">
              I've read these lab rules
            </label>
            <span className="tw:basis-full tw:text-xs tw:text-muted-foreground">This is the last step of the {track.title.toLowerCase()}.</span>
          </div>
        )}
      </div>
    </section>
  );
}

function TrackCard({ track, progress, act }: { track: GuideTrack; progress: TrackProgress; act: Act }) {
  const startTour = useStartTour();
  const done = finishedModules(track, progress);
  const complete = isTrackDone(track, progress);
  const started = progress.status !== 'not_started' || done > 0;
  const skipped = progress.status === 'dismissed' && !complete;
  const nextIndex = complete ? -1 : nextModuleIndex(track, progress);
  const left = minutesLeft(track, progress);

  const run = async (action: TrackAction, failure: string) => {
    try {
      await act(action);
    } catch {
      notify.error(failure, { description: 'Please try again.' });
    }
  };

  const remaining = track.modules.filter((module) => !progress.completedSteps.includes(module.id)).map((module) => module.id);
  const startFrom = () => startTour(track, remaining.length > 0 && !complete ? remaining : track.modules.map((module) => module.id));
  const primaryLabel = complete || remaining.length === 0 ? 'Replay the tour' : started ? 'Continue' : 'Start the tour';

  return (
    <Card className="tw:overflow-clip" data-tour={`get-started-${track.key}`}>
      <div className="tw:flex tw:flex-col tw:gap-4 tw:p-5 tw:sm:p-6">
        <div className="tw:flex tw:flex-wrap tw:items-start tw:gap-4">
          <GuideIconTile icon={track.icon} size="md" done={complete} />
          <div className="tw:min-w-0 tw:flex-1">
            <p className="tw:m-0 tw:text-xs tw:font-medium tw:text-muted-foreground">For {track.audience.toLowerCase()}</p>
            <div className="tw:mt-0.5 tw:flex tw:flex-wrap tw:items-center tw:gap-2">
              <h2 className="tw:m-0 tw:text-xl tw:font-strong tw:text-foreground">{track.title}</h2>
              {complete && <Badge className="tw:border-success-border tw:bg-success-bg tw:text-success-fg">Done</Badge>}
              {skipped && <Badge>Skipped for now</Badge>}
            </div>
            <p className="tw:m-0 tw:mt-1 tw:text-sm tw:text-text-secondary">{track.description}</p>
            <p className="tw:m-0 tw:mt-2 tw:flex tw:flex-wrap tw:items-center tw:gap-x-4 tw:gap-y-1 tw:text-xs tw:text-muted-foreground">
              <span className="tw:inline-flex tw:items-center tw:gap-1">
                <ListChecks className="tw:size-icon-sm" aria-hidden="true" />
                {track.modules.length} parts
              </span>
              <span className="tw:inline-flex tw:items-center tw:gap-1">
                <Clock className="tw:size-icon-sm" aria-hidden="true" />
                {complete ? `About ${trackMinutes(track)} min in all` : `About ${left} min left`}
              </span>
            </p>
          </div>
          <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:max-sm:w-full">
            {started && (
              <Button variant="ghost" size="sm" onClick={() => void run({ type: 'reset' }, 'The guide was not reset')}>
                <RotateCcw aria-hidden="true" />
                Start over
              </Button>
            )}
            {!started && !skipped && (
              <Button variant="ghost" size="sm" onClick={() => void run({ type: 'dismiss' }, 'The guide was not skipped')}>
                Skip for now
              </Button>
            )}
            <Button variant={complete ? 'outline' : 'default'} onClick={startFrom}>
              <PlayCircle aria-hidden="true" />
              {primaryLabel}
            </Button>
          </div>
        </div>
        <SegmentBar track={track} progress={progress} />
      </div>

      <ol className="tw:m-0 tw:list-none tw:border-0 tw:border-t tw:border-solid tw:border-border tw:p-0">
        {track.modules.map((module, index) => {
          const finished = progress.completedSteps.includes(module.id);
          const isNext = index === nextIndex && !finished;
          const isLast = index === track.modules.length - 1;
          return (
            <li
              key={module.id}
              className={cn(
                'tw:relative tw:flex tw:gap-4 tw:px-5 tw:py-4 tw:sm:px-6',
                !isLast && 'tw:border-0 tw:border-b tw:border-solid tw:border-border-subtle',
                isNext && 'tw:bg-primary-bg/40',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'tw:mt-0.5 tw:inline-flex tw:size-7 tw:shrink-0 tw:items-center tw:justify-center tw:rounded-full tw:text-xs tw:font-strong tw:tabular-nums',
                  finished && 'tw:bg-success-bg tw:text-success-fg',
                  !finished && isNext && 'tw:bg-primary tw:text-primary-foreground',
                  !finished && !isNext && 'tw:border tw:border-solid tw:border-border-strong tw:text-text-secondary',
                )}
              >
                {finished ? <CheckCircle2 className="tw:size-icon-md" /> : index + 1}
              </span>
              <div className="tw:flex tw:min-w-0 tw:flex-1 tw:flex-wrap tw:items-center tw:gap-x-4 tw:gap-y-2">
                <div className="tw:min-w-[200px] tw:flex-1">
                  <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
                    <h3 className="tw:m-0 tw:text-md tw:font-strong tw:text-foreground">{module.title}</h3>
                    <span className="tw:sr-only">{finished ? '(done)' : '(not done yet)'}</span>
                    {isNext && <Badge className="tw:border-primary-border tw:bg-primary-bg tw:text-primary-fg">Up next</Badge>}
                  </div>
                  <p className="tw:m-0 tw:mt-0.5 tw:text-sm tw:text-text-secondary">{module.summary}</p>
                  <p className="tw:m-0 tw:mt-1.5 tw:flex tw:flex-wrap tw:items-center tw:gap-x-3 tw:gap-y-1 tw:text-xs tw:text-muted-foreground">
                    <span className="tw:inline-flex tw:items-center tw:gap-1">
                      <MapPin className="tw:size-icon-sm" aria-hidden="true" />
                      {module.pageLabel}
                    </span>
                    <span>{module.steps.length} steps</span>
                    <span>About {module.minutes} min</span>
                  </p>
                </div>
                <Button
                  variant={isNext ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => startTour(track, [module.id])}
                  aria-label={`${finished ? 'Replay' : 'Start'} ${module.title}`}
                >
                  {finished ? 'Replay' : 'Start'}
                  <ArrowRight aria-hidden="true" />
                </Button>
              </div>
            </li>
          );
        })}
      </ol>

      {track.hasRulesCheck && (
        <div className="tw:border-0 tw:border-t tw:border-solid tw:border-border tw:p-5 tw:sm:p-6">
          <RulesCheck track={track} progress={progress} act={act} />
        </div>
      )}
    </Card>
  );
}

const shortcut = () =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent) ? '⌘K' : 'Ctrl K';

function HelpCard() {
  return (
    <Card className="tw:flex tw:flex-wrap tw:items-center tw:gap-4 tw:p-5">
      <span className="tw:inline-flex tw:size-control-lg tw:shrink-0 tw:items-center tw:justify-center tw:rounded-lg tw:bg-surface-muted tw:text-text-secondary tw:[&_svg]:size-icon-lg" aria-hidden="true">
        <LifeBuoy />
      </span>
      <div className="tw:min-w-[220px] tw:flex-1">
        <h2 className="tw:m-0 tw:text-md tw:font-strong tw:text-foreground">Still looking for something?</h2>
        <p className="tw:m-0 tw:mt-0.5 tw:text-sm tw:text-text-secondary">
          Press <kbd className="tw:rounded-xs tw:border tw:border-solid tw:border-border tw:bg-surface-subtle tw:px-1 tw:font-mono tw:text-xs">{shortcut()}</kbd> to jump to any page, or ask the lab team in the Service Desk.
        </p>
      </div>
      <Link to="/service-desk" className={buttonVariants({ variant: 'outline' })}>
        Open the service desk
      </Link>
    </Card>
  );
}

/**
 * The Get Started hub: an overview of every guide the person's permissions open, then one card per guide with its
 * parts as a numbered checklist. Each part starts a spotlight tour across the real pages. Progress follows the
 * person between computers (saved on the server).
 */
export default function GetStarted() {
  const { tracks, progressOf, act, source, isLoading, loadFailed, retry } = useOnboardingProgress();
  const ready = !isLoading && !loadFailed;

  return (
    <div className="tw:mx-auto tw:flex tw:w-full tw:max-w-[1040px] tw:flex-col tw:gap-4">
      <PageHeader
        title="Get started"
        icon={<Compass size={20} aria-hidden="true" />}
        description="Short guided tours of the pages you'll use, picked for what you can do in Lab Mango."
      />
      {source === 'browser' && (
        <InlineAlert
          variant="info"
          title="Your progress is kept in this browser for now"
          description="It will follow you to other computers once the server saves guide progress."
        />
      )}
      {!isLoading && tracks.length === 0 && (
        <InlineAlert variant="info" title="No guide for your account yet" description="Your access doesn't include any guided pages yet. Ask a lab coordinator if that looks wrong." />
      )}
      {loadFailed && (
        <InlineAlert
          variant="error"
          title="Your guide progress could not be loaded"
          description="Nothing is lost. Try again in a moment."
          onRetry={retry}
        />
      )}
      {isLoading && <Skeleton className="tw:h-32 tw:w-full" aria-label="Loading your guides" />}
      {ready && <Overview />}
      {ready && tracks.map((track) => (
        <TrackCard key={track.key} track={track} progress={progressOf(track.key)} act={(action) => act(track.key, action)} />
      ))}
      {tracks.length > 0 && <HelpCard />}
    </div>
  );
}
