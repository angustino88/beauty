import type { ResourceMappingData, MappingEquipment } from '@/shared/api/generated/api';

/** Where a bench sits in its rack when it is a rack shelf (lowest unit, 1 = bottom). */
export interface BenchRackPosition {
  rack_unit: number;
  rack_unit_height: number;
  rack_face: string;
}

export interface StationPosition {
  id: number;
  label: string;
  /** Width of the position along the station, when configured. */
  width_mm: number | null;
  benches: {
    id: number;
    name: string;
    visual_model_id: number | null;
    surfaces?: import("@/features/interactive-dashboard/utils/benchGeometry").Surface[];
    /** Unit position when the bench is a shelf in a rack station; absent from older APIs. */
    rack?: BenchRackPosition | null;
    equipment: MappingEquipment[];
  }[];
}

export function stationContents(data: Partial<ResourceMappingData>) {
  if (!Array.isArray(data.station_slots) || !Array.isArray(data.benches) || !Array.isArray(data.equipment)) return undefined;
  const result: Record<number, StationPosition[]> = {};
  const slots = new Map<number, StationPosition>();
  for (const slot of [...data.station_slots].sort((a, b) => a.position_index - b.position_index)) {
    const position: StationPosition = { id: slot.id, label: [slot.slot_code, slot.label].filter(Boolean).join(' · '), width_mm: slot.width_mm ?? null, benches: [] };
    slots.set(slot.id, position);
    (result[slot.station_id] ??= []).push(position);
  }
  const devices = new Map<number, MappingEquipment[]>();
  for (const bench of data.benches) {
    let slot = slots.get(bench.station_slot_id ?? -1);
    if (!slot && bench.setup_location_id != null) {
      const positions = result[bench.setup_location_id] ??= [];
      slot = positions.find(p => p.id === -1);
      if (!slot) positions.push(slot = { id: -1, label: 'No assigned slot', width_mm: null, benches: [] });
    }
    if (!slot) continue;
    const equipment: MappingEquipment[] = [];
    const rack = (bench as typeof bench & { rack?: BenchRackPosition | null }).rack ?? null;
    slot.benches.push({ id: bench.id, name: bench.name || bench.sku, visual_model_id: bench.visual_model_id ?? null, surfaces: bench.surfaces, rack, equipment });
    devices.set(bench.id, equipment);
  }
  for (const device of data.equipment) devices.get(device.bench_id ?? -1)?.push(device);
  return result;
}

/** Units placed directly at each station (in a cabinet, on a shelf, in a rack with no rack unit), by station id. */
export function storedEquipment(data: Partial<ResourceMappingData>): Record<number, MappingEquipment[]> {
  const result: Record<number, MappingEquipment[]> = {};
  if (!Array.isArray(data.equipment)) return result;
  for (const unit of data.equipment) {
    // Absent from older APIs, which send only the count.
    const stationId = unit.station_placement?.station_id;
    if (stationId != null) (result[stationId] ??= []).push(unit);
  }
  return result;
}
