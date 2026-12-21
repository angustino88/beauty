/** Labels for the three kinds of 5S target. */
const TARGET_LABELS: Record<string, string> = { room: 'Room', station: 'Station', bench: 'Bench' };

export function targetTypeLabel(type: string): string {
  return TARGET_LABELS[type] ?? type;
}
