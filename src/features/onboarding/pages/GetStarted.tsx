import { useId, useState } from 'react';
import { CheckCircle2, Circle, Clock, Compass, PlayCircle, RotateCcw } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { InlineAlert, notify } from '@/shared/notifications';
import { cn } from '@/shared/lib/utils';
import { formatDate } from '@/shared/utils/formatDate';
import { useOnboardingProgress } from '../hooks/useOnboardingProgress';
import { finishedModules, isTrackDone, nextModuleIndex, type TrackAction, type TrackProgress } from '../progress';
import { useStartTour } from '../TourContext';
import { LAB_RULES, trackMinutes, type GuideTrack } from '../tracks';

function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max === 0 ? 0 : Math.round((value / max) * 100);
  return (
    <div className="tw:flex tw:items-center tw:gap-3">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        className="tw:h-2 tw:flex-1 tw:overflow-hidden tw:rounded-full tw:bg-muted"
      >
        <div
          className="tw:h-full tw:rounded-full tw:bg-primary tw:transition-[width] tw:duration-(--lm-duration-slow) tw:ease-standard tw:motion-reduce:transition-none"
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className="tw:shrink-0 tw:text-xs tw:font-medium tw:text-text-secondary tw:tabular-nums">
        {value} of {max} done
      </span>
    </div>
  );
}

function RulesCheck({ track, progress, act }: { track: GuideTrack; progress: TrackProgress; act: (action: TrackAction) => Promise<void> }) {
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
    <section aria-labelledby={`${checkboxId}-title`} className="tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-surface-subtle tw:p-4">
      <h3 id={`${checkboxId}-title`} className="tw:m-0 tw:text-md tw:font-strong tw:text-foreground">Lab rules</h3>
      <ul className="tw:m-0 tw:mt-2 tw:flex tw:list-disc tw:flex-col tw:gap-1 tw:pl-5 tw:text-sm tw:text-text-secondary">
        {LAB_RULES.map((rule) => <li key={rule}>{rule}</li>)}
      </ul>
      {acknowledged ? (
        <p className="tw:m-0 tw:mt-3 tw:flex tw:items-center tw:gap-2 tw:text-sm tw:text-success-fg">
          <CheckCircle2 className="tw:size-icon-md" aria-hidden="true" />
          You confirmed the lab rules on {formatDate(progress.rulesAcknowledgedAt)}.
        </p>
      ) : (
        <div className="tw:mt-3 tw:flex tw:items-center tw:gap-2">
          <Checkbox id={checkboxId} checked={false} disabled={saving} onCheckedChange={(checked) => { if (checked) void acknowledge(); }} />
          <label htmlFor={checkboxId} className="tw:cursor-pointer tw:text-sm tw:text-foreground">
            I've read these lab rules
          </label>
        </div>
      )}
      {!acknowledged && track.hasRulesCheck && (
        <p className="tw:m-0 tw:mt-1 tw:text-xs tw:text-muted-foreground">This finishes the {track.title.toLowerCase()} once every part is done.</p>
      )}
    </section>
  );
}

