import type { FieldConfig } from '../components/modals/EquipmentFormModal';
import { normalizeFieldInitialValue } from './formInitialSync.ts';

type UnknownRecord = Record<string, unknown>;

/** Values that identify one physical unit. A copy never carries them over; the person enters the new unit's own. */
const UNIT_ONLY_FIELDS = ['id', 'image', 'sku', 'serial_number', 'log_label', 'mac_address', 'hostname'] as const;

/**
 * The values a new unit starts with when it is copied from another one. `source` is the edit form's initial
 * values of that unit, so placement, status, loans and history are not in it.
 *
 * `activeOwnerIds`: the owners the form offers. An owner who left is dropped, because the API refuses them and the
 * select could only show their number.
 */
export function equipmentCopyValues(source: UnknownRecord, activeOwnerIds?: ReadonlySet<number>): UnknownRecord {
  const values = { ...source };
  for (const name of UNIT_ONLY_FIELDS) delete values[name];
  if (activeOwnerIds && typeof values.owner_id === 'number' && !activeOwnerIds.has(values.owner_id)) {
    values.owner_id = undefined;
  }
  return values;
}

/**
 * Form values for a prefill of an open create form. Only fields named in `values` are returned, so what the person
 * typed in the others stays; a named field without a value is returned empty, so a second copy replaces the first.
 */
export function prefillFormValues(
  fields: ReadonlyArray<Pick<FieldConfig, 'name' | 'type'>>,
  values: UnknownRecord,
): UnknownRecord {
  return Object.fromEntries(
    fields
      .filter((field) => field.type !== 'image' && Object.hasOwn(values, field.name))
      .map((field) => [field.name, normalizeFieldInitialValue(field, values[field.name])]),
  );
}
