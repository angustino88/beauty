import type { ConnectionTypeEnum } from '@/shared/api/generated/api';

/** The labels the API sends for these values; the list is for the "Connection type" field. */
export const CONNECTION_TYPE_LABELS: Record<ConnectionTypeEnum, string> = {
  power: 'Power',
  usb: 'USB',
  debug: 'Debug (JTAG/SWD)',
  can: 'CAN',
  lin: 'LIN',
  ethernet: 'Ethernet',
  serial: 'Serial',
  measurement: 'Measurement',
  other: 'Other',
};
export const CONNECTION_TYPE_OPTIONS = Object.entries(CONNECTION_TYPE_LABELS).map(([value, label]) => ({ value: value as ConnectionTypeEnum, label }));

/** The three things people look for at a glance; colour only repeats what the label says. */
export type ConnectionTone = 'power' | 'data' | 'network' | 'measurement' | 'other';
const TONES: Record<string, ConnectionTone> = {
  power: 'power',
  usb: 'data',
  debug: 'data',
  serial: 'data',
  can: 'network',
  lin: 'network',
  ethernet: 'network',
  measurement: 'measurement',
};
export const connectionTone = (type: string): ConnectionTone => TONES[type] ?? 'other';

export interface UnitText { sku?: string | null; name?: string | null }
export const unitCode = (unit: UnitText | undefined) => unit?.sku?.trim() || unit?.name?.trim() || 'Unknown unit';
/** "PSU-005 · DC supply, 30 V", or one of them when that is all there is. */
export const unitLabel = (unit: UnitText | undefined) => {
  const code = unitCode(unit);
  const name = unit?.name?.trim();
  return name && name !== code ? `${code} · ${name}` : code;
};

export interface PlaceText {
  bench?: { name: string } | null;
  station?: { name: string } | null;
  room?: { name: string } | null;
  location_note?: string;
}
export const placeLabel = (place: PlaceText | null | undefined) =>
  place?.bench?.name || place?.station?.name || place?.room?.name || place?.location_note || 'Place not known';

/** "Output 2 → VBAT"; one side alone says which side it is. */
export function portsLabel(connection: { source_port: string; target_port: string }): string {
  const { source_port: from, target_port: to } = connection;
  if (from && to) return `${from} → ${to}`;
  if (from) return `From ${from}`;
  return to ? `To ${to}` : '';
}

/** What ends when a unit moves: "PC-014 (USB) and ECU-021 (Power, CAN)". Long lists are cut with a count. */
export function connectedUnitsText(
  unitId: number,
  connections: ReadonlyArray<{ source: { id: number }; target: { id: number }; connection_type: { label: string } }>,
  codeOf: (id: number) => string,
  shown = 4,
): string {
  const types = new Map<number, string[]>();
  for (const { source, target, connection_type: type } of connections) {
    if (source.id !== unitId && target.id !== unitId) continue;
    const other = source.id === unitId ? target.id : source.id;
    const labels = types.get(other) ?? [];
    if (!labels.includes(type.label)) labels.push(type.label);
    types.set(other, labels);
  }
  const units = [...types].map(([id, labels]) => `${codeOf(id)} (${labels.join(', ')})`);
  const parts = units.length > shown ? [...units.slice(0, shown), `${units.length - shown} more`] : units;
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}
