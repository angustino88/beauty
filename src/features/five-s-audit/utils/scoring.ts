/**
 * The 5S score as the server computes it at submit (decision D3), for a live preview while entering.
 * The server's stored numbers are the record; this only shows where the audit is heading.
 */

export interface ScoreInput {
  pillar: string;
  score: number | null;
  isNotApplicable: boolean;
  weight: number;
  isCritical: boolean;
}

export type Band = 'good' | 'needs_work' | 'poor';

export interface ScorePreview {
  pillarPct: Record<string, number | null>;
  totalPct: number | null;
  band: Band | null;
  cappedByCritical: boolean;
}

const MAX = 5;

/** Half up, as the server rounds (Python's round() would round 22.5 to 22). */
export function roundHalfUp(value: number): number {
  return Math.floor(value + 0.5 + 1e-9);
}

export function pillarPercent(answers: readonly ScoreInput[]): number | null {
  const applicable = answers.filter((a) => !a.isNotApplicable && a.score !== null);
  const denominator = applicable.reduce((sum, a) => sum + MAX * a.weight, 0);
  if (denominator === 0) return null;
  const numerator = applicable.reduce((sum, a) => sum + (a.score ?? 0) * a.weight, 0);
  return roundHalfUp((100 * numerator) / denominator);
}

export function bandFor(totalPct: number, goodFrom: number, poorBelow: number): Band {
  if (totalPct >= goodFrom) return 'good';
  if (totalPct >= poorBelow) return 'needs_work';
  return 'poor';
}

export function previewScore(
  answers: readonly ScoreInput[],
  pillars: readonly string[],
  goodFrom: number,
  poorBelow: number,
): ScorePreview {
  const pillarPct: Record<string, number | null> = {};
  for (const pillar of pillars) pillarPct[pillar] = pillarPercent(answers.filter((a) => a.pillar === pillar));
  const present = Object.values(pillarPct).filter((value): value is number => value !== null);
  if (!present.length) return { pillarPct, totalPct: null, band: null, cappedByCritical: false };
  const totalPct = roundHalfUp(present.reduce((sum, value) => sum + value, 0) / present.length);
  let band = bandFor(totalPct, goodFrom, poorBelow);
  // Any problem on a critical (safety) check rules out "good".
  const capped = answers.some((a) => a.isCritical && !a.isNotApplicable && a.score !== null && a.score < MAX);
  const cappedByCritical = capped && band === 'good';
  if (cappedByCritical) band = 'needs_work';
  return { pillarPct, totalPct, band, cappedByCritical };
}

const PROBLEMS_FOUND = ['Five or more problems', 'Four problems', 'Three problems', 'Two problems', 'One problem', 'No problems'];

/** A score at or below this is shown in the warning colour, whatever the photo rule. */
export const LOW_SCORE = 2;

/** When a check needs a photo, as printed on the sheet; empty when a photo is optional. */
export function photoRuleText(photoRule: string, photoThreshold: number): string {
  if (photoRule === 'never') return '';
  if (photoRule === 'always' || photoThreshold >= MAX) return 'Photo always needed';
  if (photoThreshold === MAX - 1) return 'Photo needed if there is a problem';
  return photoThreshold === 0 ? 'Photo needed if score is 0' : `Photo needed if score is ${photoThreshold} or less`;
}

/** What a score says about the check, e.g. "Three problems; needs a photo". */
export function scoreMeaning(score: number, photoRule: string, photoThreshold: number): string {
  const needsPhoto = photoRule === 'always' || (photoRule === 'on_low' && score <= photoThreshold);
  return needsPhoto ? `${PROBLEMS_FOUND[score]}; needs a photo` : PROBLEMS_FOUND[score];
}
