import type { UsageDay, UsageTotals, UsageUser } from './types';

/** Estimated dollars. A question costs a fraction of a cent, so small amounts keep their digits. */
export function formatUsd(value: number): string {
  if (value <= 0) return '$0';
  if (value < 0.0001) return '<$0.0001';
  const digits = value >= 0.1 ? 2 : value >= 0.001 ? 3 : 4;
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** Answer time in seconds; a dash when nothing was measured. */
export function formatSeconds(milliseconds: number): string {
  return milliseconds > 0 ? `${(milliseconds / 1000).toFixed(1)} s` : '–';
}

export interface UsageChartRow {
  date: string;
  newInput: number;
  cachedInput: number;
  output: number;
  cost: number;
}

/** Days for the charts, oldest first. What is written to the cache is new input too. */
export function chartRows(days: readonly UsageDay[]): UsageChartRow[] {
  return days
    .map((day) => ({
      date: day.date,
      newInput: day.input_tokens + day.cache_write_tokens,
      cachedInput: day.cache_read_tokens,
      output: day.output_tokens,
      cost: day.cost_usd,
    }))
    .reverse();
}

/** Messages that got no proper answer. */
export function unanswered(totals: UsageTotals): number {
  return totals.errors + totals.turn_limited + totals.budget_blocked;
}

export function hasUsage(totals: UsageTotals): boolean {
  return totals.turns > 0 || totals.budget_blocked > 0;
}

export function userName(user: UsageUser): string {
  return user.name ?? `User ${user.user_id}`;
}

export interface SpendToday {
  percent: number;
  tone: 'primary' | 'warning' | 'danger';
}

/** Today's spend against the lab's daily limit; null when there is no limit. */
export function spendToday(spent: number, limit: number): SpendToday | null {
  if (limit <= 0) return null;
  const percent = Math.min(100, Math.round((spent / limit) * 100));
  return { percent, tone: spent >= limit ? 'danger' : spent >= limit * 0.8 ? 'warning' : 'primary' };
}
