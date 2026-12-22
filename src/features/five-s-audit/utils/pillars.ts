/** The five pillars in their fixed order, with the token that colours each one (design-system "5S pillars"). */
export const PILLARS = [
  { value: 'sort', label: 'Sort', token: '--lm-5s-sort' },
  { value: 'set_in_order', label: 'Set in order', token: '--lm-5s-set' },
  { value: 'shine', label: 'Shine', token: '--lm-5s-shine' },
  { value: 'standardize', label: 'Standardize', token: '--lm-5s-standardize' },
  { value: 'sustain', label: 'Sustain', token: '--lm-5s-sustain' },
] as const;

export type PillarValue = (typeof PILLARS)[number]['value'];

export function pillarLabel(value: string): string {
  return PILLARS.find((pillar) => pillar.value === value)?.label ?? value;
}

export function pillarColor(value: string): string {
  const token = PILLARS.find((pillar) => pillar.value === value)?.token ?? '--lm-chart-1';
  return `var(${token})`;
}

/** Group items by pillar, keeping the pillar order and the items' own order. */
export function groupByPillar<T extends { pillar: { value: string } | string }>(items: readonly T[]) {
  const key = (item: T) => (typeof item.pillar === 'string' ? item.pillar : item.pillar.value);
  return PILLARS.map((pillar) => ({ pillar, items: items.filter((item) => key(item) === pillar.value) }));
}

/** Check numbers as printed on the sheet: 1, 2, 3 down the pillars in order. */
export function checkNumbers<T extends { id: number; pillar: { value: string } | string }>(items: readonly T[]): Map<number, number> {
  const numbers = new Map<number, number>();
  for (const { items: group } of groupByPillar(items)) for (const item of group) numbers.set(item.id, numbers.size + 1);
  return numbers;
}