function TrackCard({ track, progress, act }: { track: GuideTrack; progress: TrackProgress; act: (action: TrackAction) => Promise<void> }) {
  const startTour = useStartTour();
  const done = finishedModules(track, progress);
  const complete = isTrackDone(track, progress);
  const remaining = track.modules.filter((module) => !progress.completedSteps.includes(module.id)).map((module) => module.id);
  const started = progress.status !== 'not_started' || done > 0;

  const run = async (action: TrackAction, failure: string) => {
    try {
      await act(action);
    } catch {
      notify.error(failure, { description: 'Please try again.' });
    }
  };

  const primaryLabel = complete ? 'Replay the tour' : started ? 'Continue the tour' : 'Start the tour';
  const startFrom = () => {
    if (complete || remaining.length === 0) startTour(track, track.modules.map((module) => module.id));
    else startTour(track, remaining);
  };

  return (
    <Card className="tw:flex tw:flex-col tw:gap-4 tw:p-5" data-tour={`get-started-${track.key}`}>
      <div className="tw:flex tw:flex-wrap tw:items-start tw:justify-between tw:gap-3">
        <div className="tw:min-w-0">
          <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
            <h2 className="tw:m-0 tw:text-xl tw:font-strong tw:text-foreground">{track.title}</h2>
            {complete && <Badge className="tw:border-success-border tw:bg-success-bg tw:text-success-fg">Done</Badge>}
            {progress.status === 'dismissed' && !complete && <Badge>Skipped for now</Badge>}
          </div>
          <p className="tw:m-0 tw:mt-1 tw:text-sm tw:text-text-secondary">{track.description}</p>
          <p className="tw:m-0 tw:mt-1 tw:flex tw:items-center tw:gap-1 tw:text-xs tw:text-muted-foreground">
            <Clock className="tw:size-icon-sm" aria-hidden="true" />
            About {trackMinutes(track)} minutes, {track.modules.length} parts
          </p>
        </div>
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
          {started && (
            <Button variant="ghost" size="sm" onClick={() => void run({ type: 'reset' }, 'The guide was not reset')}>
              <RotateCcw aria-hidden="true" />
              Start over
            </Button>
          )}
          {!started && progress.status !== 'dismissed' && (
            <Button variant="ghost" size="sm" onClick={() => void run({ type: 'dismiss' }, 'The guide was not skipped')}>
              Skip for now
            </Button>
          )}
          <Button onClick={startFrom}>
            <PlayCircle aria-hidden="true" />
            {primaryLabel}
          </Button>
        </div>
      </div>

      <Progress value={done} max={track.modules.length} label={`${track.title} progress`} />

      <ol className="tw:m-0 tw:grid tw:list-none tw:grid-cols-1 tw:gap-3 tw:p-0 tw:md:grid-cols-2">
        {track.modules.map((module, index) => {
          const finished = progress.completedSteps.includes(module.id);
          const isNext = !complete && index === nextModuleIndex(track, progress) && !finished;
          return (
            <li
              key={module.id}
              className={cn(
                'tw:flex tw:gap-3 tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-card tw:p-4',
                isNext && 'tw:border-primary-border',
              )}
            >
              {finished ? (
                <CheckCircle2 className="tw:mt-0.5 tw:size-icon-lg tw:shrink-0 tw:text-success-fg" aria-label="Done" />
              ) : (
                <Circle className="tw:mt-0.5 tw:size-icon-lg tw:shrink-0 tw:text-muted-foreground" aria-label="Not done yet" />
              )}
              <div className="tw:flex tw:min-w-0 tw:flex-1 tw:flex-col tw:gap-1">
                <h3 className="tw:m-0 tw:text-md tw:font-strong tw:text-foreground">{module.title}</h3>
                <p className="tw:m-0 tw:text-sm tw:text-text-secondary">{module.summary}</p>
                <div className="tw:mt-1 tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2">
                  <span className="tw:text-xs tw:text-muted-foreground">
                    {module.pageLabel}, about {module.minutes} min
                  </span>
                  <Button variant={isNext ? 'outline' : 'ghost'} size="sm" onClick={() => startTour(track, [module.id])}>
                    {finished ? 'Show me again' : 'Show me'}
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {track.hasRulesCheck && <RulesCheck track={track} progress={progress} act={act} />}
    </Card>
  );
}

/**
 * The Get Started hub: one card per guide track the person's permissions open, each with its parts, progress and
 * a spotlight tour across the real pages. Progress follows the person between computers (saved on the server).
 */
export default function GetStarted() {
  const { tracks, progressOf, act, source, isLoading } = useOnboardingProgress();

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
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
      {tracks.map((track) => (
        <TrackCard key={track.key} track={track} progress={progressOf(track.key)} act={(action) => act(track.key, action)} />
      ))}
    </div>
  );
}
