import { useId } from "react";
import type { FloorSpec, StationData, SlotAnchor } from "../../types";
import { STATUS_COLORS, TYPE_COLORS, TYPE_LABELS } from "../../utils/stationVisual";
import { FLOOR_Z_OFFSET } from "../../utils/slotGrid";
import { formatMetric, OVERLAY_LABELS, heatHex, normalise, overlayDomain, overlayValue, type Overlay } from "../../utils/overlays";

interface MiniMapProps {
  floor: FloorSpec;
  slots: SlotAnchor[];
  stations: StationData[];
  selectedId: number | null;
  colorMode: "status" | "type";
  overlay: Overlay;
  matchedIds?: Set<number> | null;
  onSelect: (id: number) => void;
}

/** Interactive 2D top-down DCIM floorplan mini-map with click-to-focus. */
export function MiniMap({
  floor,
  slots,
  stations,
  selectedId,
  colorMode,
  overlay,
  matchedIds,
  onSelect,
}: MiniMapProps) {
  const hatchId = useId();
  const selected = stations.find(station => station.id === selectedId);
  const pad = 0.8;
  const vbW = floor.floorWidth + pad * 2;
  const vbH = floor.floorDepth + pad * 2;
  const minX = -floor.floorWidth / 2 - pad;
  const minZ = FLOOR_Z_OFFSET - floor.floorDepth / 2 - pad;
  const domain = overlayDomain(stations, overlay);

  return (
    <div className="dcim-minimap" aria-label="Plan view">
      <div className="dcim-minimap-head">
        <span>
          Plan view ·{" "}
          {floor.measured || floor.sized
            ? `${Number(floor.floorWidth.toFixed(1))} × ${Number(floor.floorDepth.toFixed(1))} m`
            : `${floor.rows} × ${floor.cols} slots`}
        </span>
        {/* North is the back wall (−Z in the scene, the top of this plan). */}
        <small className="dcim-minimap-north" aria-label="North is up">N ↑</small>
      </div>
      <svg
        viewBox={`${minX} ${minZ} ${vbW} ${vbH}`}
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label="Room top-down plan"
      >
        <defs>
          <pattern id={hatchId} patternUnits="objectBoundingBox" width=".32" height=".32" viewBox="0 0 8 8">
            <rect width="8" height="8" fill="#324051" />
            <path d="M-2 2L2 -2M0 8L8 0M6 10L10 6" stroke="#8a9aaa" strokeWidth="1.4" />
          </pattern>
        </defs>
        <rect
          x={-floor.floorWidth / 2}
          y={FLOOR_Z_OFFSET - floor.floorDepth / 2}
          width={floor.floorWidth}
          height={floor.floorDepth}
          rx={0.18}
          fill="#aab1b8"
          stroke="#7d9a93"
          strokeWidth={0.08}
        />
        {slots.map((slot) => {
          const [w, d] = slot.size;
          const isAisle = slot.slotType === "aisle";
          const isSafety = slot.slotType === "safety";
          return (
            <rect
              key={slot.id}
              x={slot.position[0] - w / 2}
              y={slot.position[2] - d / 2}
              width={w}
              height={d}
              fill={
                isSafety
                  ? "rgba(250, 204, 21, 0.16)"
                  : isAisle
                    ? "rgba(100, 116, 139, 0.14)"
                    : "rgba(30, 49, 73, 0.45)"
              }
              stroke="#243a54"
              strokeWidth={0.04}
            />
          );
        })}
        {stations.map((station) => {
          if (!station.position) return null;
          const [w, , d] = station.dimensions;
          const rw = Math.max(w, 0.55);
          const rd = Math.max(d, 0.55);
          const isSelected = station.id === selectedId;
          const val = overlayValue(station, overlay);
          let fill =
            colorMode === "type" ? TYPE_COLORS[station.modelKind] : STATUS_COLORS[station.status];
          if (overlay !== "none") {
            fill = val == null ? `url(#${hatchId})` : heatHex(normalise(val, domain));
          }
          let opacity = 0.88;
          if (matchedIds) {
            if (matchedIds.has(station.id)) {
              fill = "#10b981";
              opacity = 1;
            } else {
              opacity = 0.22;
            }
          }
          return (
            <g
              key={station.id}
              tabIndex={0}
              role="button"
              aria-label={[station.name, station.slotCode].filter(Boolean).join(" · ")}
              aria-pressed={isSelected}
              onKeyDown={event => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelect(station.id);
                }
              }}
              transform={`translate(${station.position[0]}, ${station.position[2]}) rotate(${(-station.rotation * 180) / Math.PI})`}
              style={{ cursor: "pointer" }}
              onClick={() => onSelect(station.id)}
            >
              <title>{`${station.name}${station.slotCode ? ` (${station.slotCode})` : ""}`}</title>
              <rect
                x={-rw / 2}
                y={-rd / 2}
                width={rw}
                height={rd}
                rx={0.08}
                fill={fill}
                fillOpacity={opacity}
                stroke={isSelected ? "#e0f2fe" : "#0b1523"}
                strokeWidth={isSelected ? 0.14 : 0.06}
              />
            </g>
          );
        })}
        {/* Front orientation indicator */}
        <text
          x={0}
          y={FLOOR_Z_OFFSET + floor.floorDepth / 2 + pad * 0.62}
          textAnchor="middle"
          fontSize={Math.max(0.32, Math.min(floor.floorWidth, floor.floorDepth) * 0.06)}
          fill="#64748b"
          letterSpacing="0.08em"
        >
          FRONT
        </text>
      </svg>
      {overlay !== "none" && !matchedIds && stations.some(station => station.position && overlayValue(station, overlay) == null) &&
        <small className="dcim-map-key"><i aria-hidden="true" />No data</small>}
      {selected && <div className="dcim-map-selection">
        <strong>{selected.name}</strong>
        <small>{[selected.slotCode, overlay === "none" ? TYPE_LABELS[selected.modelKind] :
          OVERLAY_LABELS[overlay] + " " + formatMetric(overlayValue(selected, overlay), overlay)].filter(Boolean).join(" · ")}</small>
      </div>}
    </div>
  );
}
