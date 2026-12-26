import { HEAT_STOPS, OVERLAY_LABELS, VIRIDIS_STOPS, formatMetric } from "../../utils/overlays";
import { STATUS_COLORS, TYPE_COLORS, TYPE_LABELS } from "../../utils/stationVisual";
import { ReplayBar } from "../panel/ReplayBar";
import type { RoomReplay } from "../../hooks/useRoomReplay";
import type { RoomView } from "../../hooks/useRoomView";
import type { StationData } from "../../types";

/** Scale, status key and hints below the 3D room. */
export function RoomSceneFooter({
  view,
  roomReplay,
  overlayReadings,
  domain,
  visibleStations,
  isEditMode,
  touring,
}: {
  view: RoomView;
  roomReplay: RoomReplay;
  overlayReadings: number;
  domain: [number, number];
  visibleStations: StationData[];
  isEditMode: boolean;
  touring: boolean;
}) {
  const {
    overlay,
    thermalPalette,
    colorMode,
    measureMode,
  } = view;
  return (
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
  );
}
