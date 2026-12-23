import { ModelLibraryProvider } from "../models/ModelLibraryProvider";
import { mergeModelSources } from "../models/resolve";
import { Canvas } from "@react-three/fiber";
import { OrthographicCamera, PerformanceMonitor, PerspectiveCamera } from "@react-three/drei";
import {
  CameraRig,
  type CameraPreset,
  type CameraProjection,
} from "./scene/CameraRig";
import {
  AlertTriangle,
  Box,
  Cable,
  Camera,
  CircleOff,
  Compass,
  Download,
  Droplets,
  Eye,
  Flame,
  Gauge,
  HelpCircle,
  Layers,
  Map as MapIcon,
  PanelRightOpen,
  RotateCcw,
  Ruler,
  Scan,
  Search,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Thermometer,
  Trash2,
  Wind,
  Zap,
} from "lucide-react";
import { SceneEffects, SceneLighting, type RenderQuality } from "./scene/SceneEffects";
import { HeatmapLayer } from "./scene/HeatmapLayer";
import { AirflowLayer } from "./scene/AirflowLayer";
import { InfrastructureLayer } from "./scene/InfrastructureLayer";
import { CableTracingLayer } from "./scene/CableTracingLayer";
import { ContainmentLayer } from "./scene/ContainmentLayer";
import { VolumetricThermalLayer } from "./scene/VolumetricThermalLayer";
import { MeasurementLayer, type MeasurementSegment } from "./scene/MeasurementLayer";
import { RackElevationGallery } from "./scene/RackElevationGallery";
import { GlobalAssetSearch, type AssetSearchResult } from "./hud/GlobalAssetSearch";
import { MiniMap } from "./hud/MiniMap";
import { RoomTour } from "./hud/RoomTour";
import { roomFloorplanSvg } from "../utils/floorplanSvg";
import { roomTourStops, WALK_FOV_DEG } from "../utils/roomTour";
import {
  HEAT_STOPS,
  OVERLAY_LABELS,
  VIRIDIS_STOPS,
  formatMetric,
  normalise,
  overlayDomain,
  overlayValue,
  type Overlay,
  type ThermalPalette,
} from "../utils/overlays";
import {
  computeRoomRollup,
  deriveStationAlerts,
  hasCapacityRequirement,
  matchCapacityPlan,
  type CapacityRequirement,
} from "../utils/dcimMetrics";
import { displayedPue, isCoolingKind, simulateDcimState, traceTopologyCircuit } from "../utils/dcimSimulation";
import { feedNodeIds, fitRanks, hiddenNodeKinds } from "../utils/roomInsight";
import { parseTileLabel, tileColumnLabel, tileRowLabel } from "../utils/floorTiles";
import { localDateIso, slotExclusion } from "../utils/slotGrid";
import { RoomPanel, type FailedFeed, type RoomLayers } from "./panel/RoomPanel";
import { TileGridLayer } from "./scene/TileGridLayer";
import { FloorTileKindsLayer, RoomWallsLayer } from "./scene/RoomGeometryLayer";
import { RoomWallEditor } from "./panel/RoomWallEditor";
import { FindingMarkers } from "./scene/FindingMarkers";
import { FloorRuler, FloorZones } from "./scene/FloorZones";
import {
  STATUS_COLORS,
  TYPE_COLORS,
  TYPE_LABELS,
} from "../utils/stationVisual";
import "../dcim.css";
import { Activity, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useNavigate } from "react-router-dom";
import { confirmAction, notify } from "@/shared/notifications";
import { resolveDcimFrameloop } from "../utils/dcimFrameloop";
import { RoomFloor } from "./scene/RoomFloor";
import { useDashboard } from "../hooks/useDashboard";
import { useFloorFinish } from "../hooks/useFloorFinish";
import { useEditMode } from "../hooks/useEditMode";
import { useRoomReplay } from "../hooks/useRoomReplay";
import { ReplayBar } from "./panel/ReplayBar";
import { StationBox } from "./scene/StationBox";
import { SlotGridOverlay } from "./scene/SlotGridOverlay";
import { skipToken } from "@reduxjs/toolkit/query";
import { useGetRoomPlacementReviewQuery, useLazyGetRoomPlacementReviewQuery } from "../api/placementReviewApi";
import { SEVERITY_COLOR, previewLine } from "../utils/placementReview";
import { PERSPECTIVE_FOV_DEG } from "../utils/cameraFit";
import { TourWalker } from "./scene/TourWalker";
import { TopBar } from "./topbar/TopBar";
import { Sidebar } from "./sidebar/Sidebar";
import type { SidebarTab } from "../types";
import type { StationStatus } from "../config/stationThresholds";
import { ensureAnimations } from "../animations";
import { usePermission } from "@/features/auth/hooks/useCan";
import { ErrorBoundary } from "@/components/errors/ErrorBoundary";
import { reportClientError } from "@/shared/lib/telemetry";

const INITIAL_PLAN: CapacityRequirement = {
  requiredU: 0,
  requiredPowerW: 0,
  requiredWeightKg: 0,
  requiredBenches: 0,
  face: "front",
};

