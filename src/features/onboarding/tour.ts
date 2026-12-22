import type { GuideModule, GuideTrack, TourStep } from './tracks.ts';

/** A running tour: one or more modules of one track, walked in order. */
export interface TourState {
  trackKey: GuideTrack['key'];
  moduleIds: string[];
  moduleIndex: number;
  stepIndex: number;
}

export interface TourPosition {
  module: GuideModule;
  step: TourStep;
  /** The route the step needs: its own `path`, or the latest one before it in the module. */
  path: string | undefined;
  /** 1-based position across the whole tour, and the tour's total, for "Step 3 of 9". */
  number: number;
  total: number;
  isFirst: boolean;
  isLast: boolean;
}

export function startTour(track: GuideTrack, moduleIds: string[], stepIndex = 0): TourState | null {
  const known = moduleIds.filter((id) => track.modules.some((module) => module.id === id));
  if (known.length === 0) return null;
  const first = track.modules.find((module) => module.id === known[0]);
  const safeStep = first && stepIndex < first.steps.length ? Math.max(0, stepIndex) : 0;
  return { trackKey: track.key, moduleIds: known, moduleIndex: 0, stepIndex: safeStep };
}

function modulesOf(track: GuideTrack, tour: TourState): GuideModule[] {
  return tour.moduleIds
    .map((id) => track.modules.find((module) => module.id === id))
    .filter((module): module is GuideModule => Boolean(module));
}

/** The step as shown on this screen: phones have no sidebar, so some steps point and read differently there. */
export function stepFor(step: TourStep, phone: boolean): TourStep {
  return phone && step.phone ? { ...step, ...step.phone } : step;
}

export function resolvePath(module: GuideModule, stepIndex: number): string | undefined {
  for (let index = stepIndex; index >= 0; index -= 1) {
    const path = module.steps[index]?.path;
    if (path) return path;
  }
  return undefined;
}

export function tourPosition(track: GuideTrack, tour: TourState): TourPosition | null {
  const modules = modulesOf(track, tour);
  const module = modules[tour.moduleIndex];
  const step = module?.steps[tour.stepIndex];
  if (!module || !step) return null;
  const total = modules.reduce((sum, item) => sum + item.steps.length, 0);
  const before = modules.slice(0, tour.moduleIndex).reduce((sum, item) => sum + item.steps.length, 0);
  const number = before + tour.stepIndex + 1;
  return {
    module,
    step,
    path: resolvePath(module, tour.stepIndex),
    number,
    total,
    isFirst: number === 1,
    isLast: number === total,
  };
}

export interface Advance {
  /** The next state, or null when the tour is over. */
  tour: TourState | null;
  /** A module the person just walked to its end, to record as finished. */
  finishedModuleId: string | null;
}

export function nextStep(track: GuideTrack, tour: TourState): Advance {
  const modules = modulesOf(track, tour);
  const module = modules[tour.moduleIndex];
  if (!module) return { tour: null, finishedModuleId: null };
  if (tour.stepIndex + 1 < module.steps.length) {
    return { tour: { ...tour, stepIndex: tour.stepIndex + 1 }, finishedModuleId: null };
  }
  const nextModuleIndex = tour.moduleIndex + 1;
  return {
    tour: nextModuleIndex < modules.length ? { ...tour, moduleIndex: nextModuleIndex, stepIndex: 0 } : null,
    finishedModuleId: module.id,
  };
}

export function previousStep(track: GuideTrack, tour: TourState): TourState {
  if (tour.stepIndex > 0) return { ...tour, stepIndex: tour.stepIndex - 1 };
  if (tour.moduleIndex === 0) return tour;
  const previous = modulesOf(track, tour)[tour.moduleIndex - 1];
  return { ...tour, moduleIndex: tour.moduleIndex - 1, stepIndex: Math.max(0, (previous?.steps.length ?? 1) - 1) };
}
