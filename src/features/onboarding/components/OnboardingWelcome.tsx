import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useOnboardingProgress } from '../hooks/useOnboardingProgress';
import { useStartTour } from '../TourContext';
import { trackMinutes } from '../tracks';

const SESSION_KEY = 'labmango:onboarding:welcome-closed';

const closedThisSession = () => {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
};

/**
 * Welcome for a new account (the server says so) whose first guide track is not started: offers the tour, the
 * Get Started page, or exploring alone. Closing it waits until the next session; "Explore on my own" skips the
 * guide, which stays one click away in the header.
 */
export default function OnboardingWelcome() {
  const { tracks, progressOf, isNewUser, isLoading, act } = useOnboardingProgress();
  const startTour = useStartTour();
  const navigate = useNavigate();
  const [closed, setClosed] = useState(closedThisSession);

  const track = tracks[0];
  const open = !closed && !isLoading && isNewUser && Boolean(track) && progressOf(track.key).status === 'not_started';
  if (!track) return null;

  const close = () => {
    try {
      window.sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      // The welcome may then open again on the next page load.
    }
    setClosed(true);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) close(); }}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Welcome to Lab Mango</DialogTitle>
          <DialogDescription>Book benches, follow the lab live and get help when something breaks.</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <p className="tw:m-0 tw:text-sm tw:text-text-secondary">
            A short tour shows you around the pages you'll use most. It takes about {trackMinutes(track)} minutes, and you
            can stop at any time and pick it up later from the compass button at the top of the page.
          </p>
          {tracks.length > 1 && (
            <p className="tw:m-0 tw:text-sm tw:text-text-secondary">
              Your access also opens: {tracks.slice(1).map((item) => item.title.toLowerCase()).join(', ')}.
            </p>
          )}
        </DialogBody>
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => {
              close();
              void act(track.key, { type: 'dismiss' }).catch(() => undefined);
            }}
          >
            Explore on my own
          </Button>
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
            Take the tour
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
