import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/shared/lib/utils';
import { notify } from '@/shared/notifications';
import { useOnboardingProgress } from '../hooks/useOnboardingProgress';
import { useTourTarget } from '../hooks/useTourTarget';
import { cardPosition, pointerOffset, spotlightBox, type CardSide } from '../placement';
import { tourKeyAction, wrapFocusIndex } from '../keys';
import { nextStep, previousStep, stepFor, tourPosition, type TourState } from '../tour';
import { upTo } from '@/shared/styles/breakpoints';
import { useStartTour, useTour, type FinishedTour } from '../TourContext';
import { findTrack } from '../tracks';
import { GuideIconTile } from './icons';
import { GuideMascot } from './GuideMascot';
import { stepAnim } from '../mascot';

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/** How long a step may wait for its page before its card shows anyway, centred, so the screen is never blank. */
const REVEAL_MS = 600;

const CARD =
  'tw:fixed tw:z-[1042] tw:flex tw:w-[min(380px,calc(100vw-24px))] tw:flex-col tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-popover tw:text-popover-foreground tw:shadow-lg tw:outline-none';

/** The small square under the card's edge that points at the spotlit control. */
function Pointer({ side, offset }: { side: CardSide; offset: number | null }) {
  if (side === 'none' || offset === null) return null;
  const position =
    side === 'bottom' ? { top: -6, left: offset - 6 }
    : side === 'top' ? { bottom: -6, left: offset - 6 }
    : side === 'right' ? { left: -6, top: offset - 6 }
    : { right: -6, top: offset - 6 };
  const borders =
    side === 'bottom' ? 'tw:border-l tw:border-t'
    : side === 'top' ? 'tw:border-r tw:border-b'
    : side === 'right' ? 'tw:border-l tw:border-b'
    : 'tw:border-r tw:border-t';
  return (
    <span
      aria-hidden="true"
      className={cn('tw:absolute tw:size-3 tw:rotate-45 tw:border-0 tw:border-solid tw:border-border tw:bg-popover', borders)}
      style={position}
    />
  );
}

/** Thin progress line across the top of the card: one segment per step, filled up to the current one. */
function StepBar({ number, total }: { number: number; total: number }) {
  return (
    <div className="tw:flex tw:gap-1 tw:px-5 tw:pt-4" aria-hidden="true">
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={cn(
            'tw:h-1 tw:flex-1 tw:rounded-full tw:transition-colors tw:duration-(--lm-duration-base) tw:motion-reduce:transition-none',
            index < number ? 'tw:bg-primary' : 'tw:bg-muted',
          )}
        />
      ))}
    </div>
  );
}

/** The card shown when a tour reaches its end: what was finished, and the next part of the track. */
function FinishCard({ finished, onClose }: { finished: FinishedTour; onClose: () => void }) {
  const { progressOf } = useOnboardingProgress();
  const startTour = useStartTour();
  const navigate = useNavigate();
  const ref = useRef<HTMLDivElement>(null);
  const track = findTrack(finished.trackKey);

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);

  if (!track) return null;
  const doneIds = new Set([...progressOf(track.key).completedSteps, ...finished.moduleIds]);
  const next = track.modules.find((module) => !doneIds.has(module.id));
  const titles = track.modules.filter((module) => finished.moduleIds.includes(module.id)).map((module) => module.title);
  const allDone = !next;

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-finish-title"
      tabIndex={-1}
      className={cn(CARD, 'tw:left-1/2 tw:top-1/2 tw:-translate-x-1/2 tw:-translate-y-1/2 tw:gap-4 tw:p-6 tw:text-center')}
    >
      <div className="tw:mx-auto tw:flex tw:flex-col tw:items-center">
        <GuideMascot anim="cheer" size={96} replayKey={`finish-${finished.moduleIds.join('-')}`} />
        <span className="tw:-mt-1 tw:inline-flex tw:items-center tw:gap-1 tw:rounded-full tw:bg-success-bg tw:px-2 tw:py-0.5 tw:text-xs tw:font-medium tw:text-success-fg">
          <CheckCircle2 className="tw:size-icon-sm" aria-hidden="true" />
          Done
        </span>
      </div>
      <div className="tw:flex tw:flex-col tw:gap-1">
        <h2 id="tour-finish-title" className="tw:m-0 tw:text-xl tw:font-strong tw:text-foreground">
          {allDone ? `You've finished the ${track.title.toLowerCase()}` : 'Part done'}
        </h2>
        <p className="tw:m-0 tw:text-sm tw:text-text-secondary">
          {titles.length === 1 ? titles[0] : `${titles.length} parts`} {allDone && track.hasRulesCheck && !progressOf(track.key).rulesAcknowledgedAt
            ? 'is done. Confirm the lab rules on Get started to finish.'
            : 'is done. You can replay any part from Get started.'}
        </p>
      </div>
      {next && (
        <div className="tw:flex tw:items-center tw:gap-3 tw:rounded-lg tw:border tw:border-solid tw:border-border tw:bg-surface-subtle tw:p-3 tw:text-left">
          <GuideIconTile icon={next.icon} />
          <div className="tw:min-w-0 tw:flex-1">
            <p className="tw:m-0 tw:text-xs tw:text-muted-foreground">Up next, about {next.minutes} min</p>
            <p className="tw:m-0 tw:truncate tw:text-sm tw:font-strong tw:text-foreground">{next.title}</p>
          </div>
        </div>
      )}
      <div className="tw:flex tw:flex-wrap tw:justify-center tw:gap-2">
        <Button
          variant="outline"
          onClick={() => {
            onClose();
            navigate('/get-started');
          }}
        >
          Back to Get started
        </Button>
        {next ? (
          <Button onClick={() => startTour(track, [next.id])}>
            Start next part
            <ArrowRight aria-hidden="true" />
          </Button>
        ) : (
          <Button onClick={onClose}>Close</Button>
        )}
      </div>
    </div>
  );
}

