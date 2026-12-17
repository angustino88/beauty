/** What the mango says when someone clicks it. Friendly and short, suited to a workplace. */
export const CLICK_QUIPS: readonly string[] = [
  'Hi, I’m the Lab Mango mascot.',
  'Goggles up, ready when you are.',
  'I cheer when something is saved.',
  'You can hide me any time under Header theme.',
  'Have a productive day in the lab.',
  'Thanks for keeping the lab running smoothly.',
];

/** What the mango says when something goes right (a booking made, goods received, a ticket updated). */
export const CHEER_QUIPS: readonly string[] = ['Well done.', 'All set.', 'Nice work.'];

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
