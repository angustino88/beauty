/** What still stops an audit from being submitted, mirroring the server's checks (I3, D4, I12). */

export interface BlockerAnswer {
  id: number;
  score: number | null;
  isNotApplicable: boolean;
  photoRule: string;
}

export interface BlockerPhoto {
  answerId: number | null;
  kind: string;
}

export interface SubmitBlockers {
  unanswered: number[];
  needPhoto: number[];
  needsOverview: boolean;
  needsWalkDate: boolean;
  /** Every check is N/A: the server cannot score the audit. */
  nothingScored: boolean;
}

export function photoNeeded(answer: BlockerAnswer, threshold: number): boolean {
  if (answer.isNotApplicable || answer.score === null) return false;
  if (answer.photoRule === 'always') return true;
  return answer.photoRule === 'on_low' && answer.score <= threshold;
}

export function submitBlockers(
  answers: readonly BlockerAnswer[],
  photos: readonly BlockerPhoto[],
  options: { photoThreshold: number; overviewRequired: boolean; walkDate: string | null },
): SubmitBlockers {
  const withPhoto = new Set(photos.filter((p) => p.answerId !== null).map((p) => p.answerId));
  return {
    unanswered: answers.filter((a) => !a.isNotApplicable && a.score === null).map((a) => a.id),
    needPhoto: answers.filter((a) => photoNeeded(a, options.photoThreshold) && !withPhoto.has(a.id)).map((a) => a.id),
    needsOverview: options.overviewRequired && !photos.some((p) => p.kind === 'overview'),
    needsWalkDate: !options.walkDate,
    nothingScored: answers.length > 0 && answers.every((a) => a.isNotApplicable),
  };
}

export function isSubmittable(blockers: SubmitBlockers): boolean {
  return !blockers.unanswered.length && !blockers.needPhoto.length && !blockers.needsOverview && !blockers.needsWalkDate && !blockers.nothingScored;
}

/** One short line per blocker, for the bottom bar. */
export function blockerLines(blockers: SubmitBlockers): string[] {
  const lines: string[] = [];
  if (blockers.unanswered.length) lines.push(`${blockers.unanswered.length} ${blockers.unanswered.length === 1 ? 'check' : 'checks'} to score`);
  if (blockers.needPhoto.length) lines.push(`${blockers.needPhoto.length} ${blockers.needPhoto.length === 1 ? 'answer needs' : 'answers need'} a photo`);
  if (blockers.needsOverview) lines.push('Overview photo missing');
  if (blockers.needsWalkDate) lines.push('Walk date missing');
  if (blockers.nothingScored) lines.push('Score at least one check');
  return lines;
}

/** What the photo uploads still need before submit, or null when none is on its way or failed. */
export function uploadLine(uploads: readonly { state: string }[]): string | null {
  const failed = uploads.filter((item) => item.state === 'failed').length;
  if (failed) return `${failed} ${failed === 1 ? 'photo' : 'photos'} not uploaded: retry or dismiss`;
  if (uploads.length) return `${uploads.length} ${uploads.length === 1 ? 'photo is' : 'photos are'} uploading`;
  return null;
}

/** The first check that still needs something, in checklist order, or null. */
export function firstProblem(answerIds: readonly number[], blockers: SubmitBlockers): number | null {
  const problems = new Set([...blockers.unanswered, ...blockers.needPhoto]);
  return answerIds.find((id) => problems.has(id)) ?? null;
}
