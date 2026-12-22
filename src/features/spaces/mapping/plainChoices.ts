/**
 * The mapping endpoints (`/rooms/{id}/mapping`, `/dashboard/rooms/{id}/layout` and the other
 * `/mapping` reads) and the station storage layout send their enums as `{ value, label }` (ENU-1).
 * The dashboard compares the codes, so these helpers turn each enum back into its code at the API
 * boundary. A plain string is kept as it is, so an older response still reads the same.
 */

type RawRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is RawRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** `{ value, label }` → `value`; a string stays as it is; null and undefined stay as they are. */
export function choiceCode(value: unknown): string | null | undefined {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return value;
  if (isRecord(value) && typeof value.value === 'string') return value.value;
  return String(value);
}

function withCodes(row: unknown, keys: readonly string[]): unknown {
  if (!isRecord(row)) return row;
  const copy: RawRecord = { ...row };
  for (const key of keys) {
    if (key in copy) copy[key] = choiceCode(copy[key]);
  }
  return copy;
}

const mapList = (list: unknown, map: (row: unknown) => unknown): unknown =>
  Array.isArray(list) ? list.map(map) : list;

/** The mapping collections with room slot, station type, rack item and bench rack enums as codes. */
export function withPlainMappingChoices<T>(data: T): T {
  if (!isRecord(data)) return data;
  const copy: RawRecord = { ...data };
  copy.room_slots = mapList(copy.room_slots, (slot) => withCodes(slot, ['slot_type', 'status']));
  copy.stations = mapList(copy.stations, (station) => {
    if (!isRecord(station)) return station;
    return {
      ...station,
      type: withCodes(station.type, ['kind']),
      rack: mapList(station.rack, (item) => withCodes(item, ['rack_face', 'mount_type', 'zero_u_side'])),
    };
  });
  copy.benches = mapList(copy.benches, (bench) =>
    isRecord(bench) ? { ...bench, rack: withCodes(bench.rack, ['rack_face']) } : bench,
  );
  return copy as T;
}

/** A station storage layout with compartment and actuator kinds and `spec_source` as codes. */
export function withPlainStorageChoices<T>(layout: T): T {
  if (!isRecord(layout)) return layout;
  const copy = withCodes(layout, ['spec_source']) as RawRecord;
  copy.compartments = mapList(copy.compartments, (row) => withCodes(row, ['kind']));
  copy.actuators = mapList(copy.actuators, (row) => withCodes(row, ['kind']));
  return copy as T;
}
