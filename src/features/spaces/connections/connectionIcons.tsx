import type { ReactNode } from 'react';
import { Armchair, Binary, Bluetooth, Cable, Camera, EthernetPort, Gauge, Laptop, Microscope, Monitor, Package, Plug, Radar, RadioTower, Server, Wifi, Wrench, type LucideIcon } from 'lucide-react';
import type { LabsNamedReferenceRead } from '@/shared/api/generated/api';
import { cn } from '@/shared/lib/utils';
import { useCategoryKeyById } from '../mapping/hooks/useCategoryKeyById';
import { resolveCategoryKey } from '../mapping/utils/categoryKey';
import { connectionTone } from './connectionText';
import { deviceSymbol, type DeviceSymbol } from './deviceKind';
import styles from './Connections.module.css';

/** Drawn like the Lucide icons: a 24 px grid and the same line weight. */
function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth="var(--lm-icon-stroke)"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}
const dots = (points: readonly (readonly [number, number])[], radius = 1) =>
  points.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={radius} fill="currentColor" stroke="none" />);
const lucide = (Icon: LucideIcon) => <Icon size="1em" aria-hidden focusable={false} />;

const DEVICES: Record<DeviceSymbol, ReactNode> = {
  // A probe box with its ribbon cable and the header that plugs into the target.
  debugger: <Glyph><rect x="2" y="6" width="11" height="12" rx="2" /><path d="M13 9.5h4.5M13 12h4.5M13 14.5h4.5M5.5 14.5h4" /><rect x="17.5" y="7" width="4.5" height="10" rx="1" />{dots([[6.2, 9.8]], 1.2)}</Glyph>,
  // A bench supply: display, knob, plus and minus terminals.
  supply: <Glyph><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M5.5 8h7v3.5h-7zM5.5 16h3M7 14.5v3M12 16h3" /><circle cx="17.5" cy="9.75" r="1.75" /></Glyph>,
  scope: <Glyph><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M5 12c1.1-4.5 2.6-4.5 4 0s2.9 4.5 4 0" />{dots([[18, 8.5], [18, 12], [18, 15.5]], 1.2)}</Glyph>,
  // A control unit: housing, label and the connector with its pins.
  ecu: <Glyph><rect x="2.5" y="3.5" width="19" height="11" rx="2" /><path d="M6.5 7.5h7M6.5 10.5h4M6 14.5V18h12v-3.5M9 18v2.5M12 18v2.5M15 18v2.5" />{dots([[17.5, 7.8]], 1.2)}</Glyph>,
  workstation: <Glyph><rect x="2" y="5" width="12.5" height="9.5" rx="1.5" /><path d="M8.25 14.5V19M5 19h6.5" /><rect x="17" y="4" width="5" height="15" rx="1.2" />{dots([[19.5, 7.5]], 1)}</Glyph>,
  laptop: lucide(Laptop),
  server: lucide(Server),
  display: lucide(Monitor),
  // A small box with a row of ports.
  network: <Glyph><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M5.5 15v-3h3v3zM10.5 15v-3h3v3zM15.5 15v-3h3v3z" />{dots([[6, 9], [9, 9]], 0.9)}</Glyph>,
  camera: lucide(Camera),
  sensor: lucide(Radar),
  accessory: lucide(Cable),
  instrument: lucide(Gauge),
  furniture: lucide(Armchair),
  laboratory: lucide(Microscope),
  mechanical: lucide(Wrench),
  other: lucide(Package),
};

