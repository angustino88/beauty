export type Panel = 'server' | 'gpu' | 'disk' | 'blade' | 'switch' | 'fiber' |
  'battery' | 'meter' | 'fan' | 'radiator' | 'pump' | 'console' | 'vent'

type Bank = [panel: Panel, count: number, units: number]
export interface Cabinet {
  id: string
  name: string
  family: string
  finish: string
  accent: string
  depth: number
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
    match: /\b(network|switch|router)\b/ },
  { id: 'fiber', name: 'Fiber patch', family: 'Network', finish: '#d4dce6', accent: '#ffc530', depth: 1.04,
    banks: [['fiber', 10, 4], ['vent', 1, 2]], match: /\b(fiber|fibre|patch|odf)\b/ },
  { id: 'ups', name: 'Modular UPS', family: 'Power', finish: '#424955', accent: '#40e6c5', depth: 1.32,
    banks: [['meter', 1, 8], ['battery', 8, 4], ['vent', 1, 2]], match: /\b(ups|battery)\b/ },
  { id: 'pdu', name: 'Power cabinet', family: 'Power', finish: '#e1e5e7', accent: '#ff873c', depth: 1.08,
    banks: [['meter', 1, 6], ['pump', 3, 10], ['vent', 1, 6]], match: /\b(pdu|power|distribution)\b/ },
  { id: 'cooling', name: 'In-row cooler', family: 'Cooling', finish: '#c6d1dc', accent: '#5adbf3', depth: 1.55,
    banks: [['meter', 1, 6], ['fan', 3, 12]], match: /\b(cooling|cooler|crac|hvac)\b/ },
  { id: 'liquid', name: 'Liquid CDU', family: 'Cooling', finish: '#2c3948', accent: '#559cff', depth: 1.55,
    banks: [['radiator', 1, 20], ['meter', 1, 6], ['pump', 2, 8]], match: /\b(liquid|cdu)\b/ },
  { id: 'edge', name: 'Edge server', family: 'Compute', finish: '#4a5565', accent: '#c0a0ff', depth: 1.16,
    banks: [['switch', 2, 1], ['server', 6, 2], ['disk', 2, 4], ['vent', 1, 2]], match: /\bedge\b/ },
  { id: 'kvm', name: 'KVM console', family: 'Control', finish: '#293443', accent: '#60bcff', depth: 1.36,
    banks: [['switch', 2, 2], ['console', 1, 15], ['vent', 1, 3], ['server', 8, 2], ['disk', 1, 4]], match: /\b(kvm|console)\b/ },
]

export const original = { id: 'original', name: 'Original rack', family: 'Legacy' }
export const catalog: (Cabinet | typeof original)[] = [...cabinets, original]
export const unitCount = (model: Cabinet) => model.banks.reduce((n, [, count, units]) => n + count * units, 0)
export const heightOf = (model: Cabinet) => 0.28 + unitCount(model) * 0.06
export const findModel = (id?: string) => catalog.find(item => item.id === id)

export function resolveModel(rack: { name: string, model: string | null }, override?: string) {
  const chosen = findModel(override)
  if (chosen) return chosen
  // A specific family like "GPU server" wins over the general server keyword.
  const specific = cabinets.slice(1)
  for (const field of [rack.model, rack.name]) {
    if (!field) continue
    const label = field.toLowerCase().replace(/[_-]/g, ' ')
    const match = specific.find(item => item.match.test(label))
    if (match) return match
    if (cabinets[0].match.test(label)) break
  }
  return cabinets[0]
}
