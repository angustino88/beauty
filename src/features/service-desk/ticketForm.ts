import type { RequestQuestionRead } from '@/shared/api/generated/api';
import { createIdempotencyKey } from './feedbackContext.ts';

/** Impact and urgency asked in plain words; the service desk turns the answers into a priority. */
export const IMPACT_QUESTION = {
  label: 'Who is affected?',
  options: [
    { value: '1', label: 'A whole room, team or lab' },
    { value: '2', label: 'Several people' },
    { value: '3', label: 'Only me' },
  ],
} as const;

export const URGENCY_QUESTION = {
  label: 'Can work continue?',
  options: [
    { value: '1', label: 'No, work has stopped' },
    { value: '2', label: 'Yes, but with difficulty' },
    { value: '3', label: 'Yes, this can wait' },
  ],
} as const;

/**
 * One idempotency key per distinct submission. Sending the same values again (a retry after a timeout) reuses the
 * key, so the API returns the ticket it already created; changed values get a new key, so they are not ignored.
 */
export function createSubmissionKeys(makeKey: () => string = createIdempotencyKey) {
  let last: { fingerprint: string; key: string } | null = null;
  return {
    keyFor(payload: unknown): string {
      const fingerprint = JSON.stringify(payload);
      if (last?.fingerprint !== fingerprint) last = { fingerprint, key: makeKey() };
      return last.key;
    },
    reset() {
      last = null;
    },
  };
}

export type FormAnswerValue = string | number | boolean | null | undefined;

/** The answers to send: only the template's own questions, without blank ones. */
export function toFormAnswers(
  questions: readonly Pick<RequestQuestionRead, 'key'>[],
  values: Record<string, FormAnswerValue> | undefined,
): Record<string, string | number | boolean> {
  const answers: Record<string, string | number | boolean> = {};
  for (const { key } of questions) {
    const raw = values?.[key];
    const value = typeof raw === 'string' ? raw.trim() : raw;
    if (value === undefined || value === null || value === '') continue;
    answers[key] = value;
  }
  return answers;
}
