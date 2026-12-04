import type { ResourceMappingData, MappingEquipment } from '@/shared/api/generated/api';

export interface BenchSurfaceSpec {
  level: number;
  name: string;
  width_mm: number;
  depth_mm: number;
  height_mm: number;
  origin_x_mm: number;
  origin_y_mm: number;
  source: string;
}

export interface BenchEquipmentLayout {
  x_mm: number;
  y_mm: number;
  level: number;
  rotation_deg: number;
}

export interface MappedBenchEquipment extends MappingEquipment {
  footprint_mm?: { width: number; depth: number };
  bench_assignment: (NonNullable<MappingEquipment['bench_assignment']> & {
    layout?: BenchEquipmentLayout | null;
  }) | null;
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
    layout_version?: number;
    surfaces?: BenchSurfaceSpec[];
    equipment: MappedBenchEquipment[];
  }[];
}

export function stationContents(data: Partial<ResourceMappingData>) {
  if (!Array.isArray(data.station_slots) || !Array.isArray(data.benches) || !Array.isArray(data.equipment)) return undefined;
  const result: Record<number, StationPosition[]> = {};
  const slots = new Map<number, StationPosition>();
  for (const slot of [...data.station_slots].sort((a, b) => a.position_index - b.position_index)) {
    const position: StationPosition = {
      id: slot.id,
      label: [slot.slot_code, slot.label].filter(Boolean).join(' · '),
      width_mm: slot.width_mm ?? null,
      benches: [],
    };
    slots.set(slot.id, position);
    (result[slot.station_id] ??= []).push(position);
  }
  const devices = new Map<number, MappedBenchEquipment[]>();
  for (const bench of data.benches) {
    let slot = slots.get(bench.station_slot_id ?? -1);
    if (!slot && bench.setup_location_id != null) {
      const positions = (result[bench.setup_location_id] ??= []);
      slot = positions.find((p) => p.id === -1);
      if (!slot) positions.push((slot = { id: -1, label: 'No assigned slot', width_mm: null, benches: [] }));
    }
    if (!slot) continue;
    const equipment: MappedBenchEquipment[] = [];
    const rawBench = bench as typeof bench & { surfaces?: BenchSurfaceSpec[]; layout_version?: number };
    slot.benches.push({
      id: bench.id,
      name: bench.name || bench.sku,
      visual_model_id: bench.visual_model_id ?? null,
      layout_version: rawBench.layout_version,
      surfaces: rawBench.surfaces,
      equipment,
    });
    devices.set(bench.id, equipment);
  }
  for (const device of data.equipment) {
    devices.get(device.bench_id ?? -1)?.push(device as MappedBenchEquipment);
  }
  return result;
}
