export type LeaderboardRangePreset = 'weekly' | 'monthly' | 'all-time';

export interface LeaderboardFilter {
  start_date?: string;
  end_date?: string;
}

export interface TopProjectItem {
  project_id: number;
  project_name: string;
  total_minutes: number;
}

export type AccessLocation = 'office' | 'home' | 'unknown';

/** Headline scorecard fields shared by member and bench rows. */
interface ScoredRow {
  /** 0–100 average attainment of the headline KPIs; the ranking order. Null: too little evidence. */
  score: number | null;
  /** Deprecated alias of score (0 without a score). */
  points: number;
  /** Hours of sessions in the period. */
  session_hours: number;
  /** Session Hours target of the period (configured, else the lab median). */
  session_hours_target: number | null;
}

export interface PersonaItem extends ScoredRow {
  id: number;
  username: string;
  display_name: string | null;
  avatar: string | null;
  /** Finished bookings used inside the slot; null without finished bookings. */
  booking_attendance: number | null;
  resolved_bookings: number;
  attended_bookings: number;
  released_hours: number;
  /** Main known origin of the sessions, else unknown. */
  access_location: AccessLocation;
  office_session_rate: number | null;
  home_session_rate: number | null;
  unknown_location_rate: number | null;
  wfo_rate: number;
  wfh_rate: number;
  extended_hours_rate: number;
  labs_accessed: number;
  usage_efficiency: number;
  /** Active time against session time; null without sessions. */
  active_rate: number | null;
  /** Sessions without a verified booking; null without sessions. */
  ad_hoc_rate: number | null;
  total_bookings: number;
  no_show_bookings: number;
  /** Attended bookings against expected bookings; null without bookings. */
  booking_compliance: number | null;
  /** Booked time actually used; null without bookings. */
  booking_utilization: number | null;
  /** Share of booked-session time inside the slot; null when no booking was attended. */
  slot_adherence: number | null;
  /** Unused booked time after the last session that was released early; null when none was left. */
  early_release_rate: number | null;
  /** Booked minutes left after the last session that stayed reserved. */
  idle_reserved_minutes: number;
  total_sessions: number;
  total_usage_minutes: number;
  active_usage_minutes: number;
  avg_session_minutes: number;
  longest_session_minutes: number;
  last_remote: string | null;
  top_projects: TopProjectItem[];
}

export interface LabItem extends ScoredRow {
  id: number;
  lab_name: string | null;
  computer_name: string | null;
  image: string | null;
  active_users: number;
  /** Share of the period without recorded downtime. */
  availability: number | null;
  /** Time with a session against available hours. */
  utilization_rate: number | null;
  /** Booking Occupancy: held booking time against available hours. */
  booking_fill: number | null;
  /** Held booking time with no session, against held time. */
  reserved_unused_rate: number | null;
  reserved_unused_minutes: number;
  available_minutes: number;
  held_minutes: number;
  booking_attendance: number | null;
  total_bookings: number;
  no_show_bookings: number;
  booking_compliance: number | null;
  booking_utilization: number | null;
  early_release_rate: number | null;
  idle_reserved_minutes: number;
  last_remote: string | null;
  total_sessions: number;
  total_usage_minutes: number;
  downtime_hours: number;
  top_projects: TopProjectItem[];
}

export interface RankedPersonaItem extends PersonaItem { rank: number; }
export interface RankedLabItem    extends LabItem     { rank: number; }

export interface WeeklyUsageItem {
  weekday: number;
  total_minutes: number;
  day?: number;
  hour?: number;
  usage?: number;
}

export interface UserProfile {
  last_remote: string | null;
  wfo_rate: number;
  wfh_rate: number;
  extended_hours_rate: number;
  labs_accessed: number;
  usage_efficiency: number;
  total_bookings: number;
  booking_compliance: number;
  total_sessions: number;
  total_usage_minutes: number;
  avg_session_minutes: number;
  longest_session_minutes: number;
  top_projects: TopProjectItem[];
}

export interface LabProfile {
  last_remote: string | null;
  total_sessions: number;
  active_users: number;
  utilization_rate: number;
  booking_compliance: number;
  downtime_hours: number;
  availability: number;
  total_usage_minutes: number;
  top_projects: TopProjectItem[];
}

export interface Choice { value: string; label: string; }

/** One scorecard line of a KPI assessment. */
export interface AssessmentKpiResult {
  kpi: Choice;
  /** ratio: value and target are 0–1; hours: they are hours. */
  unit: 'ratio' | 'hours';
  value: number | null;
  previous_value: number | null;
  target: number | null;
  /** Progress to the target, 0–1, as the server scores it. */
  attainment: number | null;
  is_higher_better: boolean;
  weight: number;
  status: Choice;
}

/** KPI assessment of a user or bench (lab coordinators and admins only). */
export interface LeaderboardAssessment {
  period: { starts_at: string; ends_at: string };
  previous_period: { starts_at: string; ends_at: string };
  rating: Choice;
  score: number | null;
  previous_score: number | null;
  summary: string;
  total_sessions: number;
  total_bookings: number;
  kpis: AssessmentKpiResult[];
  strengths: Array<{ kpi: Choice; text: string }>;
  development_areas: Array<{ kpi: Choice; severity: Choice; text: string; recommendation: string }>;
}