/**
 * The spotlight tour: dims the page, cuts a hole around the control a step is about, and shows a card beside it
 * with a pointer, the step, Back, Next and Close. Steps on another page open that page first and wait for its
 * control. Built on the app's own kit and tokens: no tour library is needed.
 */
export default function GuidedTourOverlay() {
  const { tour, setTour, finished, setFinished } = useTour();
  const { recordModule } = useOnboardingProgress();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const cardRef = useRef<HTMLDivElement>(null);
  const [cardSize, setCardSize] = useState({ width: 380, height: 220 });
  const [viewport, setViewport] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));

  const track = tour ? findTrack(tour.trackKey) : undefined;
  const position = track && tour ? tourPosition(track, tour) : null;
  const phone = window.matchMedia(upTo('tablet')).matches;
  const step = position ? stepFor(position.step, phone) : null;
  // Off the step's page (the page redirected, say for want of a permission, or the person left it), the step
  // shows as a centred card rather than waiting for a control that is not there.
  const onPage = !position?.path || pathname === position.path;
  const stepKey = tour && position ? `${tour.trackKey}/${position.module.id}/${position.step.id}` : '';
  const target = useTourTarget(onPage ? step?.target : undefined, Boolean(position), `${stepKey}@${pathname}`);

  const [revealed, setRevealed] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setRevealed(stepKey), REVEAL_MS);
    return () => window.clearTimeout(timer);
  }, [stepKey]);

  // Give focus back to whatever opened the tour, if it is still on screen.
  useEffect(() => {
    const opener = document.activeElement;
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  /** Moves to `next` and opens its page when it is on another one. */
  const go = (next: TourState | null) => {
    setTour(next);
    const path = next && track ? tourPosition(track, next)?.path : undefined;
    if (path && path !== pathname) navigate(path);
  };

  useEffect(() => {
    const onResize = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // The card's size decides where it fits; it changes with each step's text and the screen width. A ref callback,
  // since the card mounts again after the closing card.
  const measureCard = useCallback((card: HTMLDivElement | null) => {
    cardRef.current = card;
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

  const close = useCallback(() => {
    setTour(null);
    setFinished(null);
  }, [setFinished, setTour]);

  const goNext = () => {
    if (!track || !tour) return;
    const advance = nextStep(track, tour);
    if (advance.finishedModuleId) {
      recordModule(track.key, advance.finishedModuleId).catch(() => {
        notify.error('Your guide progress was not saved', { description: 'The guide still works; try again later.' });
      });
    }
    if (!advance.tour) setFinished({ trackKey: track.key, moduleIds: tour.moduleIds });
    go(advance.tour);
  };

  const goBack = () => {
    if (track && tour) go(previousStep(track, tour));
  };

  // Reads the latest step on each key press without re-subscribing on every render.
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const action = tourKeyAction(event, isTyping(event.target));
    if (action === 'close') {
      event.preventDefault();
      close();
    } else if (action === 'trap') {
      const dialog = document.querySelector<HTMLElement>('.lm-tour [role="dialog"]');
      const controls = Array.from(dialog?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]') ?? []);
      if (controls.length === 0) return;
      event.preventDefault();
      controls[wrapFocusIndex(controls.indexOf(document.activeElement as HTMLElement), controls.length, event.shiftKey)].focus();
    } else if (tour && action === 'next') {
      goNext();
    } else if (tour && action === 'back') {
      goBack();
    }
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  if (!tour && finished) {
    return createPortal(
      <div className="lm-tour">
        <div className="tw:fixed tw:inset-0 tw:z-[1040] tw:bg-overlay" aria-hidden="true" onClick={close} />
        <FinishCard finished={finished} onClose={close} />
      </div>,
      document.body,
    );
  }

  if (!track || !tour || !position || !step) return null;

  const hole = target.status === 'found' ? spotlightBox(target.box, viewport) : null;
  const waiting = target.status === 'waiting';
  const cardHidden = waiting && revealed !== stepKey;
  const place = cardPosition(hole, cardSize, viewport);
  const offset = pointerOffset(place, hole, cardSize);
  const titleId = `tour-title-${stepKey}`;
  const bodyId = `tour-body-${stepKey}`;
  // The mascot faces right; it turns round when the control it points at sits to the card's left.
  const mascotFacesLeft = Boolean(hole && hole.left + hole.width / 2 < place.left + 40);
  const partNumber = tour.moduleIndex + 1;
  const parts = tour.moduleIds.length;
  const showKeys = viewport.width >= 768;

  return createPortal(
    <div className="lm-tour">
      {/* Catches clicks on the dimmed page, so the tour is not left behind by accident. */}
      <div className="tw:fixed tw:inset-0 tw:z-[1040]" aria-hidden="true" />
      <div
        aria-hidden="true"
        className={cn(
          'tw:pointer-events-none tw:fixed tw:z-[1041] tw:rounded-md tw:transition-[top,left,width,height,opacity] tw:duration-(--lm-duration-slow) tw:ease-standard tw:motion-reduce:transition-none',
        )}
        style={
          hole
            ? {
                top: hole.top,
                left: hole.left,
                width: hole.width,
                height: hole.height,
                boxShadow: '0 0 0 2px var(--lm-primary), 0 0 0 6px var(--lm-primary-bg), 0 0 0 9999px var(--lm-overlay)',
              }
            : { inset: 0, background: 'var(--lm-overlay)' }
        }
      />
      <div
        ref={measureCard}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        aria-roledescription="guided tour step"
        tabIndex={-1}
        className={cn(
          CARD,
          'tw:transition-[top,left,opacity] tw:duration-(--lm-duration-base) tw:ease-standard tw:motion-reduce:transition-none',
          cardHidden && 'tw:opacity-0',
        )}
        style={{ top: place.top, left: place.left }}
      >
        <Pointer side={place.side} offset={offset} />
        <StepBar number={position.number} total={position.total} />
        <div className="tw:flex tw:flex-col tw:gap-3 tw:px-5 tw:pb-4 tw:pt-3">
          <div className="tw:flex tw:items-start tw:gap-3">
            <GuideMascot
              anim={stepAnim({ isFirst: position.isFirst, hasTarget: Boolean(hole) })}
              replayKey={`${stepKey}:${hole ? 'target' : 'card'}`}
              once={Boolean(hole) || position.isFirst}
              flip={mascotFacesLeft}
              size={viewport.width < 768 ? 48 : 64}
              className="tw:-my-1 tw:-ml-1"
            />
            <div className="tw:min-w-0 tw:flex-1">
              <p className="tw:m-0 tw:flex tw:flex-wrap tw:items-center tw:gap-1.5 tw:text-xs tw:font-medium tw:text-primary-fg">
                <GuideIconTile icon={position.module.icon} className="tw:size-5 tw:rounded-xs tw:[&_svg]:size-3" />
                {position.module.title}
                {parts > 1 && <span className="tw:text-muted-foreground"> · part {partNumber} of {parts}</span>}
              </p>
              <h2 id={titleId} className="tw:m-0 tw:mt-0.5 tw:text-lg tw:font-strong tw:text-foreground">
                {step.title}
              </h2>
            </div>
            <Button variant="ghost" size="icon-sm" aria-label="Close the guide" onClick={close} className="tw:-mr-1 tw:-mt-1">
              <X />
            </Button>
          </div>
          <p id={bodyId} className="tw:m-0 tw:text-sm tw:leading-relaxed tw:text-text-secondary">
            {step.body}
          </p>
        </div>
        <div className="tw:flex tw:items-center tw:justify-between tw:gap-3 tw:rounded-b-lg tw:border-0 tw:border-t tw:border-solid tw:border-border tw:bg-surface-subtle tw:px-5 tw:py-3">
          <span className="tw:text-xs tw:text-muted-foreground tw:tabular-nums" aria-live="polite">
            {position.number} of {position.total}
            {showKeys && <span aria-hidden="true"> · use ← → keys</span>}
          </span>
          <div className="tw:flex tw:items-center tw:gap-2">
            {position.isFirst ? (
              <Button variant="ghost" size="sm" onClick={close}>
                Skip tour
              </Button>
            ) : (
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
