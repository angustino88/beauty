import type { IRequisition, ISourceUnit, ISourceUnitPayload } from './types';

/**
 * Where an internal transfer comes from, as one combobox value: `dept:<id>`, `group:<id>`, `user:<id>` or
 * `name:<typed text>` (a team or person outside Lab Mango).
 */
export type TransferSourceValue = string;

export function transferSourceValue(requisition: Pick<IRequisition, 'source_department' | 'source_group' | 'source_user' | 'source_name'>): TransferSourceValue | undefined {
  if (requisition.source_group) return `group:${requisition.source_group.id}`;
  if (requisition.source_department) return `dept:${requisition.source_department.id}`;
  if (requisition.source_user) return `user:${requisition.source_user.id}`;
  if (requisition.source_name) return `name:${requisition.source_name}`;
  return undefined;
}

/** The payload for a combobox value; every source field is sent, so the server replaces the whole source. */
export function transferSourcePayload(value: TransferSourceValue | undefined | null, units: ISourceUnit[]): Required<ISourceUnitPayload> {
  const empty = { source_department_id: null, source_group_id: null, source_user_id: null, source_name: '' };
  if (!value) return empty;
  const [kind, ...rest] = value.split(':');
  const raw = rest.join(':');
  const id = Number(raw);
  if (kind === 'dept') return { ...empty, source_department_id: id };
  if (kind === 'group') {
    const department = units.find((unit) => unit.groups.some((group) => group.id === id));
    return { ...empty, source_department_id: department?.id ?? null, source_group_id: id };
  }
  if (kind === 'user') return { ...empty, source_user_id: id };
  if (kind === 'name') return { ...empty, source_name: raw.trim() };
  return empty;
}

/** Options for the department and group part of the combobox, filtered by the typed text. */
export function unitOptions(units: ISourceUnit[], term: string): { value: string; label: string }[] {
  const needle = term.trim().toLowerCase();
  const matches = (text: string) => !needle || text.toLowerCase().includes(needle);
  return units.flatMap((unit) => [
    ...(matches(unit.name) ? [{ value: `dept:${unit.id}`, label: unit.name }] : []),
    ...unit.groups
      .filter((group) => matches(`${unit.name} ${group.name}`))
      .map((group) => ({ value: `group:${group.id}`, label: `${unit.name} · ${group.name}` })),
  ]);
}

/** A short tag for where a transfer's source sits: outside Lab Mango, a Lab Mango user, or none for units. */
export function transferSourceTag(requisition: Pick<IRequisition, 'source_department' | 'source_user' | 'source_name'>): string | null {
  if (requisition.source_department) return null;
  if (requisition.source_user) return 'Lab Mango user';
  if (requisition.source_name) return 'External';
  return null;
}
