import { isTechnicalErrorText, normalizeApiError } from '../../../shared/notifications/apiError.ts';

/**
 * Why the server refused the chosen period, in its own words (it owns the limit), or undefined when the
 * request failed for another reason. Retrying a refused period cannot help: the person has to pick another one.
 */
export function getPeriodError(error: unknown): string | undefined {
  const { status, fields } = normalizeApiError(error);
  if (status !== 400) return undefined;
  return fields.find(
    ({ field, message }) => (field === 'starts_at_lt' || field === 'ends_at_gte') && !isTechnicalErrorText(message),
  )?.message;
}