export function Screen() {
  ensureAnimations();
  const navigate = useNavigate();
  const canEditLayout = usePermission("lab_operations.manage");
  const [wallEditorOpen, setWallEditorOpen] = useState(false);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const threeSnapshotRef = useRef<{
    gl: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.Camera;
  } | null>(null);
  const [webglContextLost, setWebglContextLost] = useState(false);
  const {
    stations,
    loading,
    topology,
    notifications,
    moveStation,
    addStation,
    cancelAdd,
    deleteStation,
    bootstrapTopology,
    createNode,
    deleteNode,
    createLink,
    deleteLink,
    createZone,
    deleteZone,
    unplacedCount,
    rooms,
    currentRoom,
    selectRoom,
    goPrev,
    goNext,
    slotAnchors,
    floor,
    roomConditions,
    roomPlan,
    roomSlots,
    sceneRoom,
    gateway,
    roomModels,
    pinnedIds,
    togglePin,
  } = useDashboard();
  const floorFinish = useFloorFinish(currentRoom?.id);

  const {
    isEditMode,
    isDeleteMode,
    pendingDeleteIds,
    resetKey,
    handleAdd,
    handleDelete,
    handleMove,
    handleToggleEdit,
    handleSave,
    handleToggleDeleteMode,
    hasPendingMoves,
  } = useEditMode({ addStation, cancelAdd, moveStation, deleteStation });

  const visibleStations = useMemo(
    () => stations.filter((station) => !pendingDeleteIds.includes(station.id)),
    [stations, pendingDeleteIds],
  );

  const [selection, setSelection] = useState<{
    roomId: number | undefined;
    stationId: number;
  } | null>(null);
  const selectedId =
    selection?.roomId === currentRoom?.id
      ? (selection?.stationId ?? null)
      : null;

  const [nodeSelection, setNodeSelection] = useState<{
    roomId: number | undefined;
    nodeId: number;
  } | null>(null);
  const selectedNodeId =
    nodeSelection && currentRoom && nodeSelection.roomId === currentRoom.id
      ? nodeSelection.nodeId
      : null;

  const [failureState, setFailureState] = useState<{
    roomId: number | undefined;
    ids: number[];
  }>({ roomId: undefined, ids: [] });
  const failedNodeIds = useMemo(
    () => new Set(failureState.roomId === currentRoom?.id ? failureState.ids : []),
    [failureState, currentRoom?.id],
  );

  const toggleNodeFailure = useCallback(
    (nodeId: number) => {
      setFailureState((prev) => {
        const cur = prev.roomId === currentRoom?.id ? prev.ids : [];
        const next = cur.includes(nodeId) ? cur.filter((id) => id !== nodeId) : [...cur, nodeId];
        return { roomId: currentRoom?.id, ids: next };
      });
    },
    [currentRoom?.id],
  );

  // "Fail feed A/B" fails every topology node on that bus, on top of any single node failed by hand.
  const [feedFailure, setFeedFailure] = useState<{ roomId: number | undefined; feed: FailedFeed }>({
    roomId: undefined,
    feed: null,
  });
  const failedFeed = feedFailure.roomId === currentRoom?.id ? feedFailure.feed : null;
  const simulatedFailedIds = useMemo(
    () => new Set([...failedNodeIds, ...(failedFeed ? feedNodeIds(topology, failedFeed) : [])]),
    [failedNodeIds, failedFeed, topology],
  );

  const resetFailures = useCallback(() => {
    setFailureState({ roomId: currentRoom?.id, ids: [] });
    setFeedFailure({ roomId: currentRoom?.id, feed: null });
  }, [currentRoom?.id]);

  const [measureState, setMeasureState] = useState<{
    roomId: number | undefined;
    segments: MeasurementSegment[];
  }>({ roomId: undefined, segments: [] });
  const measurements = useMemo(
    () => (measureState.roomId === currentRoom?.id ? measureState.segments : []),
    [measureState, currentRoom?.id],
  );
  const addMeasurement = useCallback(
    (start: [number, number, number], end: [number, number, number]) => {
      setMeasureState((prev) => {
        const cur = prev.roomId === currentRoom?.id ? prev.segments : [];
        return {
          roomId: currentRoom?.id,
          segments: [...cur, { id: Date.now() + cur.length, start, end }],
        };
      });
    },
    [currentRoom?.id],
  );
  const clearMeasurements = useCallback(() => {
    setMeasureState({ roomId: currentRoom?.id, segments: [] });
  }, [currentRoom?.id]);

  const [preset, setPreset] = useState<CameraPreset>("isometric");
  const [projection, setProjection] = useState<CameraProjection>("ortho");
  const [cameraReset, setCameraReset] = useState(0);
  const [showLabels, setShowLabels] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [colorMode, setColorMode] = useState<"status" | "type">("status");
  // On a phone the panel covers the map, so it starts closed there.
  const [sidebarOpen, setSidebarOpen] = useState(() => !window.matchMedia("(max-width: 767px)").matches);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("inventory");
  const [statusFilter, setStatusFilter] = useState<StationStatus | null>(null);
  const [capacityPlan, setCapacityPlan] = useState<CapacityRequirement>(INITIAL_PLAN);
  const [draggingStationId, setDraggingStationId] = useState<number | null>(null);
  const [nearestSlotCode, setNearestSlotCode] = useState<string | null>(null);
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const [overlay, setOverlay] = useState<Overlay>("none");
  const [thermalPalette, setThermalPalette] = useState<ThermalPalette>("classic");
  const [xrayMode, setXrayMode] = useState(false);
  const [plenumXray, setPlenumXray] = useState(false);
  const [showClearanceZones, setShowClearanceZones] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [spotlightIds, setSpotlightIds] = useState<ReadonlySet<number> | null>(null);
  const [showAirflow, setShowAirflow] = useState(false);
  const [showPowerCables, setShowPowerCables] = useState(true);
  const [cableFilter, setCableFilter] = useState<"all" | "power" | "network" | "cooling">("all");
  const [layers, setLayers] = useState<RoomLayers>({
    walls: true,
    tiles: true,
    containment: true,
    doorsOpen: false,
    cooling: true,
    power: true,
    trays: true,
    findings: true,
    beacons: true,
  });
  const showContainment = layers.containment;
  const hasRoomWalls = floor.measured && (roomPlan?.geometry?.walls.length ?? 0) > 0;
  const hiddenKinds = useMemo(
    () => hiddenNodeKinds({ cooling: layers.cooling, power: layers.power, trays: layers.trays }),
    [layers.cooling, layers.power, layers.trays],
  );
  const [roomPanelOpen, setRoomPanelOpen] = useState(true);
  const [search, setSearch] = useState("");
  const [showVolumetricThermal, setShowVolumetricThermal] = useState(false);
  const [measureMode, setMeasureMode] = useState(false);
  const [moreTools, setMoreTools] = useState(false);
  const [showMiniMap, setShowMiniMap] = useState(true);
  const [showShortcuts, setShowShortcuts] = useState(false);
  // Camera follows the selected station until Fit or a view change shows the whole room again.
  const [focusSelected, setFocusSelected] = useState(false);
  const [tour, setTour] = useState<{ roomId: number; stationId: number | null } | null>(null);
  const tourButton = useRef<HTMLButtonElement>(null);
  const placedStations = useMemo(() => roomTourStops(visibleStations), [visibleStations]);
  // While a station is dragged, the server previews the placement rules for the slot it would drop into.
  const previewSlot =
    draggingStationId !== null && nearestSlotCode ? slotAnchors.find((slot) => slot.slotCode === nearestSlotCode) : undefined;
  const { currentData: dropReview } = useGetRoomPlacementReviewQuery(
    previewSlot && currentRoom && draggingStationId !== null
      ? { roomId: currentRoom.id, stationId: draggingStationId, slotId: previewSlot.id }
      : skipToken,
  );
  const dropPreview =
    previewSlot && dropReview?.preview_station_id === draggingStationId
      ? previewLine(dropReview.stations.find((station) => station.station_id === draggingStationId))
      : null;
  const touring = tour !== null && tour.roomId === currentRoom?.id && !isEditMode && placedStations.length > 0;
  const tourIndex = touring ? placedStations.findIndex(station => station.id === tour.stationId) + 1 : 0;
  const tourStation = tourIndex ? placedStations[tourIndex - 1] : null;
  const scenePreset = touring ? "isometric" : preset;
  const sceneProjection = touring ? "perspective" : projection;
  const sceneSelection = touring ? tourStation?.id ?? null : selectedId;

  const exitTour = useCallback(() => {
    setTour(null);
    tourButton.current?.focus();
  }, []);
  function stepTour(direction: -1 | 1) {
    if (!touring) return;
    const next = Math.max(0, Math.min(placedStations.length, tourIndex + direction));
    setTour({ roomId: tour.roomId, stationId: placedStations[next - 1]?.id ?? null });
  }
  const selectStation = useCallback(
    (stationId: number) => {
      setTour(null);
      setNodeSelection(null);
      setSelection({ roomId: currentRoom?.id, stationId });
      setFocusSelected(true);
      setSidebarOpen(true);
    },
    [currentRoom?.id],
  );
  const selectNode = useCallback(
    (nodeId: number | null) => {
      if (nodeId == null) {
        setNodeSelection(null);
        return;
      }
      setSelection(null);
      setFocusSelected(false);
      setNodeSelection({ roomId: currentRoom?.id, nodeId });
      setSidebarOpen(true);
      const node = topology?.nodes.find((n) => n.id === nodeId);
      setSidebarTab((cur) => {
        if (cur === "power" || cur === "thermal") return cur;
        return node && isCoolingKind(node.kind.value) ? "thermal" : "power";
      });
    },
    [currentRoom?.id, topology],
  );
  // An explicit Effects choice is kept; without one, effects start on and switch off if frames drop.
  const [qualityChoice, setQualityChoice] = useState<RenderQuality | null>(() => {
    try {
      const stored = localStorage.getItem("dcim:quality");
      return stored === "high" || stored === "standard" ? stored : null;
    } catch {
      return null;
    }
  });
  const [slowDevice, setSlowDevice] = useState(false);
  const quality: RenderQuality = qualityChoice ?? (slowDevice ? "standard" : "high");
  const changeQuality = (next: RenderQuality) => {
    setQualityChoice(next);
    try {
      localStorage.setItem("dcim:quality", next);
    } catch {
      // Preference only; ignore storage failures.
    }
  };

  const selectedStation = visibleStations.find((station) => station.id === selectedId) ?? null;
  const focus = focusSelected && selectedStation?.position ? selectedStation.position : null;
  const roomReplay = useRoomReplay(currentRoom?.id, overlay, visibleStations);
  const heatStations = roomReplay.stations;
  const domain = overlayDomain(heatStations, overlay);
  const overlayReadings = heatStations.filter((station) => overlayValue(station, overlay) != null).length;
  const floorSize = Math.max(floor.floorWidth, floor.floorDepth) + 2;

  const rollup = useMemo(() => computeRoomRollup(visibleStations), [visibleStations]);
  const simulation = useMemo(
    () => simulateDcimState(topology, visibleStations, simulatedFailedIds, floor),
    [topology, visibleStations, simulatedFailedIds, floor],
  );
  const sceneModels = useMemo(
    () => mergeModelSources(roomModels, topology?.visual_models),
    [roomModels, topology?.visual_models],
  );
  const traceFocusKey =
    selectedNodeId != null
      ? `node:${selectedNodeId}`
      : selectedId != null
        ? `station:${selectedId}`
        : null;
  const circuitTrace = useMemo(
    () => traceTopologyCircuit(traceFocusKey, topology?.links ?? []),
    [traceFocusKey, topology?.links],
  );

  const planActive = sidebarTab === "planner" && hasCapacityRequirement(capacityPlan) && !isEditMode;
  // Reserved, blocked and retired slots are never offered by find space; the reason names the holder.
  const [today] = useState(() => localDateIso(new Date()));
  const excludedSlotCodes = useMemo(
    () =>
      new Map(
        slotAnchors.flatMap((slot) => {
          const reason = slotExclusion(slot, today);
          return reason ? [[slot.slotCode, reason] as const] : [];
        }),
      ),
    [slotAnchors, today],
  );
  const planMatches = useMemo(
    () => (planActive ? matchCapacityPlan(visibleStations, capacityPlan, excludedSlotCodes) : null),
    [planActive, visibleStations, capacityPlan, excludedSlotCodes],
  );
  const matchedIds = useMemo(
    () => (planMatches ? new Set(planMatches.filter((m) => m.fits).map((m) => m.station.id)) : null),
    [planMatches],
  );
  const planRanks = useMemo(() => (planMatches ? fitRanks(planMatches) : null), [planMatches]);
  const pue = displayedPue(topology?.power_summary, simulation);
  const alerts = useMemo(() => deriveStationAlerts(visibleStations), [visibleStations]);
  // The whole room's placement review, for the finding markers and the tile search.
  const { currentData: roomReview } = useGetRoomPlacementReviewQuery(
    currentRoom && draggingStationId === null && !isEditMode ? { roomId: currentRoom.id } : skipToken,
  );

  const [loadPlacementReview] = useLazyGetRoomPlacementReviewQuery();
  const searchVersion = useRef(0);
  const searchRoomId = currentRoom?.id;
  useEffect(() => () => {
    searchVersion.current += 1;
  }, [searchRoomId, isEditMode]);

  async function runSearch(text: string) {
    const version = ++searchVersion.current;
    const query = text.trim().toLowerCase();
    if (!query) return;
    const byName = visibleStations.find(
      (station) => station.name.toLowerCase().includes(query) || station.slotCode?.toLowerCase() === query,
    );
    const tile = parseTileLabel(query);
    const tileName = tile ? `${tileColumnLabel(tile.column)}${tileRowLabel(tile.row)}` : null;
    let review = roomReview;
    if (!byName && tileName && !review && searchRoomId !== undefined) {
      try {
        review = await loadPlacementReview({ roomId: searchRoomId }, true).unwrap();
      } catch {
        if (version === searchVersion.current) notify.info("Could not load floor tile locations. Try again.");
        return;
      }
      if (version !== searchVersion.current) return;
    }
    const byTile = tileName ? review?.stations.find((station) => station.grid_location === tileName) : undefined;
    const id = byName?.id ?? byTile?.station_id;
    if (id != null) {
      setSidebarTab("inventory");
      selectStation(id);
    } else {
      notify.info(tileName ? `No station stands on tile ${tileName}` : `No station matches "${text.trim()}"`);
    }
  }

  // Keyboard shortcuts for fast DCIM navigation (ignored while typing in form inputs).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey ||
          document.querySelector("dialog[open]")) return;
      const key = event.key.toLowerCase();
      if (key === "1") {
        setTour(null);
        setPreset("isometric");
        setFocusSelected(false);
      } else if (key === "2") {
        setTour(null);
        setPreset("top");
        setFocusSelected(false);
      } else if (key === "3") {
        setTour(null);
        setPreset("front");
        setFocusSelected(false);
      } else if (key === "4") {
        setTour(null);
        setPreset("rear");
        setFocusSelected(false);
      } else if (key === "p") {
        setTour(null);
        setProjection(sceneProjection === "ortho" ? "perspective" : "ortho");
      } else if (key === "f") {
        setTour(null);
        setFocusSelected(false);
        setCameraReset((k) => k + 1);
      } else if (key === "l") {
        setShowLabels((v) => !v);
      } else if (key === "x") {
        setXrayMode((v) => !v);
      } else if (key === "a" && !touring) {
        setShowAirflow((v) => !v);
      } else if (key === "c") {
        setShowPowerCables((v) => !v);
      } else if (key === "z") {
        setLayers((cur) => ({ ...cur, containment: !cur.containment }));
      } else if (key === "v") {
        setShowVolumetricThermal((v) => !v);
      } else if (key === "r") {
        setMeasureMode((v) => !v);
      } else if (key === "m") {
        setShowMiniMap((v) => !v);
      } else if (key === "?") {
        setShowShortcuts((v) => !v);
      } else if (key === "escape") {
        if (touring) {
          exitTour();
          return;
        }
        setShowShortcuts(false);
        setTour(null);
        setFocusSelected(false);
        setMeasureMode(false);
        setSelection(null);
        setNodeSelection(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [exitTour, sceneProjection, touring]);

  const handleSnapshot = () => {
    const ctx = threeSnapshotRef.current;
    const canvas = ctx?.gl.domElement ?? canvasHostRef.current?.querySelector("canvas");
    if (!canvas) return;
    try {
      if (ctx) {
        ctx.gl.render(ctx.scene, ctx.camera);
      }
      const url = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      const slug = (currentRoom?.name ?? "dcim-room").toLowerCase().replace(/[^a-z0-9]+/g, "-");
      link.download = `${slug}-3d-${new Date().toISOString().slice(0, 10)}.png`;
      link.href = url;
      link.click();
      notify.success("Floorplan snapshot saved");
    } catch {
      notify.error("Unable to export 3D snapshot");
    }
  };

  // Live room conditions win over the room record's own values: the server scene (operators) first,
  // then the layout's telemetry conditions.
  const roomTemp = sceneRoom?.temperature ?? roomConditions?.temperature_c ?? currentRoom?.temperature ?? null;
  const roomHumidity = sceneRoom?.humidity ?? roomConditions?.humidity_percent ?? currentRoom?.humidity ?? null;
  const roomPower =
    sceneRoom?.powerKw ??
    (roomConditions?.power_w != null ? roomConditions.power_w / 1000 : (currentRoom?.power_usage ?? null));
  const isLive = Boolean(roomConditions?.observed_at || rollup.liveStationCount > 0);

  const clearEditState = useCallback(() => {
    setNearestSlotCode(null);
    setDraggingStationId(null);
  }, []);

  const handleFilterStatus = (status: StationStatus) => {
    setTour(null);
    setSidebarOpen(true);
    setSelection(null);
    setFocusSelected(false);
    if (status === "critical" || status === "warning") {
      setSidebarTab("alerts");
    } else {
      setSidebarTab("inventory");
      setStatusFilter((cur) => (cur === status ? null : status));
    }
  };

  const handleToggleEditGuard = () => {
    if (!isEditMode) {
      const rows = Number(currentRoom?.rows ?? 0);
      const cols = Number(currentRoom?.cols ?? 0);
      if (
        !Number.isFinite(rows) ||
        !Number.isFinite(cols) ||
        rows <= 0 ||
        cols <= 0
      ) {
        notify.warning("Room grid dimensions required", {
          description:
            "Configure room rows and columns before editing the 3D layout.",
        });
        return;
      }
      setTour(null);
      handleToggleEdit();
      return;
    }

    if (hasPendingMoves) {
      setIsWarningOpen(true);
      confirmAction({
        title: "Discard unsaved layout changes?",
        description:
          "You have station moves that have not been saved. Exiting edit mode will discard them.",
        confirmText: "Discard and exit",
        cancelText: "Keep editing",
        variant: "danger",
        onConfirm: () => {
          setIsWarningOpen(false);
          clearEditState();
          handleToggleEdit();
        },
        onCancel: () => {
          setIsWarningOpen(false);
        },
      });
      return;
    }

    clearEditState();
    handleToggleEdit();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchModalOpen((v) => !v);
        return;
      }
      if (typing) return;
      if (e.key === "/") {
        e.preventDefault();
        setSearchModalOpen(true);
      } else if (e.key.toLowerCase() === "u" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        setPlenumXray((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const building = currentRoom?.location_info?.building;
  const dashboard = (
    <div
      className="dcim-dashboard"
      style={{
        width: "100vw",
        height: "100vh",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <TopBar
        stationCount={visibleStations.length}
        temperature={roomTemp}
        humidity={roomHumidity}
        powerUsage={roomPower}
        rackUnitUtilization={rollup.rackUtilization}
        isLive={isLive}
        gateway={gateway ? { name: gateway.equipment?.name ?? gateway.device_uid, connectivity: gateway.connectivity?.value ?? 'unknown' } : null}
        roomName={currentRoom?.name}
        currentRoomId={currentRoom?.id}
        rooms={rooms.map((r) => ({ id: r.id, name: r.name }))}
        onSelectRoom={roomId => { setTour(null); selectRoom(roomId); }}
        locationString={
          (currentRoom?.location_info?.location_string ||
            [building?.name, currentRoom?.location_info?.floor].filter(Boolean).join(" / ")) || undefined
        }
        buildingPath={building ? `/dashboard/map/buildings/${building.id}?room=${currentRoom?.id}` : undefined}
        notifications={notifications}
        onFilterStatus={handleFilterStatus}
        onPrev={() => { setTour(null); goPrev(); }}
        onNext={() => { setTour(null); goNext(); }}
        onBack={() => navigate(-1)}
      />

      {isWarningOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 999,
            background: "transparent",
            pointerEvents: "all",
          }}
        />
      )}

      <div
        style={{
          flex: 1,
          display: "flex",
          overflow: "hidden",
          position: "relative",
        }}
      >
        {loading && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "rgba(0,0,0,0.4)",
              color: "white",
              fontSize: "1.2rem",
              zIndex: 30,
            }}
          >
            Loading stations…
          </div>
        )}

        {wallEditorOpen && currentRoom && (
          <RoomWallEditor
            roomId={currentRoom.id}
            roomName={roomPlan?.name ?? currentRoom.name}
            widthM={roomPlan?.width_m}
            lengthM={roomPlan?.length_m}
            geometry={roomPlan?.geometry}
            slots={roomSlots}
            onClose={() => setWallEditorOpen(false)}
          />
        )}
        {roomPanelOpen && !touring && !isEditMode && (
          <RoomPanel
            onEditWalls={canEditLayout && roomPlan ? () => setWallEditorOpen(true) : undefined}
            floorFinish={floorFinish.key}
            onFloorFinish={floorFinish.choose}
            roomName={currentRoom?.name}
            roomPlan={roomPlan}
            floorMeasured={floor.measured}
            rollup={rollup}
            topology={topology}
            stations={visibleStations}
            simulation={simulation}
            pue={pue}
            alerts={alerts}
            layers={layers}
            onLayersChange={setLayers}
            failedFeed={failedFeed}
            onFailFeed={(feed) => setFeedFailure({ roomId: currentRoom?.id, feed })}
            onSelectStation={(id) => {
              setSidebarTab("inventory");
              selectStation(id);
            }}
          />
        )}

        <div className={touring ? "dcim-map is-touring" : "dcim-map"} ref={canvasHostRef}>
          <div className="dcim-map-overlay">
          <div className="dcim-map-header">
            <div>
              <h1 title={currentRoom?.name ?? undefined}>{currentRoom?.name ?? "Room overview"}</h1>
              <p>
                {placedStations.length} placed {placedStations.length === 1 ? "station" : "stations"} ·{" "}
                {slotAnchors.filter(slot => slot.slotType === "station" && slot.status === "usable" && slot.occupiedStationId === null).length} open slots
                {floor.measured || floor.sized
                  ? ` · ${floor.floorWidth.toFixed(1)} × ${floor.floorDepth.toFixed(1)} m`
                  : " · size not recorded"}
                {rollup.totalRackUnits > 0
                  ? ` · ${rollup.freeRackUnits}U free of ${rollup.totalRackUnits}U`
                  : ""}
              </p>
            </div>
            <div className="dcim-view-bar">
              <div className="dcim-view-tabs" role="group" aria-label="View">
                <button
                  type="button"
                  aria-pressed={!touring && scenePreset !== "top"}
                  onClick={() => {
                    setTour(null);
                    setPreset("isometric");
                    setFocusSelected(false);
                  }}
                >
                  3D
                </button>
                <button
                  type="button"
                  aria-pressed={!touring && scenePreset === "top"}
                  onClick={() => {
                    setTour(null);
                    setPreset("top");
                    setProjection("ortho");
                    setFocusSelected(false);
                  }}
                >
                  Plan
                </button>
                <button
                  type="button"
                  aria-pressed={touring}
                  disabled={isEditMode || loading || !currentRoom || !placedStations.length}
                  title="Walk the room at eye height, station by station"
                  onClick={() => {
                    if (touring) exitTour();
                    else if (currentRoom) setTour({ roomId: currentRoom.id, stationId: null });
                  }}
                >
                  Aisle walk
                </button>
                <button
                  type="button"
                  aria-pressed={galleryOpen}
                  disabled={!placedStations.some((s) => Boolean(s.capacity?.rack_units))}
                  title="Open Multi-Rack Elevation Wall (all racks front & rear)"
                  onClick={() => setGalleryOpen(true)}
                >
                  Elevations
                </button>
              </div>
              <form
                className="dcim-search"
                role="search"
                onSubmit={(event) => {
                  event.preventDefault();
                  void runSearch(search);
                }}
              >
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search stations, slots, tiles (AE04)…"
                  aria-label="Search stations, slots and floor tiles"
                />
              </form>
              <button
                type="button"
                className="dcim-panel-toggle"
                onClick={() => setSearchModalOpen(true)}
                title="Global asset & device search (Ctrl+K or /)"
              >
                <Search size={14} /> Find
              </button>
              <button
                type="button"
                className="dcim-panel-toggle"
                aria-pressed={roomPanelOpen}
                onClick={() => setRoomPanelOpen((open) => !open)}
                title="Show or hide the layers and capacity panel"
              >
                <Layers size={14} /> Panel
              </button>
            </div>
            <div className="dcim-header-badges">
              {planActive && matchedIds && (
                <span className="dcim-schematic is-planner">
                  Planner: {matchedIds.size} fit
                </span>
              )}
              <span className="dcim-schematic is-mode">
                {sceneProjection === "perspective" ? "Perspective" : "Orthographic"} ·{" "}
                {quality === "high" ? "Enhanced" : "Standard"}
              </span>
            </div>
          </div>

          <div
            className="dcim-map-toolbar"
            role="toolbar"
            aria-label="Map controls"
          >
            <div>
              {(["isometric", "top", "front", "rear"] as const).map((view) => (
                <button
                  key={view}
                  onClick={() => {
                    setTour(null);
                    setPreset(view);
                    setFocusSelected(false);
                  }}
                  aria-pressed={scenePreset === view}
                >
                  {view === "isometric" ? <Box size={14} /> : <Scan size={14} />}
                  {view === "isometric"
                    ? "3D"
                    : view === "top"
                      ? "Top"
                      : view === "front"
                        ? "Front"
                        : "Rear"}
                </button>
              ))}
              <button
                onClick={() => {
                  setTour(null);
                  setProjection(sceneProjection === "ortho" ? "perspective" : "ortho");
                }}
                aria-pressed={sceneProjection === "perspective"}
                title="Switch Orthographic / Perspective camera (P)"
              >
                <Compass size={14} />
                {sceneProjection === "perspective" ? "Persp" : "Ortho"}
              </button>
              <button
                onClick={() => {
                  setTour(null);
                  setFocusSelected(false);
                  setCameraReset((key) => key + 1);
                }}
                title="Fit room (F)"
              >
                <RotateCcw size={14} />
                Fit
              </button>
            </div>

            <div role="radiogroup" aria-label="Data overlay">
              {(["none", "temperature", "humidity", "power", "capacity"] as const).map((value) => (
                <button
                  key={value}
                  role="radio"
                  aria-checked={overlay === value}
                  aria-pressed={overlay === value}
                  onClick={() => setOverlay(value)}
                  title={OVERLAY_LABELS[value]}
                >
                  {value === "none" ? (
                    <CircleOff size={14} />
                  ) : value === "temperature" ? (
                    <Thermometer size={14} />
                  ) : value === "humidity" ? (
                    <Droplets size={14} />
                  ) : value === "power" ? (
                    <Zap size={14} />
                  ) : (
                    <Gauge size={14} />
                  )}
                  {value === "none"
                    ? "None"
                    : value === "temperature"
                      ? "Heat"
                      : value === "humidity"
                        ? "RH%"
                        : value === "power"
                          ? "Power"
                          : "Capacity"}
                </button>
              ))}
            </div>

            <div>
              <button
                onClick={() => setShowPowerCables((v) => !v)}
                aria-pressed={showPowerCables}
                title="3D power chain, overhead busways, UPS/PDU & structured cabling (C)"
              >
                <Cable size={14} />
                Power/Cables
              </button>
              <button
                onClick={() => setLayers((cur) => ({ ...cur, containment: !cur.containment }))}
                aria-pressed={showContainment}
                title="3D hot/cold aisle containment enclosures & perforated tiles (Z)"
              >
                <Snowflake size={14} />
                Containment
              </button>
              <button
                onClick={() => setShowAirflow((v) => !v)}
                aria-pressed={showAirflow}
                title="3D cold intake / hot exhaust airflow (A)"
              >
                <Wind size={14} />
                Airflow
              </button>
              <button
                onClick={() => setShowLabels((value) => !value)}
                aria-pressed={showLabels}
                title="Show or hide every label in the room: stations, findings, infrastructure and the floor ruler (L). Pinned labels and alarms stay."
              >
                <Eye size={14} />
                Labels
              </button>
              <button
                onClick={() => setShowMiniMap((v) => !v)}
                aria-pressed={showMiniMap}
                title="Toggle 2D floorplan mini-map (M)"
              >
                <MapIcon size={14} />
                Map
              </button>
              <button
                ref={tourButton}
                onClick={() => {
                  if (touring) exitTour();
                  else if (currentRoom) setTour({ roomId: currentRoom.id, stationId: null });
                }}
                aria-pressed={touring}
                aria-controls={touring ? "dcim-room-tour" : undefined}
                disabled={isEditMode || loading || !currentRoom || !placedStations.length}
              >
                <Compass size={14} />
                Room tour
              </button>
              <button
                onClick={() => setMoreTools((open) => !open)}
                aria-expanded={moreTools}
                aria-controls="dcim-more-tools"
              >
                <SlidersHorizontal size={14} />
                {moreTools ? "Fewer tools" : "More tools"}
              </button>
            </div>

            <div id="dcim-more-tools" hidden={!moreTools}>
              <button
                onClick={() => setMeasureMode((v) => !v)}
                aria-pressed={measureMode}
                disabled={isEditMode}
                title="3D laser tape measure on floor (R)"
              >
                <Ruler size={14} />
                Ruler
              </button>
              {measurements.length > 0 && (
                <button
                  onClick={clearMeasurements}
                  title="Clear pinned 3D laser measurements"
                  aria-label="Clear measurements"
                >
                  <Trash2 size={13} />
                </button>
              )}
              <button
                onClick={() => setShowVolumetricThermal((v) => !v)}
                aria-pressed={showVolumetricThermal}
                title="3D height-stratified volumetric thermal plumes (V)"
              >
                <Flame size={14} />
                3D Plumes
              </button>
              <button
                onClick={() => setXrayMode((v) => !v)}
                aria-pressed={xrayMode}
                title="Analytical thermal/capacity X-Ray shells (X)"
              >
                <Layers size={14} />
                X-Ray
              </button>
              <button
                onClick={() => setPlenumXray((v) => !v)}
                aria-pressed={plenumXray}
                title="Underfloor plenum X-ray / lift-tile view (U)"
              >
                <Layers size={14} />
                Plenum
              </button>
              <button
                onClick={() => setShowClearanceZones((v) => !v)}
                aria-pressed={showClearanceZones}
                title="Show NEC 110.26 914×762 mm electrical working-space clearances"
              >
                <AlertTriangle size={14} />
                NEC
              </button>
              <button
                onClick={() =>
                  setColorMode((mode) =>
                    mode === "status" ? "type" : "status",
                  )
                }
                title="Toggle color coding"
              >
                Color: {colorMode}
              </button>
              <button
                onClick={() => setThermalPalette((p) => (p === "classic" ? "viridis" : "classic"))}
                aria-pressed={thermalPalette === "viridis"}
                title="Switch between Classic and Colorblind-safe Viridis thermal ramp"
              >
                {thermalPalette === "viridis" ? "Viridis" : "Classic"}
              </button>
              <button
                onClick={() => changeQuality(quality === "high" ? "standard" : "high")}
                aria-pressed={quality === "high"}
                title="Ambient occlusion, glow and anti-aliasing"
              >
                <Sparkles size={14} />
                FX
              </button>
              <button
                onClick={() => {
                  const svg = roomFloorplanSvg({
                    roomName: currentRoom?.name ?? "Lab Room",
                    floor,
                    stations: placedStations,
                    zones: topology?.containment_zones ?? [],
                    nodes: topology?.nodes ?? [],
                    tileMm: roomPlan?.floor_tiles?.tile_mm ?? 600,
                  });
                  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `${(currentRoom?.name ?? "room").replace(/[^\w.-]+/g, "_")}-floorplan.svg`;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                }}
                title="Export scaled engineering room floorplan SVG"
              >
                <Download size={14} />
                SVG
              </button>
              <button
                onClick={handleSnapshot}
                title="Export 3D floorplan PNG snapshot"
              >
                <Camera size={14} />
                PNG
              </button>
              <button
                onClick={() => setShowShortcuts((v) => !v)}
                aria-pressed={showShortcuts}
                title="Keyboard shortcuts (?)"
                aria-label="Keyboard shortcuts"
              >
                <HelpCircle size={14} />
              </button>
            </div>
            {touring && (
              <RoomTour station={tourStation} index={tourIndex} count={placedStations.length}
                onStep={stepTour} onInspect={stationId => {
                  setSidebarTab("inventory");
                  selectStation(stationId);
                }} onExit={exitTour} />
            )}
          </div>

          {simulation.hasActiveFailures && (
            <div className="dcim-sim-banner" role="status" aria-live="polite">
              <AlertTriangle size={15} />
              <strong>What-If Fault Simulation</strong>
              <span>
                {simulatedFailedIds.size} failed · {simulation.blackoutStationIds.length} blackout ·{" "}
                {simulation.overloadedNodeIds.length} overloaded ·{" "}
                {simulation.failoverStationIds.length} on 2N failover ·{" "}
                {simulation.thermalExcursionStationIds.length} ASHRAE excursion
              </span>
              <button type="button" onClick={resetFailures}>
                <RotateCcw size={12} /> Restore all
              </button>
            </div>
          )}
          </div>

          <ErrorBoundary variant="canvas" source="InteractiveDashboardCanvas" resetKey={currentRoom?.id ?? 0}>
          {webglContextLost && (
            <div className="dcim-map-empty" role="alert">
              WebGL rendering context lost
              <span>Graphics context interrupted. Waiting for recovery or reload the page.</span>
            </div>
          )}
          <Canvas
            frameloop={resolveDcimFrameloop({
              showAirflow: showAirflow && !isEditMode,
              showCables: showPowerCables && !isEditMode && (topology?.links.length ?? 0) > 0,
              showVolumetric: showVolumetricThermal && !isEditMode,
              touring,
              hasActiveFailures: simulation.hasActiveFailures,
              covered: inspectorOpen || galleryOpen,
            })}
            shadows={{ type: THREE.PCFSoftShadowMap }}
            dpr={[1, 2]}
            gl={{
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.05,
            }}
            onCreated={({ gl, scene, camera }) => {
              threeSnapshotRef.current = { gl, scene, camera };
              const dom = gl.domElement;
              dom.addEventListener("webglcontextlost", (event) => {
                event.preventDefault();
                setWebglContextLost(true);
                reportClientError("webgl_context_lost", "WebGL context lost in 3D dashboard", "Screen");
              });
              dom.addEventListener("webglcontextrestored", () => {
                setWebglContextLost(false);
              });
            }}
            style={{ flex: 1, height: touring ? "auto" : "100%", minHeight: 0 }}
            onPointerMissed={() => {
              if (!measureMode) setNodeSelection(null);
            }}
          >
            {sceneProjection === "ortho" ? (
              <OrthographicCamera
                makeDefault
                near={0.1}
                far={2000}
                zoom={30}
                position={[20, 20, 20]}
              />
            ) : (
              <PerspectiveCamera
                makeDefault
                fov={touring ? WALK_FOV_DEG : PERSPECTIVE_FOV_DEG}
                near={0.1}
                far={500}
                position={[14, 12, 14]}
              />
            )}
            <color attach="background" args={["#0b1523"]} />
            <fog attach="fog" args={["#0b1523", 60, 160]} />
            {qualityChoice === null && <PerformanceMonitor onDecline={() => setSlowDevice(true)} />}
            <SceneLighting floorSize={floorSize} />
            <ambientLight intensity={0.35} />
            <hemisphereLight args={["#d9efff", "#253549", 0.6]} />
            <directionalLight
              position={[8, 15, 10]}
              intensity={1.8}
              castShadow
              shadow-mapSize={[2048, 2048]}
              shadow-camera-left={-30}
              shadow-camera-right={30}
              shadow-camera-top={30}
              shadow-camera-bottom={-30}
              shadow-bias={-0.0005}
              shadow-normalBias={0.02}
            />
            {overlay !== "none" && !isEditMode && (
              <HeatmapLayer
                stations={heatStations}
                overlay={overlay}
                floor={floor}
                simulatedStations={simulation.stationsById}
                palette={thermalPalette}
              />
            )}
            {showAirflow && !isEditMode && (
              <AirflowLayer
                stations={heatStations}
                simulatedStations={simulation.stationsById}
                simulatedNodes={simulation.nodesById}
                floor={floor}
              />
            )}
            {showVolumetricThermal && !isEditMode && (
              <VolumetricThermalLayer
                stations={heatStations}
                simulatedStations={simulation.stationsById}
                floor={floor}
                palette={thermalPalette}
              />
            )}
            <RoomFloor
              floor={floor}
              shell={!hasRoomWalls}
              finish={floorFinish.finish}
              tileMm={roomPlan?.floor_tiles?.tile_mm}
              plenumXray={plenumXray}
            />
            {layers.walls && hasRoomWalls && (
              // On the walk the walls stand to the ceiling; the overview cuts them away to see over them.
              <RoomWallsLayer
                geometry={roomPlan?.geometry}
                floor={floor}
                cutawayMm={touring ? (roomPlan?.usable_height_m ?? 3) * 1000 : undefined}
              />
            )}
            {/* Own boundary: labels still loading their font never hold back the rest of the scene. */}
            <Suspense fallback={null}>
              {!isEditMode && <FloorZones slots={slotAnchors} today={today} />}
              {layers.tiles && !isEditMode && (
                <FloorTileKindsLayer tiles={roomPlan?.floor_tiles} floor={floor} showLabels={showLabels} />
              )}
              {layers.tiles && !isEditMode && (
                <TileGridLayer floor={floor} hover={!measureMode} onFloorClick={() => setNodeSelection(null)} />
              )}
              {showLabels && <FloorRuler floor={floor} slots={slotAnchors} />}
              {showContainment && !isEditMode && topology && topology.containment_zones.length > 0 && (
                <ContainmentLayer
                  zones={topology.containment_zones}
                  floor={floor}
                  doorsOpen={layers.doorsOpen}
                  showLabels={showLabels}
                />
              )}
            </Suspense>
            {showPowerCables && !isEditMode && topology && (
              <>
                <InfrastructureLayer
                  nodes={topology.nodes}
                  nodesById={simulation.nodesById}
                  floor={floor}
                  selectedNodeId={selectedNodeId}
                  tracedNodeIds={circuitTrace.nodeIds}
                  showLabels={showLabels}
                  onSelectNode={(id) => selectNode(id)}
                  hiddenKinds={hiddenKinds}
                  showClearanceZones={showClearanceZones}
                />
                <CableTracingLayer
                  links={topology.links}
                  linksById={simulation.linksById}
                  tracedLinkIds={circuitTrace.linkIds}
                  filterType={cableFilter}
                />
              </>
            )}
            {!isEditMode && (
              <MeasurementLayer
                active={measureMode}
                floor={floor}
                segments={measurements}
                onAddSegment={addMeasurement}
              />
            )}
            <SlotGridOverlay
              slots={slotAnchors}
              isEditMode={isEditMode}
              isDragging={draggingStationId !== null}
              nearestSlotCode={nearestSlotCode}
              nearestColor={dropPreview ? SEVERITY_COLOR[dropPreview.severity] : undefined}
              draggingStationId={draggingStationId}
              stations={visibleStations}
            />
            <Suspense fallback={null}>
              {placedStations.map((station) => {
                const simStation = simulation.stationsById[station.id];
                const replayStation = heatStations.find((s) => s.id === station.id) ?? station;
                const spotlightDimmed = spotlightIds != null && !spotlightIds.has(station.id);
                return (
                  <StationBox
                    key={`${station.id}-${resetKey}-${isEditMode ? "edit" : "view"}`}
                    station={station}
                    selected={sceneSelection === station.id}
                    onSelect={selectStation}
                    showLabels={showLabels}
                    colorMode={colorMode}
                    slots={slotAnchors}
                    isEditMode={isEditMode}
                    isDeleteMode={isDeleteMode}
                    onMove={handleMove}
                    onDelete={handleDelete}
                    onDragStateChange={(id, dragging) => {
                      setDraggingStationId(dragging ? id : null);
                      if (!dragging) setNearestSlotCode(null);
                    }}
                    onNearestSlotChange={setNearestSlotCode}
                    pinned={pinnedIds.includes(station.id)}
                    onTogglePin={togglePin}
                    overlayLevel={(() => {
                      // During a What-If cooling failure or 24h replay, show that value.
                      const simulated = overlay === "temperature" ? simStation?.simulatedTempC : null;
                      const value = simulated ?? overlayValue(replayStation, overlay);
                      return value == null || isEditMode ? null : normalise(value, domain);
                    })()}
                    xrayMode={xrayMode}
                    showBeacon={layers.beacons}
                    planRank={planRanks?.get(station.id) ?? null}
                    planMatch={
                      matchedIds
                        ? matchedIds.has(station.id)
                          ? "match"
                          : "excluded"
                        : null
                    }
                    dimmed={spotlightDimmed || (!touring && sceneSelection !== station.id && focus !== null)}
                    failoverState={simStation?.failoverState}
                    simulatedDeltaC={simStation?.deltaTempC}
                    traced={circuitTrace.stationIds.has(station.id)}
                  />
                );
              })}
            </Suspense>
            {layers.findings && showLabels && !isEditMode && !touring && (
              <FindingMarkers review={roomReview} stations={placedStations} onSelect={selectStation} />
            )}
            {touring ? (
              <TourWalker stop={tourStation} stations={placedStations} geometry={roomPlan?.geometry} floor={floor} />
            ) : (
              <CameraRig
                floor={floor}
                preset={scenePreset}
                projection={sceneProjection}
                resetKey={`${currentRoom?.id}-${cameraReset}`}
                enabled={draggingStationId === null}
                focus={isEditMode ? null : focus}
              />
            )}
            <SceneEffects quality={quality} />
          </Canvas>
          </ErrorBoundary>

          {dropPreview && (
            <div
              className="dcim-drop-preview"
              role="status"
              style={{ borderColor: SEVERITY_COLOR[dropPreview.severity] }}
            >
              {dropPreview.text}
            </div>
          )}

          {showMiniMap && !isEditMode && placedStations.length > 0 && (
            <MiniMap
              floor={floor}
              slots={slotAnchors}
              stations={heatStations.filter((s) => s.position)}
              selectedId={sceneSelection}
              colorMode={colorMode}
              overlay={overlay}
              matchedIds={matchedIds}
              onSelect={selectStation}
            />
          )}

          {!touring && (
            <div className="dcim-camera-bar" role="group" aria-label="Camera">
              {(["isometric", "top", "front"] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  aria-pressed={scenePreset === view && !xrayMode}
                  onClick={() => {
                    setTour(null);
                    setPreset(view);
                    setXrayMode(false);
                    setFocusSelected(false);
                  }}
                >
                  {view === "isometric" ? "Isometric" : view === "top" ? "Top" : "Front"}
                </button>
              ))}
              <button type="button" aria-pressed={xrayMode} onClick={() => setXrayMode((value) => !value)}>
                X-ray
              </button>
            </div>
          )}

          {showShortcuts && (
            <div className="dcim-shortcuts-popover" role="dialog" aria-label="Keyboard shortcuts">
              <div className="dcim-shortcuts-head">
                <strong>DCIM Shortcuts</strong>
                <button type="button" aria-label="Close keyboard shortcuts" onClick={() => setShowShortcuts(false)}>✕</button>
              </div>
              <ul>
                <li><kbd>1</kbd>–<kbd>4</kbd> <span>3D / Top / Front / Rear view</span></li>
                <li><kbd>P</kbd> <span>Orthographic / Perspective</span></li>
                <li><kbd>F</kbd> <span>Fit full room</span></li>
                <li><kbd>C</kbd> <span>Toggle 3D power & cables</span></li>
                <li><kbd>Z</kbd> <span>Toggle hot/cold containment</span></li>
                <li><kbd>V</kbd> <span>Toggle 3D volumetric thermal plumes</span></li>
                <li><kbd>X</kbd> <span>Toggle analytical X-Ray</span></li>
                <li><kbd>U</kbd> <span>Toggle underfloor plenum X-Ray</span></li>
                <li><kbd>A</kbd> <span>Toggle 3D thermal airflow</span></li>
                <li><kbd>R</kbd> <span>Toggle 3D laser tape measure</span></li>
                <li><kbd>L</kbd> <span>Toggle station labels</span></li>
                <li><kbd>M</kbd> <span>Toggle 2D mini-map</span></li>
                <li><kbd>/</kbd> · <kbd>Ctrl+K</kbd> <span>Global asset &amp; device search</span></li>
                <li><kbd>Esc</kbd> <span>Exit tour / clear selection / exit ruler</span></li>
              </ul>
            </div>
          )}

          {!loading && placedStations.length === 0 && (
            <div className="dcim-map-empty">
              No stations placed
              <span>
                {unplacedCount
                  ? "Use Edit layout to place stations in this room."
                  : "Assign stations to this room to build its 3D layout."}
              </span>
            </div>
          )}

          <div className="dcim-map-footer">
            {overlay !== "none" && (
              <div className="dcim-heat-legend is-floating" aria-label={`${OVERLAY_LABELS[overlay]} scale`}>
                <strong>{OVERLAY_LABELS[overlay]}</strong>
                {overlay === "temperature" ? <small>ASHRAE recommended 18–27 °C</small> : null}
                <ReplayBar replay={roomReplay} />
                {overlayReadings ? (
                  <>
                    <span>{formatMetric(domain[0], overlay)}</span>
                    <i style={{ background: `linear-gradient(90deg, ${(thermalPalette === "viridis" ? VIRIDIS_STOPS : HEAT_STOPS).join(", ")})` }} />
                    <span>{formatMetric(domain[1], overlay)}</span>
                    <small>
                      {overlayReadings} of {visibleStations.length} stations{" "}
                      {overlay === "capacity" ? "with rated capacity" : "reporting"}
                    </small>
                  </>
                ) : (
                  <small>
                    {overlay === "capacity"
                      ? "No station in this room has a rated power, weight, rack-unit or bench capacity yet."
                      : `No ${OVERLAY_LABELS[overlay].toLowerCase()} telemetry for this room yet.`}
                  </small>
                )}
              </div>
            )}
            <div className="dcim-legend">
              {Object.entries(
                colorMode === "status" ? STATUS_COLORS : TYPE_COLORS,
              ).map(([key, color]) => (
                <span key={key}>
                  <i style={{ background: color }} />
                  {colorMode === "type"
                    ? TYPE_LABELS[key as keyof typeof TYPE_LABELS]
                    : key === "unknown"
                      ? "No / partial data"
                      : key}
                </span>
              ))}
            </div>
            {/* Mouse and keyboard hints: no use on a phone. */}
            <span className={isEditMode || measureMode || touring ? undefined : "dcim-shortcut-hint"}>
              {isEditMode
                ? "Drag to an available slot · Save to apply"
                : measureMode
                  ? "Laser tape active · Click any two floor points to measure (50 mm snap) · Press R or Esc to exit"
                  : touring
                    ? "Drag to look around · W A S D or arrow keys to walk · Q E to turn · Esc to leave the walk"
                    : "Drag to orbit · Scroll to zoom · Click rack or node to trace & inspect · Press ? for shortcuts"}
            </span>
          </div>
        </div>

        {!sidebarOpen && !touring && (
          <button
            onClick={() => setSidebarOpen(true)}
            title="Show sidebar"
            aria-label="Show sidebar"
            style={{
              position: "absolute",
              top: "10px",
              right: "10px",
              zIndex: 20,
              width: "28px",
              height: "28px",
              // The scene is dark in both themes.
              background: "#0f1c2e",
              border: "1px solid #2b3c53",
              borderRadius: "8px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#e2ecf7",
            }}
          >
            <PanelRightOpen size={17} />
          </button>
        )}

        <Activity mode={sidebarOpen && !touring ? "visible" : "hidden"}>
          <Sidebar
            onInspectorOpenChange={setInspectorOpen}
            roomId={currentRoom?.id}
            floor={floor}
            stations={visibleStations}
            selectedId={selectedId}
            selectedNodeId={selectedNodeId}
            onSelect={selectStation}
            onSelectNode={selectNode}
            onClose={() => setSidebarOpen(false)}
            onClearSelection={() => {
              setTour(null);
              setSelection(null);
              setNodeSelection(null);
              setFocusSelected(false);
            }}
            onFocus={(id) => {
              setTour(null);
              setNodeSelection(null);
              setSelection({ roomId: currentRoom?.id, stationId: id });
              setFocusSelected(true);
            }}
            pinnedIds={pinnedIds}
            onTogglePin={togglePin}
            activeTab={sidebarTab}
            onTabChange={setSidebarTab}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            capacityPlan={capacityPlan}
            onCapacityPlanChange={setCapacityPlan}
            excludedSlotCodes={excludedSlotCodes}
            topology={topology}
            simulation={simulation}
            failedNodeIds={simulatedFailedIds}
            onToggleNodeFailure={toggleNodeFailure}
            onResetFailures={resetFailures}
            onBootstrapTopology={bootstrapTopology}
            onCreateNode={createNode}
            onDeleteNode={deleteNode}
            onCreateLink={createLink}
            onDeleteLink={deleteLink}
            onCreateZone={createZone}
            onDeleteZone={deleteZone}
            cableFilter={cableFilter}
            onCableFilterChange={setCableFilter}
            isEditMode={isEditMode}
            canEdit={canEditLayout}
            isDeleteMode={isDeleteMode}
            unplacedCount={unplacedCount}
            onAdd={handleAdd}
            onToggleEdit={handleToggleEditGuard}
            onToggleDelete={handleToggleDeleteMode}
            onSave={() => {
              clearEditState();
              handleSave();
            }}
          />
        </Activity>
      </div>
      {galleryOpen && (
        <RackElevationGallery
          roomName={currentRoom?.name ?? "Lab Room"}
          stations={placedStations}
          onOpenRack={(stationId) => {
            setGalleryOpen(false);
            selectStation(stationId);
          }}
          onClose={() => setGalleryOpen(false)}
        />
      )}
      <GlobalAssetSearch
        open={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        stations={visibleStations}
        nodes={topology?.nodes ?? []}
        onHighlightStations={setSpotlightIds}
        onPick={(result: AssetSearchResult) => {
          if (result.nodeId != null) {
            selectNode(result.nodeId);
          } else if (result.stationId != null) {
            selectStation(result.stationId);
          }
        }}
      />
    </div>
  );
  return <ModelLibraryProvider roomModels={sceneModels}>{dashboard}</ModelLibraryProvider>;
}
