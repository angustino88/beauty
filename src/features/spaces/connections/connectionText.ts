import type { ConnectionTypeEnum } from '@/shared/api/generated/api';

/** The labels the API sends for these values; the list is for the "Connection type" field. */
export const CONNECTION_TYPE_LABELS: Record<ConnectionTypeEnum, string> = {
  power: 'DC power',
  ac_power: 'AC power',
  wire: 'Wire (single)',
  ground: 'Ground (earth)',
  usb: 'USB',
  debug: 'Debug (JTAG/SWD)',
  serial: 'Serial',
  can: 'CAN',
  lin: 'LIN',
  flexray: 'FlexRay',
  ethernet_t1: 'T1 Ethernet (automotive)',
  ethernet: 'Ethernet',
  fiber: 'Fiber (optical)',
  wifi: 'Wi-Fi',
  bluetooth: 'Bluetooth',
  video: 'Video (HDMI, DisplayPort)',
  camera_link: 'Camera link (GMSL, FPD-Link)',
  measurement: 'Measurement',
  digital_io: 'Digital I/O',
  trigger: 'Trigger (sync)',
  rf: 'RF (coax, antenna)',
  other: 'Other',
};
export const CONNECTION_TYPE_OPTIONS = Object.entries(CONNECTION_TYPE_LABELS).map(([value, label]) => ({ value: value as ConnectionTypeEnum, label }));

/** "Debug (JTAG/SWD)" as "Debug", where there is little room. */
export const shortTypeLabel = (label: string) => label.replace(/ \(.*\)$/, '');

/** The families people look for at a glance; colour only repeats what the label says. */
export type ConnectionTone = 'power' | 'data' | 'network' | 'video' | 'measurement' | 'other';
const TONES: Record<string, ConnectionTone> = {
  power: 'power',
  ac_power: 'power',
  wire: 'power',
  ground: 'power',
  usb: 'data',
  debug: 'data',
  serial: 'data',
  can: 'network',
  lin: 'network',
  flexray: 'network',
  ethernet_t1: 'network',
  ethernet: 'network',
  fiber: 'network',
  wifi: 'network',
  bluetooth: 'network',
  video: 'video',
  camera_link: 'video',
  measurement: 'measurement',
  digital_io: 'measurement',
  trigger: 'measurement',
  rf: 'measurement',
};
/** For the legend and the picker, in this order. */
export const TONE_LABELS: readonly (readonly [ConnectionTone, string])[] = [
  ['power', 'Power and wire'], ['data', 'Data and debug'], ['network', 'Vehicle and network'], ['video', 'Video and camera'], ['measurement', 'Signals'], ['other', 'Other'],
];
export const connectionTone = (type: string): ConnectionTone => TONES[type] ?? 'other';

/** The types of the picker, family by family. */
export const CONNECTION_FAMILIES = TONE_LABELS.map(([tone, label]) => ({
  tone, label, options: CONNECTION_TYPE_OPTIONS.filter(({ value }) => connectionTone(value) === tone),
}));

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

interface SharedUnitText { placement?: (PlaceText & { bench?: { id: number; name: string } | null }) | null; other_benches: ReadonlyArray<{ id: number; name: string }> }
/** The other benches that use a unit, without the one it stands on: that is said already. */
const alsoUsedBy = ({ placement, other_benches: benches }: SharedUnitText) => benches.filter(({ id }) => id !== placement?.bench?.id).map(({ name }) => name).join(', ');
/** On a unit in the diagram, only when there is something to know: "At BN-002" or "Also used by BN-003". */
export function benchBadge(unit: SharedUnitText, benchId: number): string {
  if (unit.placement?.bench?.id !== benchId) return `At ${placeLabel(unit.placement)}`;
  const others = alsoUsedBy(unit);
  return others && `Also used by ${others}`;
}
/** "Stands at BN-002, also used by BN-003". */
export function whereabouts(unit: SharedUnitText, benchId: number): string {
  const others = alsoUsedBy(unit);
  return [
    unit.placement?.bench?.id === benchId ? 'On this bench' : `Stands at ${placeLabel(unit.placement)}`,
    others && `also used by ${others}`,
  ].filter(Boolean).join(', ');
}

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
