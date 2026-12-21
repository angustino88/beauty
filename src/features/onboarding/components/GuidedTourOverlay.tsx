import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/shared/lib/utils';
import { notify } from '@/shared/notifications';
import { useOnboardingProgress } from '../hooks/useOnboardingProgress';
import { useTourTarget } from '../hooks/useTourTarget';
import { cardPosition, spotlightBox } from '../placement';
import { nextStep, previousStep, tourPosition, type TourState } from '../tour';
import { useTour } from '../TourContext';
import { findTrack } from '../tracks';

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/**
 * The spotlight tour: dims the page, cuts a hole around the control a step is about, and shows a small card beside
 * it with the step, Back, Next and Close. Steps on another page open that page first and wait for its control.
 * Built on the app's own kit and tokens: no tour library is needed.
 */
export default function GuidedTourOverlay() {
  const { tour, setTour } = useTour();
  const { recordModule } = useOnboardingProgress();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const cardRef = useRef<HTMLDivElement>(null);
  const [cardSize, setCardSize] = useState({ width: 360, height: 200 });
  const [viewport, setViewport] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));

  const track = tour ? findTrack(tour.trackKey) : undefined;
  const position = track && tour ? tourPosition(track, tour) : null;
  // Off the step's page (the page redirected, say for want of a permission, or the person left it), the step
  // shows as a centred card rather than waiting for a control that is not there.
  const onPage = !position?.path || pathname === position.path;
  const stepKey = tour && position ? `${tour.trackKey}/${position.module.id}/${position.step.id}` : '';
  const target = useTourTarget(onPage ? position?.step.target : undefined, Boolean(position), `${stepKey}@${pathname}`);

  /** Moves to `next` and opens its page when it is on another one. */
  const go = useCallback(
    (next: TourState | null) => {
      setTour(next);
      const path = next && track ? tourPosition(track, next)?.path : undefined;
      if (path && path !== pathname) navigate(path);
    },
    [navigate, pathname, setTour, track],
  );

  useEffect(() => {
    const onResize = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // The card's size decides where it fits; it changes with each step's text and the screen width.
  useEffect(() => {
    const card = cardRef.current;
    if (!card || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.target.getBoundingClientRect();
      setCardSize((current) => (current.width === width && current.height === height ? current : { width, height }));
    });
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (target.status !== 'waiting') cardRef.current?.focus({ preventScroll: true });
  }, [stepKey, target.status]);

  const close = useCallback(() => setTour(null), [setTour]);

  const goNext = useCallback(() => {
    if (!track || !tour) return;
    const advance = nextStep(track, tour);
    if (advance.finishedModuleId) {
      const moduleTitle = track.modules.find((module) => module.id === advance.finishedModuleId)?.title;
      recordModule(track.key, advance.finishedModuleId).catch(() => {
        notify.error('Your guide progress was not saved', { description: 'The guide still works; try again later.' });
      });
      if (!advance.tour && moduleTitle) notify.success(`Done: ${moduleTitle}`, { description: 'Open Get Started for the next part.' });
    }
    go(advance.tour);
  }, [go, recordModule, track, tour]);

  const goBack = useCallback(() => {
    if (track && tour) go(previousStep(track, tour));
  }, [go, track, tour]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (!isTyping(event.target) && event.key === 'ArrowRight') {
        goNext();
      } else if (!isTyping(event.target) && event.key === 'ArrowLeft') {
        goBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [close, goBack, goNext]);

  if (!track || !tour || !position) return null;

  const hole = target.status === 'found' ? spotlightBox(target.box, viewport) : null;
  const waiting = target.status === 'waiting';
  const place = cardPosition(hole, cardSize, viewport);
  const titleId = `tour-title-${stepKey}`;
  const bodyId = `tour-body-${stepKey}`;

  return createPortal(
    <div className="lm-tour">
      {/* Catches clicks on the dimmed page, so the tour is not left behind by accident. */}
      <div className="tw:fixed tw:inset-0 tw:z-[1040]" aria-hidden="true" />
      <div
        aria-hidden="true"
        className={cn(
          'tw:pointer-events-none tw:fixed tw:z-[1041] tw:rounded-md tw:transition-[top,left,width,height,opacity] tw:duration-(--lm-duration-base) tw:ease-standard tw:motion-reduce:transition-none',
          waiting && 'tw:opacity-0',
        )}
        style={
          hole
            ? {
                top: hole.top,
                left: hole.left,
                width: hole.width,
                height: hole.height,
                boxShadow: '0 0 0 2px var(--lm-primary), 0 0 0 9999px var(--lm-overlay)',
              }
            : { inset: 0, background: 'var(--lm-overlay)' }
        }
      />
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        tabIndex={-1}
        className={cn(
          'tw:fixed tw:z-[1042] tw:flex tw:w-[min(360px,calc(100vw-24px))] tw:flex-col tw:gap-3 tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-popover tw:p-4 tw:text-popover-foreground tw:shadow-lg tw:outline-none tw:transition-[top,left,opacity] tw:duration-(--lm-duration-base) tw:ease-standard tw:motion-reduce:transition-none',
          waiting && 'tw:opacity-0',
        )}
        style={{ top: place.top, left: place.left }}
      >
        <div className="tw:flex tw:items-start tw:justify-between tw:gap-3">
          <div className="tw:min-w-0">
            <p className="tw:m-0 tw:text-xs tw:font-medium tw:text-primary-fg">{position.module.title}</p>
            <h2 id={titleId} className="tw:m-0 tw:mt-1 tw:text-lg tw:font-strong tw:text-foreground">
              {position.step.title}
            </h2>
          </div>
          <Button variant="ghost" size="icon-sm" aria-label="Close the guide" onClick={close}>
            <X />
          </Button>
        </div>
        <p id={bodyId} className="tw:m-0 tw:text-sm tw:text-text-secondary">
          {position.step.body}
        </p>
        <div className="tw:flex tw:items-center tw:justify-between tw:gap-3">
          <span className="tw:text-xs tw:text-muted-foreground tw:tabular-nums" aria-live="polite">
            Step {position.number} of {position.total}
          </span>
          <div className="tw:flex tw:items-center tw:gap-2">
            {!position.isFirst && (
              <Button variant="outline" size="sm" onClick={goBack}>
                <ArrowLeft aria-hidden="true" />
                Back
              </Button>
            )}
            <Button size="sm" onClick={goNext}>
              {position.isLast ? 'Finish' : 'Next'}
              {!position.isLast && <ArrowRight aria-hidden="true" />}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
