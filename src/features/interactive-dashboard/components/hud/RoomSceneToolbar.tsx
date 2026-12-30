import { type CameraPreset, type CameraProjection } from "../scene/CameraRig";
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
  RotateCcw,
  Ruler,
  Scan,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Thermometer,
  Trash2,
  Wind,
  Zap,
} from "lucide-react";
import { type MeasurementSegment } from "../scene/MeasurementLayer";
import { RoomTour } from "./RoomTour";
import { roomFloorplanSvg } from "../../utils/floorplanSvg";
import { OVERLAY_LABELS } from "../../utils/overlays";
import { useDashboard } from "../../hooks/useDashboard";
import type { SidebarTab, FloorSpec } from "../../types";
import type { RefObject } from "react";
import type { IRoom } from "@/features/spaces/room/types";
import type { RoomDcimTopology } from "../../api/dcimTopologyApi";
import type { RoomView } from "../../hooks/useRoomView";
import type { TourStation } from "../../utils/roomTour";

/** Camera, overlay and layer tools above the 3D room. */
export function RoomSceneToolbar({
  view,
  setTour,
  scenePreset,
  sceneProjection,
  showContainment,
  tourButton,
  touring,
  exitTour,
  currentRoom,
  isEditMode,
  loading,
  placedStations,
  measurements,
  clearMeasurements,
  floor,
  topology,
  roomPlan,
  handleSnapshot,
  tourStation,
  tourIndex,
  stepTour,
  setSidebarTab,
  selectStation,
}: {
  view: RoomView;
  setTour: (tour: { roomId: number; stationId: number | null } | null) => void;
  scenePreset: CameraPreset;
  sceneProjection: CameraProjection;
  showContainment: boolean;
  tourButton: RefObject<HTMLButtonElement | null>;
  touring: boolean;
  exitTour: () => void;
  currentRoom: IRoom;
  isEditMode: boolean;
  loading: boolean;
  placedStations: TourStation[];
  measurements: MeasurementSegment[];
  clearMeasurements: () => void;
  floor: FloorSpec;
  topology: RoomDcimTopology | null;
  roomPlan: ReturnType<typeof useDashboard>['roomPlan'];
  handleSnapshot: () => void;
  tourStation: TourStation | null;
  tourIndex: number;
  stepTour: (direction: 1 | -1) => void;
  setSidebarTab: (tab: SidebarTab) => void;
  selectStation: (stationId: number) => void;
}) {
  const {
    setPreset,
    setFocusSelected,
    setProjection,
    setCameraReset,
    overlay,
    setOverlay,
    setShowPowerCables,
    showPowerCables,
    setLayers,
    setShowAirflow,
    showAirflow,
    setShowLabels,
    showLabels,
    setShowMiniMap,
    showMiniMap,
    setMoreTools,
    moreTools,
    setMeasureMode,
    measureMode,
    setShowVolumetricThermal,
    showVolumetricThermal,
    setXrayMode,
    xrayMode,
    setPlenumXray,
    plenumXray,
    setShowClearanceZones,
    showClearanceZones,
    setColorMode,
    colorMode,
    setThermalPalette,
    thermalPalette,
    changeQuality,
    quality,
    setShowShortcuts,
    showShortcuts,
  } = view;
  return (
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
          title="Switch orthographic / perspective camera (P)"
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
          title="Show or hide every label in the room: stations, findings, infrastructure and the floor ruler (L). Pinned labels and alarms stay. Where labels would cover each other the less important one waits until you zoom in or point at it."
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
          title="Switch between classic and colorblind-safe Viridis thermal ramp"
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
              roomName: currentRoom?.name ?? "Lab room",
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
  );
}
