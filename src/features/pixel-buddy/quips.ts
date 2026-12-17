/** What Pip says when someone clicks it. Light lab humour, nothing that needs an answer. */
export const CLICK_QUIPS: readonly string[] = [
  'Goggles on. Confidence also on.',
  'I recalibrated the coffee machine. It now makes 3% more coffee.',
  'Have you tried turning the centrifuge off and on again?',
  'I labelled everything. Including myself. Hi, I am Pip.',
  'Fun fact: I am 100% pixels and 0% sample contamination.',
  'If a bench is free and nobody books it, is it really free?',
  'I counted the pipette tips. Twice. Still one missing.',
  'Today’s forecast: 80% chance of spreadsheets.',
  'I would help with the inventory, but my arms are one pixel long.',
  'Remember to hydrate. Not the samples, you.',
  'You can tuck me away under Header theme, but I will miss you.',
];

/** What Pip says when something goes right (a booking made, goods received, a ticket updated). */
export const CHEER_QUIPS: readonly string[] = ['Nice!', 'Woohoo!', 'Nailed it.', 'High five!', 'Science!'];

export const SLEEP_LINE = 'Zzz…';

/** Picks a line other than the last one, so two clicks never repeat. */
export function pickQuip(lines: readonly string[], previous: string | null, random: number): string {
  if (lines.length === 0) return '';
  const pool = lines.length > 1 && previous ? lines.filter((line) => line !== previous) : lines;
  const index = Math.min(pool.length - 1, Math.floor(random * pool.length));
  return pool[index];
}

const NO_CHEER = /delet|remov|cancel|reject|archiv|revok|declin|unsubscrib|sign(ed)? out|log(ged)? out/i;

/** Success toasts about undoing or losing something are not worth a cheer. */
export function isCheerWorthy(title: string): boolean {
  return !NO_CHEER.test(title);
}
