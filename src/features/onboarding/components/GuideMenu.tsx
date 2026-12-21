import { useState } from 'react';
import { Compass, MapPin, PlayCircle } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useOnboardingProgress } from '../hooks/useOnboardingProgress';
import { readHintSeen, writeHintSeen } from '../localProgress';
import { finishedModules, isTrackDone } from '../progress';
import { useStartTour } from '../TourContext';
import { moduleForPath } from '../tracks';

/**
 * The header's guide button: progress at a glance, the Get Started page, and a short guide of the page you are on.
 * People whose account predates the guide see a small dot on it once, instead of a welcome that interrupts them.
 */
export function GuideMenu({ className }: { className?: string }) {
  const { tracks, progressOf, isNewUser, isLoading } = useOnboardingProgress();
  const startTour = useStartTour();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [hintSeen, setHintSeen] = useState(readHintSeen);

  if (tracks.length === 0) return null;

  const firstTrack = tracks[0];
  const showHint = !isLoading && !hintSeen && !isNewUser && progressOf(firstTrack.key).status === 'not_started';
  const here = moduleForPath(tracks, pathname);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next && !hintSeen) {
      writeHintSeen();
      setHintSeen(true);
    }
  };

  const label = showHint ? 'Get started guide (new)' : 'Get started guide';

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button type="button" className={className} aria-label={label} title="Get started" data-tour="header-guide">
          <span className="tw:relative tw:inline-flex">
            <Compass size={16} aria-hidden="true" />
            {showHint && (
              <span className="tw:absolute tw:-right-1 tw:-top-1 tw:size-2 tw:rounded-full tw:bg-primary tw:ring-2 tw:ring-card" aria-hidden="true" />
            )}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="tw:flex tw:w-80 tw:flex-col tw:gap-3">
        <div>
          <p className="tw:m-0 tw:text-md tw:font-strong tw:text-foreground">Get started</p>
          <p className="tw:m-0 tw:mt-0.5 tw:text-sm tw:text-text-secondary">Short guided tours of the pages you use.</p>
        </div>
        <ul className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-1 tw:p-0">
          {tracks.map((track) => {
            const progress = progressOf(track.key);
            const done = isTrackDone(track, progress);
            return (
              <li key={track.key} className="tw:flex tw:items-center tw:justify-between tw:gap-3 tw:text-sm">
                <span className="tw:text-foreground">{track.title}</span>
                <span className={done ? 'tw:text-success-fg' : 'tw:text-muted-foreground tw:tabular-nums'}>
                  {done ? 'Done' : `${finishedModules(track, progress)} of ${track.modules.length}`}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="tw:flex tw:flex-col tw:gap-2">
          {here && (
            <Button
              variant="outline"
              onClick={() => {
                setOpen(false);
                startTour(here.track, [here.module.id], here.stepIndex);
              }}
            >
              <MapPin aria-hidden="true" />
              Guide me on this page
            </Button>
          )}
          <Button
            onClick={() => {
              setOpen(false);
              navigate('/get-started');
            }}
          >
            <PlayCircle aria-hidden="true" />
            Open Get started
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default GuideMenu;
