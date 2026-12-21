import { createContext, lazy, Suspense, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { startTour, tourPosition, type TourState } from './tour';
import type { GuideTrack } from './tracks';

interface TourContextValue {
  tour: TourState | null;
  setTour: (tour: TourState | null) => void;
}

const TourContext = createContext<TourContextValue | null>(null);

// The spotlight loads only when a tour starts, so it adds nothing to the first page load.
const GuidedTourOverlay = lazy(() => import('./components/GuidedTourOverlay'));

/**
 * Holds the running tour above the routes (in `App`), not in `AppLayout`, so it survives pages that leave the
 * app shell, such as the full-screen 3D dashboard.
 */
export function OnboardingTourProvider({ children }: { children: ReactNode }) {
  const [tour, setTour] = useState<TourState | null>(null);
  const value = useMemo(() => ({ tour, setTour }), [tour]);
  return (
    <TourContext.Provider value={value}>
      {children}
      {tour && (
        <Suspense fallback={null}>
          <GuidedTourOverlay />
        </Suspense>
      )}
    </TourContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components -- the hook belongs with its provider.
export function useTour(): TourContextValue {
  const value = useContext(TourContext);
  if (!value) throw new Error('useTour must be used inside OnboardingTourProvider');
  return value;
}

/** Starts a tour of `moduleIds` of `track` (from `stepIndex` of the first one) and opens its first page. */
// eslint-disable-next-line react-refresh/only-export-components -- the hook belongs with its provider.
export function useStartTour(): (track: GuideTrack, moduleIds: string[], stepIndex?: number) => void {
  const { setTour } = useTour();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return useCallback(
    (track, moduleIds, stepIndex = 0) => {
      const tour = startTour(track, moduleIds, stepIndex);
      if (!tour) return;
      const path = tourPosition(track, tour)?.path;
      setTour(tour);
      if (path && path !== pathname) navigate(path);
    },
    [navigate, pathname, setTour],
  );
}
