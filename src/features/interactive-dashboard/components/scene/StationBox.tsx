import { SceneHtml } from "./SceneHtml";
import { memo, Suspense, useEffect, useRef, useState } from "react";
import { StationBeacon } from "./StationBeacon";
import { MetricColumn } from "./MetricColumn";
import { StationModel } from "./StationModel";
import { STATUS_COLORS, TYPE_COLORS } from "../../utils/stationVisual";
import { heatHex } from "../../utils/overlays";
import type { StationBoxProps } from "../../types";
import { useDragStation } from "../../hooks/useDragStation";
import { StationLabel } from "../hud/StationLabel";
import { StationDragHint } from "../hud/StationDragHint";

const deleteBtnStyle: React.CSSProperties = {
  width: 36,
  height: 36,
  borderRadius: "50%",
  background: "#dc2626",
  color: "white",
  fontSize: 18,
  fontWeight: "bold",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  boxShadow: "0 2px 8px rgba(0,0,0,0.5)",
  border: "2px solid white",
  userSelect: "none",
};

function StationBoxComponent({
  station,
  slots,
  isEditMode,
  isDeleteMode,
  onMove,
  onDelete,
  onDragStateChange,
  onNearestSlotChange,
  pinned,
  onTogglePin,
  selected,
  onSelect,
  showLabels,
  colorMode,
  overlayLevel = null,
  xrayMode = false,
  showBeacon = true,
  planMatch = null,
  planRank = null,
  dimmed = false,
  failoverState,
  simulatedDeltaC = 0,
  traced = false,
}: StationBoxProps) {
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    if (!hovered || isEditMode) return;
    document.body.style.cursor = "pointer";
    return () => {
      document.body.style.cursor = "";
    };
  }, [hovered, isEditMode]);
  const confirmedPositionRef = useRef<[number, number, number] | null>(null);

  const handleDropped = (finalPos: [number, number, number]) => {
    confirmedPositionRef.current = finalPos;
    onMove(station.id, finalPos);
  };

  const { outerGroupRef, isDragging, isDraggingRef, lerpTarget, handlePointerDown } = useDragStation({
    station,
    slots,
    isEditMode,
    isDeleteMode,
    pendingPosition: null,
    onDragStateChange,
    onNearestSlotChange,
    onDropped: handleDropped,
  });

  useEffect(() => {
    confirmedPositionRef.current = null;
  }, [station.position]);

  useEffect(() => {
    if (isDraggingRef.current) return;
    if (lerpTarget.current !== null) return;
    const pos = confirmedPositionRef.current ?? station.position ?? [0, 0, 0];
    outerGroupRef.current?.position.set(...pos);
  }, [station.position, station.id, isDraggingRef, lerpTarget, outerGroupRef]);

  const isBlackout = failoverState === "blackout";
  const isFailover = failoverState === "failover";
  const baseColor = colorMode === "type" ? TYPE_COLORS[station.modelKind] : STATUS_COLORS[station.status];
  const color = isBlackout ? "#ef4444" : isFailover ? "#fb923c" : baseColor;
  const [footW, footH, footD] = station.dimensions;
  const footprint: [number, number] = [Math.max(footW + 0.3, 1.2), Math.max(footD + 0.3, 0.9)];
  const ringRadius = Math.hypot(footprint[0], footprint[1]) / 2 + 0.08;
  const effectiveDimmed = dimmed || planMatch === "excluded";
  const xrayColor =
    isBlackout
      ? "#ef4444"
      : isFailover
        ? "#fb923c"
        : planMatch === "match"
          ? "#10b981"
          : overlayLevel != null
            ? heatHex(overlayLevel)
            : color;
  const ringColor = isBlackout
    ? "#ef4444"
    : isFailover
      ? "#fb923c"
      : planMatch === "match"
        ? "#34d399"
        : selected || traced
          ? "#7dd3fc"
          : "#cbd5e1";

  return (
    <group
      ref={outerGroupRef}
      position={station.position ?? [0, 0, 0]}
      onClick={(event) => {
        if (!isEditMode && event.delta < 5) {
          event.stopPropagation();
          onSelect(station.id);
        }
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      {/* Footprint */}
      <mesh position={[0, -1.385, 0]} rotation={[-Math.PI / 2, 0, station.rotation]}>
        <planeGeometry args={footprint} />
        <meshBasicMaterial
          color={isBlackout ? "#ef4444" : isFailover ? "#fb923c" : planMatch === "match" ? "#10b981" : selected ? "#38bdf8" : color}
          transparent
          opacity={
            effectiveDimmed
              ? 0.04
              : isBlackout
                ? 0.45
                : isFailover || planMatch === "match"
                  ? 0.36
                  : selected || traced
                    ? 0.32
                    : hovered
                      ? 0.26
                      : 0.12
          }
          depthWrite={false}
        />
      </mesh>
      {(selected || hovered || traced || planMatch === "match" || isBlackout || isFailover) && (
        <mesh position={[0, -1.38, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[ringRadius, ringRadius + 0.09, 64]} />
          <meshBasicMaterial
            color={ringColor}
            toneMapped={false}
            transparent
            opacity={selected || isBlackout || isFailover || planMatch === "match" ? 1 : 0.68}
            depthWrite={false}
          />
        </mesh>
      )}
      {/* Analytical / X-Ray Choropleth Shell (also illuminates blackout racks in What-If mode) */}
      {(xrayMode || isBlackout) && !isEditMode && (
        <group position={[0, -1.4 + footH / 2, 0]} rotation={[0, station.rotation, 0]}>
          <mesh>
            <boxGeometry args={[footW + 0.06, footH + 0.04, footD + 0.06]} />
            <meshStandardMaterial
              color={xrayColor}
              emissive={xrayColor}
              emissiveIntensity={effectiveDimmed ? 0.15 : isBlackout ? 1.15 : 0.75}
              transparent
              opacity={effectiveDimmed ? 0.06 : isBlackout ? 0.34 : 0.28}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <mesh>
            <boxGeometry args={[footW + 0.07, footH + 0.05, footD + 0.07]} />
            <meshBasicMaterial
              color={xrayColor}
              wireframe
              transparent
              opacity={effectiveDimmed ? 0.12 : 0.6}
              toneMapped={false}
            />
          </mesh>
        </group>
      )}
      {showBeacon && (isBlackout || isFailover || station.status !== "unknown") && (
        <StationBeacon status={isBlackout ? "critical" : isFailover ? "warning" : station.status} height={station.dimensions[1] - 1.4} />
      )}
      {overlayLevel != null && (
        <MetricColumn level={overlayLevel} offset={[footprint[0] / 2 + 0.15, footprint[1] / 2 - 0.1]} />
      )}
      {isEditMode && !isDeleteMode && (
        <mesh position={[0, -1.4 + station.dimensions[1] / 2, 0]} onPointerDown={handlePointerDown}>
          <boxGeometry args={[Math.max(footprint[0], 1.95), station.dimensions[1] + 0.15, Math.max(footprint[1], 1.95)]} />
          <meshBasicMaterial transparent opacity={0} />
        </mesh>
      )}

      <Suspense fallback={null}>
        <StationModel station={station} color={color} selected={selected} hovered={hovered} />
      </Suspense>

      {isEditMode && !isDragging && !isDeleteMode && <StationDragHint name={station.name} />}

      {isDeleteMode && (
        <SceneHtml position={[0, 1.8, 0]} center style={{ pointerEvents: "all" }}>
          <button
            type="button"
            onClick={() => onDelete(station.id)}
            title={`Delete ${station.name}`}
            aria-label={`Delete ${station.name}`}
            style={deleteBtnStyle}
          >
            ✕
          </button>
        </SceneHtml>
      )}

      {!isEditMode &&
        // Labels off hides every label but a pinned one and an alarm (blackout, failover).
        (showLabels || pinned || isBlackout || isFailover) &&
        !effectiveDimmed && (
          <SceneHtml position={[0, station.dimensions[1] - 1.1, 0]} center style={{ pointerEvents: "none" }} zIndexRange={[10, 0]}>
            <StationLabel
              name={station.name}
              temperature={station.temperature != null ? station.temperature + simulatedDeltaC : null}
              humidity={station.humidity}
              powerUsage={isBlackout ? 0 : station.powerUsage}
              status={isBlackout ? "critical" : isFailover ? "warning" : station.status}
              pinned={pinned || selected}
              onTogglePin={() => onTogglePin(station.id)}
              failoverState={failoverState}
              simulatedDeltaC={simulatedDeltaC}
              rackUnits={
                station.capacity?.rack_units
                  ? { used: station.capacity.rack_units_used ?? 0, total: station.capacity.rack_units }
                  : null
              }
              planRank={planRank}
            />
          </SceneHtml>
        )}
    </group>
  );
}

export const StationBox = memo(StationBoxComponent);