/** Labels for the three kinds of 5S target. */
const TARGET_LABELS: Record<string, string> = { room: 'Room', station: 'Station', bench: 'Bench' };

/** "Station · EE test lab, Room 1 · Checklist v1": what is audited and where, without gaps for an unset location. */
export function auditSubtitle(audit: { target: { type: string }; target_location: string; template_version: { name: string } }, ...more: string[]): string {
  return [targetTypeLabel(audit.target.type), audit.target_location, audit.template_version.name, ...more].filter(Boolean).join(' · ');
}

export function targetTypeLabel(type: string): string {
  return TARGET_LABELS[type] ?? type;
}
