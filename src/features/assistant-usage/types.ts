/**
 * Token usage of the chat assistant. The chatbot serves it, not lab-mango, so it is not in the generated client; the
 * chatbot's README ("Token usage and budget") describes it. Only the fields this page shows are listed.
 */
export interface UsageTotals {
  /** Messages the model answered, or tried to. */
  turns: number;
  /** Input the model had not seen before; cached input is counted apart. */
  input_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
  output_tokens: number;
  total_tokens: number;
  /** Estimated from the prices set on the chatbot. */
  cost_usd: number;
  p50_latency_ms: number;
  p95_latency_ms: number;
  errors: number;
  /** Stopped because one message needed too much work. */
  turn_limited: number;
  /** Answered without the model because a daily limit was reached; not part of `turns`. */
  budget_blocked: number;
}

export interface UsageDay extends UsageTotals {
  /** UTC day, `YYYY-MM-DD`. */
  date: string;
}

export interface UsageUser {
  user_id: number;
  /** Null for messages from before the chatbot kept names. */
  name: string | null;
  tokens: number;
  turns: number;
  cost_usd: number;
}

export interface UsageReport {
  days: number;
  active_users: number;
  totals: UsageTotals;
  /** Newest first, one entry per day, today included. */
  per_day: UsageDay[];
  /** At most ten, most tokens first. */
  top_users: UsageUser[];
  budget: {
    /** 0: no limit. */
    daily_max_cost_usd: number;
    spent_today_usd: number;
  };
  model: string;
}