/** Connectors as they look from the front, or the signal where there is no typical connector. */
const CONNECTORS: Record<string, ReactNode> = {
  power: <Glyph><rect x="2" y="6.5" width="20" height="11" rx="2.5" /><path d="M5.5 12h4M7.5 10v4M14.5 12h4" /></Glyph>,
  ac_power: lucide(Plug),
  // A loose wire with a bare end on each side.
  wire: <Glyph><path d="M4.5 16.5c5 0 4.5-9 7.5-9s2.5 9 7.5 9" />{dots([[3.5, 16.5], [20.5, 16.5]], 1.8)}</Glyph>,
  ground: <Glyph><path d="M12 3v9M4 12h16M7 16h10M10 20h4" /></Glyph>,
  usb: <Glyph><rect x="2" y="7.5" width="20" height="9" rx="4.5" /><path d="M7.5 12h9" /></Glyph>,
  debug: <Glyph><path d="M4 7h5.5v-1.5h5V7H20a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 20 17H4a1.5 1.5 0 0 1-1.5-1.5v-7A1.5 1.5 0 0 1 4 7z" />{dots([6, 9, 12, 15, 18].flatMap((x) => [[x, 10.4], [x, 13.7]] as const))}</Glyph>,
  can: <Glyph><path d="M4.2 7h15.6a2 2 0 0 1 1.9 2.5l-1.4 5.8a2.2 2.2 0 0 1-2.1 1.7H5.8a2.2 2.2 0 0 1-2.1-1.7L2.3 9.5A2 2 0 0 1 4.2 7z" />{dots([[6, 10.3], [9, 10.3], [12, 10.3], [15, 10.3], [18, 10.3], [7.5, 13.7], [10.5, 13.7], [13.5, 13.7], [16.5, 13.7]])}</Glyph>,
  // One wire with everything on it.
  lin: <Glyph><path d="M2 12h20M6 12V8.5M12 12v3.5M18 12V8.5" /><circle cx="6" cy="6.5" r="2" /><circle cx="12" cy="17.5" r="2" /><circle cx="18" cy="6.5" r="2" /></Glyph>,
  // Two channels, for a node that must not lose the bus.
  flexray: <Glyph><path d="M2 8h20M2 16h20M7.5 8v8M16.5 8v8" />{dots([[7.5, 8], [16.5, 8], [7.5, 16], [16.5, 16]], 1.8)}</Glyph>,
  ethernet: lucide(EthernetPort),
  // One twisted pair.
  ethernet_t1: <Glyph><path d="M2 12c2.2-6 4.5-6 6.7 0s4.4 6 6.6 0 4.5-6 6.7 0" /><path d="M2 12c2.2 6 4.5 6 6.7 0s4.4-6 6.6 0 4.5 6 6.7 0" /></Glyph>,
  // Light that leaves the end of a fiber.
  fiber: <Glyph><path d="M2 9h9v6H2M15 12h6.5M14.5 8.5l5-3.5M14.5 15.5l5 3.5" /></Glyph>,
  video: <Glyph><path d="M3.5 7h17A1.5 1.5 0 0 1 22 8.5v4L18.5 17h-13L2 12.5v-4A1.5 1.5 0 0 1 3.5 7zM6.5 11h11" /></Glyph>,
  // A camera at the end of its cable.
  camera_link: <Glyph><rect x="2" y="6" width="13" height="12" rx="2" /><circle cx="8.5" cy="12" r="2.75" /><path d="M15 12h7" /></Glyph>,
  serial: <Glyph><path d="M2 16h3.5V8H9v8h3V8h5.5v8H22" /></Glyph>,
  wifi: lucide(Wifi),
  bluetooth: lucide(Bluetooth),
  digital_io: lucide(Binary),
  trigger: <Glyph><path d="M2.5 18.5H11v-13h10.5M7.5 12.5 11 9l3.5 3.5" /></Glyph>,
  rf: lucide(RadioTower),
  measurement: <Glyph><circle cx="12" cy="12" r="6.5" /><path d="M5.5 12H2.5M21.5 12h-3" />{dots([[12, 12]], 2)}</Glyph>,
  other: lucide(Cable),
};

/** Decoration: the type is always written next to it. */
export const ConnectionTypeIcon = ({ type }: { type: string }) => <>{CONNECTORS[type] ?? CONNECTORS.other}</>;

/** The type's connector on a tile in the colour of its family. */
export function ConnectionTypeTile({ type, muted = false }: { type: string; muted?: boolean }) {
  return (
    <span className={cn(styles.tile, styles[muted ? 'other' : connectionTone(type)])} aria-hidden="true">
      <ConnectionTypeIcon type={type} />
    </span>
  );
}

interface DeviceTileProps { kind?: LabsNamedReferenceRead | null; category?: LabsNamedReferenceRead | null }
/** A symbol of the device, in neutral colours: hues belong to the connections. */
export function DeviceTile({ kind, category }: DeviceTileProps) {
  const keyById = useCategoryKeyById();
  return <span className={cn(styles.tile, styles.device)} aria-hidden="true">{DEVICES[deviceSymbol(kind?.name, resolveCategoryKey(category, keyById))]}</span>;
}
