import { type CameraPreset, type CameraProjection } from "../scene/CameraRig";
import { Layers, Search } from "lucide-react";
import type { IRoom } from "@/features/spaces/room/types";
import type { RoomView } from "../../hooks/useRoomView";
import type { FloorSpec, SlotAnchor } from "../../types";
import type { RoomRollup } from "../../utils/dcimMetrics";
import type { TourStation } from "../../utils/roomTour";

/** View switch and search above the 3D room. */
export function RoomSceneHeader({
  view,
  currentRoom,
  placedStations,
  slotAnchors,
  floor,
  rollup,
  touring,
  scenePreset,
  setTour,
  isEditMode,
  loading,
  exitTour,
  galleryOpen,
  setGalleryOpen,
  runSearch,
  search,
  setSearch,
  setSearchModalOpen,
  roomPanelOpen,
  setRoomPanelOpen,
  planActive,
  matchedIds,
  sceneProjection,
}: {
  view: RoomView;
  currentRoom: IRoom;
  placedStations: TourStation[];
  slotAnchors: SlotAnchor[];
  floor: FloorSpec;
  rollup: RoomRollup;
  touring: boolean;
  scenePreset: CameraPreset;
  setTour: (tour: { roomId: number; stationId: number | null } | null) => void;
  isEditMode: boolean;
  loading: boolean;
  exitTour: () => void;
  galleryOpen: boolean;
  setGalleryOpen: (open: boolean) => void;
  runSearch: (text: string) => Promise<void>;
  search: string;
  setSearch: (text: string) => void;
  setSearchModalOpen: (open: boolean) => void;
  roomPanelOpen: boolean;
  setRoomPanelOpen: (open: boolean) => void;
  planActive: boolean;
  matchedIds: Set<number> | null;
  sceneProjection: CameraProjection;
}) {
  const {
    setPreset,
    setFocusSelected,
    setProjection,
    quality,
  } = view;
  return (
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
            title="Open multi-rack elevation wall (all racks front & rear)"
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
          onClick={() => setRoomPanelOpen(!roomPanelOpen)}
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
  );
}
