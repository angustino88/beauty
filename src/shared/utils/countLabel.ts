/** "1 requisition", "3 requisitions", "1,204 entries": a count with the right noun. */
export function countLabel(count: number, singular: string, plural = `${singular}s`): string {
  return `${count.toLocaleString('en-US')} ${count === 1 ? singular : plural}`;
}

/**
 * The document number in an API display name: "RQN-000002 · Eddie Editor" gives "RQN-000002".
 * A name without the separator comes back as it is.
 */
export function documentNumber(displayName: string): string {
  return displayName.split(' · ')[0].trim();
}

