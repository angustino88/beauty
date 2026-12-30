import type { StationStatus } from "./config/stationThresholds";
import type {
  CreateDcimContainmentZonePayload,
  CreateDcimLinkPayload,
  CreateDcimNodePayload,
  RoomDcimTopology,
} from "./api/dcimTopologyApi";
import type { DcimSimulationResult, StationFailoverState } from "./utils/dcimSimulation";

export type CableFilter = 'all' | 'power' | 'network' | 'cooling';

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
  /** Measured size from the station layout, in millimetres (null when not recorded). */
  sizeMm?: import('./utils/rackGeometry').StationSizeMm;
  rotation: number;
  benchCount: number | null;
  benchCapacity: number | null;
  /** Rated capacity and installed load (power, weight, rack units). */
  capacity?: import('../spaces/room/types').IDashboardStationCapacity;
  /** Rack-mounted equipment, bottom unit first. */
  rackItems?: import('../spaces/room/types').IDashboardRackItem[];
  /** Non-rack equipment stored directly in this station (drawers, shelves, lockers). */
  storageItemsCount?: number;
  /** Those units, when the API lists them (older versions send only the count). */
  storedItems?: import('@/shared/api/generated/api').MappingEquipment[];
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
  /** Who holds the slot (team or project); empty when not reserved. */
  reservedFor?: string;
  /** Last day of the reservation (YYYY-MM-DD), or `null` when open-ended. */
  reservedUntil?: string | null;
}

/** Floor size, and whether positions are measured (metres) or laid out on the row/column grid. */
export interface FloorSpec {
  /** Every slot has plan coordinates and the room has a size: the scene is a true-scale plan. */
  measured: boolean;
  /** The room has a recorded width and length, so the floor is its real size even on a slot grid. */
  sized?: boolean;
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
  /** Draw the status light above the station (the Status beacons layer). A station with no monitoring data has none. */
  showBeacon?: boolean;
  /** What-If capacity planner highlight state. */
  planMatch?: 'match' | 'excluded' | null;
  /** Rank among the find-space matches (1 = best), shown on the label. */
  planRank?: number | null;
  /** Another station is focused: fade this one back. */
  dimmed?: boolean;
  /** What-If power failover state from the DCIM topology simulator. */
  failoverState?: StationFailoverState;
  /** Simulated temperature rise (°C) during a What-If cooling failure. */
  simulatedDeltaC?: number;
  /** Highlighted by the active power/cable circuit trace. */
  traced?: boolean;
}

export type SidebarTab = 'inventory' | 'power' | 'thermal' | 'planner' | 'alerts';

/** Props for the Sidebar panel. */
export interface SidebarProps {
  roomId?: number;
  /** Slot code → why find space skips it (reserved, blocked or retired). */
  excludedSlotCodes?: ReadonlyMap<string, string>;
  /** Told when a bench, rack or storage inspector opens or closes, so the room behind it can stop rendering. */
  onInspectorOpenChange?: (open: boolean) => void;
  floor: FloorSpec;
  stations: StationData[];
  selectedId: number | null;
  selectedNodeId?: number | null;
  onSelect: (id: number) => void;
  onSelectNode?: (nodeId: number | null) => void;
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
  topology?: RoomDcimTopology | null;
  simulation?: DcimSimulationResult;
  failedNodeIds?: ReadonlySet<number>;
  onToggleNodeFailure?: (nodeId: number) => void;
  onResetFailures?: () => void;
  onBootstrapTopology?: (replace?: boolean) => Promise<void>;
  onCreateNode?: (body: CreateDcimNodePayload) => Promise<void>;
  onDeleteNode?: (nodeId: number) => Promise<void>;
  /** Resolves to whether the cable was saved. */
  onCreateLink?: (body: CreateDcimLinkPayload) => Promise<boolean>;
  onUpdateLink?: (linkId: number, body: Partial<CreateDcimLinkPayload>) => Promise<boolean>;
  onDeleteLink?: (linkId: number) => Promise<void>;
  onCreateZone?: (body: CreateDcimContainmentZonePayload) => Promise<void>;
  onDeleteZone?: (zoneId: number) => Promise<void>;
  selectedLinkId?: number | null;
  onSelectLink?: (linkId: number | null) => void;
  onCablePreview?: (preview: CablePreview | null) => void;
  cableFilter?: CableFilter;
  onCableFilterChange?: (next: CableFilter) => void;
  isEditMode: boolean;
  canEdit?: boolean;
  isDeleteMode: boolean;
  unplacedCount: number;
  onAdd: () => void;
  onToggleEdit: () => void;
  onToggleDelete: () => void;
  onSave: () => void;
}

/** Cables drawn in the 3D view while their form is open. */
export interface CablePreview {
  /** The saved cable being edited: its old route is hidden meanwhile. */
  linkId: number | null;
  paths: [number, number, number][][];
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
  /** The room's building on the site map; links the location line to it. */
  buildingPath?: string;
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
  failoverState?: StationFailoverState;
  simulatedDeltaC?: number;
  /** Rack units used and total, shown in the pinned callout of a rack. */
  rackUnits?: { used: number; total: number } | null;
  /** Rank among the racks that fit the planner's find-space request (1 = best). */
  planRank?: number | null;
  /** Lets the pointer through: a label that is only there while the pointer is on its station. */
  passive?: boolean;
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
