import type { RackStatus } from "./config/rackThresholds";

/** View model for a placed rack — consumed by all dashboard UI components. */
export interface RackData {
  id: number;
  name: string;
  temperature: number | null;
  humidity: number | null;
  powerUsage: number | null;
  status: RackStatus;
  position: [number, number, number] | null;
  slotCode: string | null;
  manufacturer: string | null;
  model: string | null;
}

export interface SlotAnchor {
  id: number;
  rowIndex: number;
  colIndex: number;
  slotCode: string;
  position: [number, number, number];
  blocked?: boolean;
  occupiedRackId: number | null;
}

/** Rack status counts used by TopBar alert badges. */
export interface NotificationCounts {
  ok: number;
  warning: number;
  critical: number;
  unknown: number;
}

/** Props for the RackBox 3-D component. */
export interface RackBoxProps {
  rack: RackData;
  model: import("./models/catalog").Cabinet | typeof import("./models/catalog").original;
  selected: boolean;
  labelLayer: React.RefObject<HTMLDivElement | null>;
  onSelect: (id: number) => void;
  slots: SlotAnchor[];
  isEditMode: boolean;
  isDeleteMode: boolean;
  onMove: (id: number, pos: [number, number, number]) => void;
  onDragStateChange?: (id: number, dragging: boolean) => void;
  onNearestSlotChange?: (slotCode: string | null) => void;
}

/** Props for the floating action button group. */
export interface FabProps {
  isEditMode: boolean;
  isDeleteMode: boolean;
  unplacedCount: number;
  onAdd: () => void;
  onToggleEdit: () => void;
  onToggleDelete: () => void;
  onSave: () => void;
}
