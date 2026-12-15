export type Panel = 'server' | 'gpu' | 'disk' | 'blade' | 'switch' | 'fiber' |
  'battery' | 'meter' | 'fan' | 'radiator' | 'pump' | 'console' | 'vent'
  | 'optic' | 'sled' | 'coldplate' | 'node' | 'flash' | 'tape' | 'drawer' | 'linecard'
  | 'patch' | 'rectifier' | 'cells' | 'transfer' | 'breaker' | 'scope' | 'gauge'
  | 'louver' | 'twinfan' | 'coil' | 'manifold' | 'plc' | 'coax' | 'clock'

type Bank = [panel: Panel, count: number, units: number]
export interface Cabinet {
  id: string
  name: string
  family: string
  finish: string
  accent: string
  depth: number
  width?: number
  banks: Bank[]
  match: RegExp
}

// The U counts describe the illustration, never the station's measured capacity.
export const cabinets: Cabinet[] = [
  { id: 'compute', name: 'Compute rack', family: 'Compute', finish: '#384351', accent: '#5fbfff', depth: 1.48,
    banks: [['switch', 2, 1], ['server', 20, 2]], match: /\b(server|compute|cpu)\b/ },
  { id: 'gpu', name: 'GPU cluster', family: 'Compute', finish: '#232c34', accent: '#b1ef55', depth: 1.62,
    banks: [['switch', 2, 1], ['gpu', 5, 8]], match: /\b(gpu|ai|accelerator)\b/ },
  { id: 'blade', name: 'Blade chassis', family: 'Compute', finish: '#b2c1cf', accent: '#30d9ed', depth: 1.44,
    banks: [['vent', 1, 2], ['blade', 4, 10]], match: /\bblades?\b/ },
  { id: 'storage', name: 'Disk array', family: 'Storage', finish: '#303a46', accent: '#f9ac45', depth: 1.5,
    banks: [['server', 2, 2], ['disk', 9, 4], ['vent', 1, 2]], match: /\b(storage|disk|nas|san|jbod)\b/ },
  { id: 'network', name: 'Core switch', family: 'Network', finish: '#36465b', accent: '#22d9b4', depth: 1.14,
    banks: [['switch', 5, 2], ['vent', 1, 2], ['switch', 5, 2], ['vent', 1, 2], ['switch', 5, 2], ['vent', 2, 4]],
    match: /\b(network|router|switch)\b/ },
  { id: 'fiber', name: 'Fiber patch', family: 'Network', finish: '#d4dce6', accent: '#ffc530', depth: 1.04,
    banks: [['fiber', 10, 4], ['vent', 1, 2]], match: /\b(fiber|fibre|patch|odf)\b/ },
  { id: 'ups', name: 'Modular UPS', family: 'Power', finish: '#424955', accent: '#40e6c5', depth: 1.32,
    banks: [['meter', 1, 8], ['battery', 8, 4], ['vent', 1, 2]], match: /\b(ups|battery)\b/ },
  { id: 'pdu', name: 'Power cabinet', family: 'Power', finish: '#e1e5e7', accent: '#ff873c', depth: 1.08,
    banks: [['meter', 1, 6], ['breaker', 3, 10], ['vent', 1, 6]], match: /\b(pdu|power|distribution)\b/ },
  { id: 'cooling', name: 'In-row cooler', family: 'Cooling', finish: '#c6d1dc', accent: '#5adbf3', depth: 1.55,
    banks: [['meter', 1, 6], ['fan', 3, 12]], match: /\b(cooling|cooler|crac|hvac)\b/ },
  { id: 'liquid', name: 'Liquid CDU', family: 'Cooling', finish: '#2c3948', accent: '#559cff', depth: 1.55,
    banks: [['radiator', 1, 20], ['meter', 1, 6], ['pump', 2, 8]], match: /\b(liquid|cdu)\b/ },
  { id: 'edge', name: 'Edge server', family: 'Compute', finish: '#4a5565', accent: '#c0a0ff', depth: 1.16,
    banks: [['switch', 2, 1], ['server', 6, 2], ['disk', 2, 4], ['vent', 1, 2]], match: /\bedge\b/ },
  { id: 'kvm', name: 'KVM console', family: 'Control', finish: '#293443', accent: '#60bcff', depth: 1.36,
    banks: [['switch', 2, 2], ['console', 1, 15], ['vent', 1, 3], ['server', 8, 2], ['disk', 1, 4]], match: /\b(kvm|console)\b/ },
  { id: 'hpc', name: 'HPC sled cluster', family: 'Compute', finish: '#bbc8d3', accent: '#34e2d8', depth: 1.62,
    banks: [['optic', 2, 2], ['sled', 6, 6], ['vent', 1, 2]], match: /\b(hpc|sled)\b/ },
  { id: 'coldplate', name: 'Cold plate compute', family: 'Compute', finish: '#253850', accent: '#70b9ff', depth: 1.52,
    banks: [['optic', 1, 2], ['coldplate', 5, 8]], match: /\bcold ?plate\b/ },
  { id: 'micro', name: 'Microserver pod', family: 'Compute', finish: '#eaebed', accent: '#b6ea4c', depth: .92, width: .9,
    banks: [['switch', 1, 2], ['node', 3, 4], ['vent', 1, 2]], match: /\bmicro ?servers?\b/ },
  { id: 'flash', name: 'NVMe flash array', family: 'Storage', finish: '#262434', accent: '#d291ff', depth: 1.3,
    banks: [['optic', 1, 2], ['flash', 12, 3], ['server', 2, 2]], match: /\b(nvme|flash|ssd)\b/ },
  { id: 'tape', name: 'Tape library', family: 'Storage', finish: '#414b56', accent: '#67ebbc', depth: 1.55, width: 1.19,
    banks: [['meter', 1, 6], ['tape', 2, 15], ['drawer', 1, 6]], match: /\b(tape|lto)\b/ },
  { id: 'archive', name: 'Archive drawers', family: 'Storage', finish: '#657183', accent: '#ffb242', depth: 1.62,
    banks: [['server', 1, 2], ['drawer', 5, 8]], match: /\barchive\b/ },
  { id: 'spine', name: 'Spine chassis', family: 'Network', finish: '#26343e', accent: '#55dcf4', depth: 1.35,
    banks: [['vent', 1, 3], ['linecard', 1, 16], ['optic', 2, 2], ['linecard', 1, 16], ['vent', 1, 3]], match: /\bspine\b/ },
  { id: 'dwdm', name: 'Optical transport', family: 'Network', finish: '#b4bdcc', accent: '#51e4d6', depth: .98,
    banks: [['optic', 4, 2], ['fiber', 1, 4], ['linecard', 1, 14], ['fiber', 1, 4], ['optic', 6, 2]], match: /\b(dwdm|optical transport)\b/ },
  { id: 'copper', name: 'Copper cross-connect', family: 'Network', finish: '#263749', accent: '#368fff', depth: .86,
    banks: [['patch', 7, 6]], match: /\b(copper|cross connect|cat6)\b/ },
  { id: 'rectifier', name: 'Telecom rectifier', family: 'Power', finish: '#cfd5d9', accent: '#52d0eb', depth: 1.16,
    banks: [['meter', 1, 6], ['rectifier', 4, 4], ['battery', 4, 5]], match: /\brectifier\b/ },
  { id: 'battery', name: 'Battery string', family: 'Power', finish: '#222b39', accent: '#82e08d', depth: 1.46,
    banks: [['cells', 6, 7]], match: /\bbattery (string|bank)\b/ },
  { id: 'transfer', name: 'Transfer switch', family: 'Power', finish: '#dddfe4', accent: '#f7ad34', depth: 1.26, width: 1.14,
    banks: [['meter', 1, 6], ['transfer', 1, 16], ['breaker', 1, 10], ['vent', 1, 4]], match: /\b(ats|transfer switch)\b/ },
  { id: 'analyzer', name: 'Power analyzer', family: 'Power', finish: '#466071', accent: '#e7d54e', depth: .91,
    banks: [['scope', 1, 10], ['gauge', 2, 5], ['breaker', 1, 10]], match: /\bpower analy[sz]er\b/ },
  { id: 'load', name: 'Load bank', family: 'Power', finish: '#a44d32', accent: '#ffb94c', depth: 1.39,
    banks: [['gauge', 1, 5], ['louver', 2, 12], ['breaker', 1, 10]], match: /\bload bank\b/ },
  { id: 'fanwall', name: 'Fan wall', family: 'Cooling', finish: '#566779', accent: '#4bdccd', depth: .85, width: 1.26,
    banks: [['twinfan', 5, 8]], match: /\bfan wall\b/ },
  { id: 'exchanger', name: 'Heat exchanger', family: 'Cooling', finish: '#e0e5ed', accent: '#008edb', depth: 1.25, width: 1.14,
    banks: [['gauge', 1, 5], ['coil', 1, 31], ['louver', 1, 6]], match: /\bheat exchanger\b/ },
  { id: 'manifold', name: 'Coolant manifold', family: 'Cooling', finish: '#303f54', accent: '#39adff', depth: .92, width: .84,
    banks: [['gauge', 1, 5], ['manifold', 1, 37]], match: /\bmanifold\b/ },
  { id: 'plc', name: 'PLC automation', family: 'Control', finish: '#b7c4c6', accent: '#5dd7a7', depth: .83,
    banks: [['meter', 1, 6], ['plc', 4, 7], ['vent', 1, 2]], match: /\b(plc|automation)\b/ },
  { id: 'scope', name: 'Instrument stack', family: 'Control', finish: '#cfdae5', accent: '#67fb9b', depth: 1.12,
    banks: [['scope', 2, 9], ['gauge', 1, 5], ['coax', 2, 3], ['vent', 1, 3]], match: /\b(instrument|oscilloscope)\b/ },
  { id: 'timing', name: 'Timing reference', family: 'Control', finish: '#354156', accent: '#ff9647', depth: .92,
    banks: [['clock', 1, 6], ['coax', 3, 3], ['optic', 1, 2], ['vent', 1, 3]], match: /\b(timing|clock|ptp)\b/ },
]

export const widthOf = (model: Cabinet) => model.width ?? 1.04
export const unitCount = (model: Pick<Cabinet, 'banks'>) => model.banks.reduce((n, [, count, units]) => n + count * units, 0)
export const heightOf = (model: Cabinet) => 0.28 + unitCount(model) * 0.06
export const findModel = (id?: string) => cabinets.find(item => item.id === id)

export function resolveModel(rack: { name: string, model: string | null }, override?: string) {
  const chosen = findModel(override)
  if (chosen) return chosen
  for (const field of [rack.model, rack.name]) {
    if (!field) continue
    const label = field.trim().toLowerCase().replace(/[_-]/g, ' ')
    const exact = cabinets.find(item => label === item.name.toLowerCase().replace(/-/g, ' '))
    if (exact) return exact
    // More specialized presets follow broad categories (e.g. NVMe before generic storage).
    const match = cabinets.findLast(item => item.match.test(label))
    if (match) return match
  }
  return cabinets[0]
}
