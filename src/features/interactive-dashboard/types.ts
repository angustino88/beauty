import type { StationStatus } from "./config/stationThresholds";

/** View model for a placed station — consumed by all dashboard UI components. */
export interface StationData {
  id: number;
  name: string;
  temperature: number | null;
  humidity: number | null;
  powerUsage: number | null;
  status: StationStatus;
  position: [number, number, number] | null;
  slotCode: string | null;
  manufacturer: string | null;
  model: string | null;
  stationTypeId?: number | null;
  /** Library model this station shows (its own or its station type's). */
  visualModelId?: number | null;
  stationType: string | null;
  slots?: import('../spaces/room/stationContents').StationPosition[];
  modelKind: 'rack' | 'table' | 'cabinet' | 'shelf' | 'generic';
  dimensions: [number, number, number];
  rotation: number;
  benchCount: number | null;
  benchCapacity: number | null;
  /** Rated capacity and installed load (power, weight, rack units). */
  capacity?: import('../spaces/room/types').IDashboardStationCapacity;
  /** Rack-mounted equipment, bottom unit first. */
  rackItems?: import('../spaces/room/types').IDashboardRackItem[];
  /** When the newest live reading was taken, and how many channels report. */
  conditionsAt?: string | null;
  sensorCount?: number;
}

export interface SlotAnchor {
  id: number;
  rowIndex: number;
  colIndex: number;
  slotCode: string;
  position: [number, number, number];
  occupiedStationId: number | null;
  /** Footprint on the floor in scene units (metres on a measured plan). */
  size: [number, number];
  /** Rotation about the vertical axis, radians. */
  rotation: number;
  /** station, storage, aisle, safety, utility or reserved. */
  slotType: string;
  /** usable, blocked or retired. */
  status: string;
}

/** Floor size, and whether positions are measured (metres) or laid out on the row/column grid. */
export interface FloorSpec {
  measured: boolean;
  floorWidth: number;
  floorDepth: number;
  rows: number;
  cols: number;
}

/** Station status counts used by TopBar alert badges. */
export interface NotificationCounts {
  unknown: number;
  ok: number;
  warning: number;
  critical: number;
}

/** Props for the StationBox 3-D component. */
export interface StationBoxProps {
  station: StationData;
  slots: SlotAnchor[];
  isEditMode: boolean;
  isDeleteMode: boolean;
  onMove: (id: number, pos: [number, number, number]) => void;
  onDelete: (id: number) => void;
  onDragStateChange?: (id: number, dragging: boolean) => void;
  onNearestSlotChange?: (slotCode: string | null) => void;
  selected: boolean;
  showLabels: boolean;
  colorMode: 'status' | 'type';
  onSelect: (id: number) => void;
  pinned: boolean;
  onTogglePin: (id: number) => void;
  /** Metric shown as a column beside the station, as a 0–1 level; null hides it. */
  overlayLevel?: number | null;
  /** Analytical X-Ray thermal/capacity shell overlay. */
  xrayMode?: boolean;
  /** What-If capacity planner highlight state. */
  planMatch?: 'match' | 'excluded' | null;
  /** Another station is focused: fade this one back. */
  dimmed?: boolean;
}

export type SidebarTab = 'inventory' | 'planner' | 'alerts';

/** Props for the Sidebar panel. */
export interface SidebarProps {
  stations: StationData[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  onClose: () => void;
  /** Return from a station's details to the list. */
  onClearSelection?: () => void;
  /** Fly the camera to a station. */
  onFocus?: (id: number) => void;
  pinnedIds?: number[];
  onTogglePin?: (id: number) => void;
  activeTab?: SidebarTab;
  onTabChange?: (tab: SidebarTab) => void;
  statusFilter?: StationStatus | null;
  onStatusFilterChange?: (status: StationStatus | null) => void;
  capacityPlan?: import('./utils/dcimMetrics').CapacityRequirement;
  onCapacityPlanChange?: (next: import('./utils/dcimMetrics').CapacityRequirement) => void;
  isEditMode: boolean;
  canEdit?: boolean;
  isDeleteMode: boolean;
  unplacedCount: number;
  onAdd: () => void;
  onToggleEdit: () => void;
  onToggleDelete: () => void;
  onSave: () => void;
}

/** Props for the TopBar header. */
export interface TopBarProps {
  stationCount: number;
  temperature: number | null;
  humidity: number | null;
  powerUsage: number | null;
  rackUnitUtilization?: number | null;
  isLive?: boolean;
  /** The room's telemetry gateway and whether it reports (operators only). */
  gateway?: { name: string; connectivity: 'online' | 'stale' | 'offline' | 'unknown' } | null;
  roomName?: string;
  currentRoomId?: number;
  rooms?: Array<{ id: number; name: string }>;
  onSelectRoom?: (roomId: number) => void;
  locationString?: string;
  notifications: NotificationCounts;
  onFilterStatus?: (status: StationStatus) => void;
  onPrev?: () => void;
  onNext?: () => void;
  onBack?: () => void;
}

/** Props for the StationLabel HTML overlay card. */
export interface StationLabelProps {
  name: string;
  temperature: number | null;
  humidity: number | null;
  powerUsage: number | null;
  status: StationStatus;
  pinned: boolean;
  onTogglePin: () => void;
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
