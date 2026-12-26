/** Which symbol a unit gets. Decoration only: the kind is always written next to it. */
export type DeviceSymbol =
  | 'debugger' | 'supply' | 'scope' | 'ecu' | 'laptop' | 'server' | 'workstation' | 'display' | 'network' | 'camera' | 'sensor'
  | 'accessory' | 'instrument' | 'furniture' | 'laboratory' | 'mechanical' | 'other';

/** Kinds are named by the lab, so the name is only searched for words that are common for bench devices. */
const BY_NAME: readonly (readonly [RegExp, DeviceSymbol])[] = [
  [/debug|probe|jtag|flasher|programmer/i, 'debugger'],
  [/suppl(y|ies)|\bpsu\b|battery|charger/i, 'supply'],
  [/oscillo|\bscope\b|logic analy/i, 'scope'],
  [/\becus?\b|control unit|controller/i, 'ecu'],
  [/laptop|notebook/i, 'laptop'],
  [/server/i, 'server'],
  [/workstation|\bpcs?\b|computer|desktop/i, 'workstation'],
  [/monitor|display|screen/i, 'display'],
  [/switch|router|\bhub\b|gateway|interface/i, 'network'],
  [/camera/i, 'camera'],
  [/radar|lidar|sensor/i, 'sensor'],
];
/** By the stable key of the equipment category, when the name says nothing. */
const BY_CATEGORY: Record<string, DeviceSymbol> = {
  computing: 'workstation',
  display: 'display',
  debugging: 'debugger',
  networking: 'network',
  power: 'supply',
  accessory: 'accessory',
  sample: 'ecu',
  furniture: 'furniture',
  instrument: 'instrument',
  laboratory: 'laboratory',
  mechanical: 'mechanical',
};

export function deviceSymbol(kindName: string | null | undefined, categoryKey: string | null): DeviceSymbol {
  const found = kindName ? BY_NAME.find(([pattern]) => pattern.test(kindName)) : undefined;
  return found?.[1] ?? (categoryKey ? BY_CATEGORY[categoryKey] : undefined) ?? 'other';
}
