import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, PlayCircle } from 'lucide-react';
import { useAppSelector } from '@/app/store';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useOnboardingProgress } from '../hooks/useOnboardingProgress';
import { useStartTour } from '../TourContext';
import { trackMinutes } from '../tracks';
import { GuideIconTile } from './icons';
import { GuideMascot } from './GuideMascot';

const SESSION_KEY = 'labmango:onboarding:welcome-closed';

const sessionKey = (userId: number | null) => `${SESSION_KEY}:${userId ?? 'anonymous'}`;

const closedThisSession = (userId: number | null) => {
  try {
    return window.sessionStorage.getItem(sessionKey(userId)) === '1';
  } catch {
    return false;
  }
};

/**
 * Welcome for a new account (the server says so) whose first guide track is not started: what the tour covers,
 * how long it takes, and three ways on: take the tour, see every guide, or explore alone. Closing it waits until
 * the next session; "Explore on my own" skips the guide, which stays one click away in the header.
 */
export default function OnboardingWelcome() {
  const { tracks, progressOf, isNewUser, isLoading, act } = useOnboardingProgress();
  const startTour = useStartTour();
  const navigate = useNavigate();
  const displayName = useAppSelector((state) => state.me.displayName);
  const userId = useAppSelector((state) => state.me.id);
  const [closedBy, setClosedBy] = useState<number | null>(null);
  const closed = (userId !== null && closedBy === userId) || closedThisSession(userId);

  const track = tracks[0];
  const open = !closed && !isLoading && isNewUser && Boolean(track) && progressOf(track.key).status === 'not_started';
  if (!track) return null;

  const firstName = displayName.trim().split(/\s+/)[0];
  const close = () => {
    try {
      window.sessionStorage.setItem(sessionKey(userId), '1');
    } catch {
      // The welcome may then open again on the next page load.
    }
    setClosedBy(userId);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) close(); }}>
      <DialogContent size="sm">
        <DialogHeader className="tw:items-start tw:gap-3">
          <GuideMascot anim="wave" size={64} className="tw:-mb-2" />
          <div className="tw:flex tw:flex-col tw:gap-1">
            <DialogTitle>{firstName ? `Hi ${firstName}, welcome to Lab Mango` : 'Welcome to Lab Mango'}</DialogTitle>
            <DialogDescription>I'm Mango. I'll show you how to book benches, follow the lab live and get help when something breaks.</DialogDescription>
          </div>
        </DialogHeader>
        <DialogBody>
          <div className="tw:flex tw:items-center tw:justify-between tw:gap-3">
            <p className="tw:m-0 tw:text-sm tw:font-strong tw:text-foreground">The tour shows you how to</p>
            <span className="tw:inline-flex tw:items-center tw:gap-1 tw:text-xs tw:text-muted-foreground">
              <Clock className="tw:size-icon-sm" aria-hidden="true" />
              About {trackMinutes(track)} min
            </span>
          </div>
          <ul className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-2 tw:p-0">
            {track.modules.map((module) => (
              <li key={module.id} className="tw:flex tw:items-center tw:gap-3">
                <GuideIconTile icon={module.icon} />
                <div className="tw:min-w-0">
                  <p className="tw:m-0 tw:text-sm tw:font-medium tw:text-foreground">{module.title}</p>
                  <p className="tw:m-0 tw:truncate tw:text-xs tw:text-muted-foreground">{module.summary}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="tw:m-0 tw:text-xs tw:text-muted-foreground">
            Stop at any time and pick it up later from the compass button at the top of the page.
            {tracks.length > 1 && ` Your access also opens the ${tracks.slice(1).map((item) => item.title.toLowerCase()).join(' and the ')}.`}
          </p>
        </DialogBody>
        <DialogFooter className="tw:justify-between">
          <Button
            variant="ghost"
            onClick={() => {
              close();
              void act(track.key, { type: 'dismiss' }).catch(() => undefined);
            }}
          >
            Explore on my own
          </Button>
          <div className="tw:flex tw:flex-wrap tw:gap-2">
            <Button
              variant="outline"
              onClick={() => {
                close();
                navigate('/get-started');
              }}
            >
              See all guides
            </Button>
            <Button
              onClick={() => {
                close();
                startTour(track, track.modules.map((module) => module.id));
              }}
            >
              <PlayCircle aria-hidden="true" />
              Take the tour
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
