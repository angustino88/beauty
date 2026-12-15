import { findModel, unitCount, type Cabinet, type Panel } from './catalog.ts'
import { labDevices, type LabDevice } from './embedded.ts'

interface RackDevice {
  id: Panel
  name: string
  units: number
  depth: number
  accent: string
}

// Depth and pitch use the cabinet renderer's local units.
export const rackDevices: RackDevice[] = [
  { id: 'server', name: 'Rack server', units: 2, depth: .91, accent: '#50c8ff' },
  { id: 'gpu', name: 'GPU accelerator', units: 4, depth: 1.21, accent: '#b3ed47' },
  { id: 'node', name: 'Microserver cluster', units: 4, depth: .72, accent: '#65efc6' },
  { id: 'switch', name: 'Ethernet switch', units: 1, depth: .52, accent: '#44e0ce' },
  { id: 'optic', name: 'Optical router', units: 2, depth: .63, accent: '#3cb2ff' },
  { id: 'flash', name: 'NVMe shelf', units: 3, depth: .85, accent: '#c790ff' },
  { id: 'disk', name: 'Disk enclosure', units: 4, depth: 1.03, accent: '#ffb354' },
  { id: 'rectifier', name: 'Rectifier module', units: 4, depth: .66, accent: '#39dbea' },
  { id: 'battery', name: 'Battery module', units: 4, depth: .88, accent: '#ff865b' },
  { id: 'scope', name: 'Signal analyzer', units: 5, depth: .57, accent: '#6dff99' },
]

export type Device = RackDevice | LabDevice
export const devices: Device[] = [...rackDevices, ...labDevices]

export const rackIds = ['compute', 'edge', 'gpu', 'storage', 'network', 'hpc', 'flash', 'archive', 'kvm', 'blade']
export const supportsRack = (model: Cabinet) => rackIds.includes(model.id)
export const deviceById = (id: string) => devices.find(d => d.id === id)
export type Mount = { unit: number, id: string }
export const endUnit = (m: Mount) => m.unit + deviceById(m.id)!.units - 1
export const atUnit = (layout: Mount[], unit: number) => layout.find(m => m.unit <= unit && unit <= endUnit(m))
export const fitsDepth = (rack: Cabinet, device: Device) => device.depth <= rack.depth - .19

export function canMount(rack: Cabinet, layout: Mount[], mount: Mount) {
  const device = deviceById(mount.id)
  return supportsRack(rack) && !!device && fitsDepth(rack, device)
    && Number.isInteger(mount.unit) && mount.unit >= 1 && endUnit(mount) <= unitCount(rack)
    && layout.every(m => endUnit(mount) < m.unit || mount.unit > endUnit(m))
}

export function validLayout(rack: Cabinet, value: unknown): value is Mount[] {
  return supportsRack(rack) && Array.isArray(value) && value.length <= unitCount(rack)
    && value.every((m, i) => m && canMount(rack, value.slice(0, i), m))
}

// Starter layouts leave room for additions. The original fully populated presets stay available.
export function starterLayout(rack: Cabinet) {
  const capacity = unitCount(rack)
  const layout: Mount[] = []
  const primary: Record<string, string> = {
    network: 'optic', gpu: 'gpu', hpc: 'node', storage: 'disk', archive: 'disk', flash: 'flash',
  }
  const main = primary[rack.id] ?? 'server'
  for (const [unit, id] of [[capacity, 'switch'], [capacity-1, 'switch'], [capacity-3, 'optic'],
    [capacity-7, main], [capacity-11, main], [1, 'battery'], [5, 'rectifier'], [9, 'flash']] as const) {
    if (canMount(rack, layout, { unit, id })) layout.push({ unit, id })
  }
  return layout
}

export type RackDraft = { rack: Cabinet, layout: Mount[] }

// Only accept supported frames and validated placements from an imported GLB.
export function readRackDraft(extras: unknown): RackDraft | undefined {
  if (!extras || typeof extras !== 'object' || !('rackLayout' in extras)) return
  const data = extras.rackLayout
  if (!data || typeof data !== 'object' || !('frame' in data) || !('mounts' in data)) return
  const rack = typeof data.frame === 'string' && findModel(data.frame)
  if (rack && validLayout(rack, data.mounts)) {
    return { rack, layout: data.mounts.map(({ id, unit }) => ({ id, unit })) }
  }
}
