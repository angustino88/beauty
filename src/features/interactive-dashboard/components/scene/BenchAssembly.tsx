import { Html } from "@react-three/drei";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import { useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { instrumentFamily } from "../../utils/instrumentFamily";
import { TestEquipment } from "./TestEquipment";
import { useVisualModel } from "../../models/useVisualModel";
import { ImportedModel } from "../../models/ImportedModel";
import type {
  BenchEquipmentLayout,
  BenchSurfaceSpec,
  StationPosition,
} from "@/features/spaces/room/stationContents";
import { LabInstrument } from "./LabInstrument";
import { Part } from "./Part";

export type Bench = StationPosition["benches"][number];
type Device = Bench["equipment"][number];

const chassis = "#73879a";
const dark = "#172838";
const metal = "#bbc9d2";

function SchematicInstrument({
  device,
  selected,
}: {
  device: Device;
  selected: boolean;
}) {
  const family = instrumentFamily(device.name, device.category?.name);
  if (
    family === "microscope" ||
    family === "chamber" ||
    family === "logicAnalyzer" ||
    family === "hil" ||
    family === "solder"
  ) {
    return <TestEquipment kind={family} />;
  }
  const accent = selected ? "#ffd06d" : "#69cfda";
  if (family === "vector") {
    return (
      <>
        <Part size={[0.82, 0.24, 0.56]} position={[0, 0.12, 0]} color={dark} />
        <Part size={[0.86, 0.26, 0.06]} position={[0, 0.13, 0.22]} color="#c8102e" />
        <Part size={[0.86, 0.26, 0.06]} position={[0, 0.13, -0.22]} color="#c8102e" />
        <Part size={[0.72, 0.02, 0.36]} position={[0, 0.25, 0]} color="#f1f5f9" />
        <Part size={[0.62, 0.025, 0.1]} position={[0, 0.26, -0.02]} color="#c8102e" />
        <Part size={[0.2, 0.09, 0.06]} position={[-0.22, 0.12, 0.3]} color={metal} />
        <Part size={[0.2, 0.09, 0.06]} position={[0.08, 0.12, 0.3]} color={metal} />
      </>
    );
  }
  if (family === "lauterbach") {
    return (
      <>
        <Part size={[0.52, 0.16, 0.88]} position={[0, 0.08, 0]} color="#eef2f6" />
        <Part size={[0.42, 0.1, 0.28]} position={[0, 0.18, -0.02]} color={dark} />
        <Part size={[0.18, 0.06, 0.22]} position={[-0.12, 0.17, -0.32]} color="#1e293b" />
        <Part size={[0.18, 0.06, 0.22]} position={[0.12, 0.17, -0.32]} color="#1e293b" />
        <Part size={[0.1, 0.08, 0.04]} position={[-0.08, 0.08, 0.45]} color="#0284c7" />
        <Part size={[0.05, 0.02, 0.05]} position={[0.16, 0.17, 0.3]} color="#34d399" glow />
      </>
    );
  }
  if (family === "rpi") {
    return (
      <>
        <Part size={[0.86, 0.04, 0.58]} position={[0, 0.02, 0]} color="#15803d" />
        <Part size={[0.56, 0.06, 0.07]} position={[-0.08, 0.07, -0.23]} color="#eab308" />
        <Part size={[0.16, 0.05, 0.16]} position={[-0.06, 0.065, 0.02]} color={metal} />
        <Part size={[0.18, 0.14, 0.16]} position={[0.35, 0.11, -0.14]} color={metal} />
        <Part size={[0.16, 0.14, 0.14]} position={[0.35, 0.11, 0.06]} color="#2563eb" />
        <Part size={[0.16, 0.14, 0.14]} position={[0.35, 0.11, 0.22]} color={metal} />
      </>
    );
  }
  if (family === "computer") {
    return (
      <>
        <Part size={[0.85, 0.07, 0.58]} position={[0, 0.035, 0]} color={chassis} />
        <Part size={[0.81, 0.49, 0.06]} position={[0, 0.29, -0.2]} color={dark} />
        <Part size={[0.72, 0.39, 0.02]} position={[0, 0.29, -0.16]} color={accent} />
      </>
    );
  }
  if (family === "board" || family === "scope" || family === "supply") {
    return <LabInstrument kind={family === "supply" ? "power" : family} selected={selected} />;
  }
  if (family === "debugger") {
    return (
      <>
        <Part size={[0.76, 0.16, 0.52]} position={[0, 0.08, 0]} color={dark} />
        <Part size={[0.7, 0.026, 0.46]} position={[0, 0.173, 0]} color="#43515b" />
        <Part size={[0.43, 0.005, 0.19]} position={[-0.04, 0.189, -0.04]} color="#c2cbcb" />
        <Part size={[0.16, 0.006, 0.035]} position={[-0.13, 0.193, -0.065]} color={accent} />
        <Part size={[0.15, 0.08, 0.04]} position={[0.17, 0.085, 0.27]} color={metal} />
        <Part size={[0.32, 0.07, 0.06]} position={[-0.14, 0.08, 0.28]} color="#eab308" />
        <Part size={[0.08, 0.02, 0.06]} position={[0.22, 0.195, 0.12]} color="#34d399" glow />
      </>
    );
  }
  const low = family === "network" || family === "server";
  const height = low ? 0.2 : family === "meter" ? 0.48 : 0.38;
  const width = family === "meter" ? 0.48 : 0.94;
  return (
    <>
      <Part size={[width, height, 0.66]} position={[0, height / 2, 0]} color={family === "rf" ? "#cbd5e1" : chassis} />
      <Part size={[width * 0.94, height * 0.85, 0.035]} position={[0, height / 2, 0.333]} color={dark} />
      {low ? (
        Array.from({ length: family === "network" ? 8 : 4 }, (_, i) => {
          const count = family === "network" ? 8 : 4;
          return (
            <Part
              key={i}
              size={[0.67 / count, 0.078, 0.024]}
              position={[((i + 0.5 - count / 2) * 0.84) / count, height * 0.52, 0.36]}
              color={family === "network" ? metal : "#48667a"}
            />
          );
        })
      ) : (
        <>
          <Part
            size={[width * 0.52, height * 0.51, 0.02]}
            position={[-width * 0.13, height * 0.57, 0.36]}
            color={family === "rf" ? "#f59e0b" : accent}
            glow
          />
          {(family === "power" ? ["#e05e50", "#263747"] : family === "rf" ? ["#eab308", metal] : [metal, metal]).map(
            (color, i) => (
              <mesh
                key={i}
                position={[width * 0.31, height * (0.32 + i * 0.37), 0.372]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <cylinderGeometry args={[0.034, 0.034, 0.06, 12]} />
                <meshStandardMaterial color={color} />
              </mesh>
            ),
          )}
        </>
      )}
    </>
  );
}

function Instrument({ device, selected }: { device: Device; selected: boolean }) {
  const model = useVisualModel(device.visual_model_id);
  const fallback = <SchematicInstrument device={device} selected={selected} />;
  return model ? (
    <ImportedModel model={model} dimensions={[0.94, 0.65, 0.66]} fallback={fallback} />
  ) : (
    fallback
  );
}

/** Server-backed integer-mm placement map keyed by equipment_id. */
export type BenchLayoutMap = Record<number, BenchEquipmentLayout | null>;

/**
 * Convert server surface millimetre coordinates (origin = front-left of surface, +X right, +Y back)
 * into local 3D bench coordinates (centred on main worktop, +X right, -Z back).
 */
function mmPositionToLocal(
  pos: BenchEquipmentLayout,
  surfaces: BenchSurfaceSpec[],
  worktopSurface: BenchSurfaceSpec,
  footprint: [number, number],
  baseSurfaceY: number,
): { position: [number, number, number]; rotationY: number } {
  const surface = surfaces.find((s) => s.level === pos.level) ?? worktopSurface;
  const scaleX = footprint[0] / Math.max(1, worktopSurface.width_mm);
  const scaleZ = footprint[1] / Math.max(1, worktopSurface.depth_mm);
  const absXMm = surface.origin_x_mm + pos.x_mm;
  const absYMm = surface.origin_y_mm + pos.y_mm;
  const localX = (absXMm - worktopSurface.width_mm / 2) * scaleX;
  // Server Y=0 is front (+Z in Three.js), +Y points toward rear (-Z in Three.js).
  const localZ = (worktopSurface.depth_mm / 2 - absYMm) * scaleZ;
  const shelfLiftM = (surface.height_mm - worktopSurface.height_mm) / 1000;
  const localY = baseSurfaceY + Math.max(0, shelfLiftM);
  // Server rotation_deg is clockwise from above -> -radians around Three.js +Y.
  const rotationY = -((pos.rotation_deg * Math.PI) / 180);
  return { position: [localX, localY, localZ], rotationY };
}

function localToMmPosition(
  localX: number,
  localZ: number,
  current: BenchEquipmentLayout,
  surfaces: BenchSurfaceSpec[],
  worktopSurface: BenchSurfaceSpec,
  footprint: [number, number],
  snapMm: number,
): BenchEquipmentLayout {
  const surface = surfaces.find((s) => s.level === current.level) ?? worktopSurface;
  const scaleX = footprint[0] / Math.max(1, worktopSurface.width_mm);
  const scaleZ = footprint[1] / Math.max(1, worktopSurface.depth_mm);
  const absXMm = localX / scaleX + worktopSurface.width_mm / 2;
  const absYMm = worktopSurface.depth_mm / 2 - localZ / scaleZ;
  let xMm = Math.round(absXMm - surface.origin_x_mm);
  let yMm = Math.round(absYMm - surface.origin_y_mm);
  if (snapMm > 1) {
    xMm = Math.round(xMm / snapMm) * snapMm;
    yMm = Math.round(yMm / snapMm) * snapMm;
  }
  xMm = Math.max(0, Math.min(surface.width_mm, xMm));
  yMm = Math.max(0, Math.min(surface.depth_mm, yMm));
  return { ...current, x_mm: xMm, y_mm: yMm };
}

function DeviceSlot({
  name,
  position,
  rotationY,
  scale,
  editable,
  onGrab,
  onDropLocal,
  onClick,
  children,
}: {
  name: string;
  position: [number, number, number];
  rotationY: number;
  scale: number;
  editable: boolean;
  onGrab?: () => void;
  onDropLocal?: (localX: number, localZ: number) => void;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
  children: ReactNode;
}) {
  const ref = useRef<THREE.Group>(null);
  const getState = useThree((state) => state.get);
  const setControls = (enabled: boolean) => {
    const controls = getState().controls as { enabled: boolean } | null;
    if (controls) controls.enabled = enabled;
  };
  const drag = useRef<{ plane: THREE.Plane; offset: THREE.Vector3 } | null>(null);
  const [live, setLive] = useState<[number, number] | null>(null);

  const end = (e: ThreeEvent<PointerEvent>) => {
    if (!drag.current) return;
    drag.current = null;
    (e.target as Element).releasePointerCapture?.(e.pointerId);
    setControls(true);
    document.body.style.cursor = editable ? "grab" : "";
    if (live) onDropLocal?.(live[0], live[1]);
    setLive(null);
  };

  return (
    <group
      ref={ref}
      name={name}
      position={live ? [live[0], position[1], live[1]] : position}
      rotation={[0, rotationY, 0]}
      scale={scale}
      onClick={onClick}
      onPointerOver={editable ? () => (document.body.style.cursor = "grab") : undefined}
      onPointerOut={editable ? () => !drag.current && (document.body.style.cursor = "") : undefined}
      onPointerDown={
        editable
          ? (e) => {
              const group = ref.current;
              if (!group) return;
              e.stopPropagation();
              const world = group.getWorldPosition(new THREE.Vector3());
              const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -world.y);
              const hit = e.ray.intersectPlane(plane, new THREE.Vector3());
              if (!hit) return;
              drag.current = { plane, offset: world.sub(hit) };
              (e.target as Element).setPointerCapture?.(e.pointerId);
              setControls(false);
              document.body.style.cursor = "grabbing";
              onGrab?.();
            }
          : undefined
      }
      onPointerMove={
        editable
          ? (e) => {
              const state = drag.current;
              const parent = ref.current?.parent;
              if (!state || !parent) return;
              e.stopPropagation();
              const hit = e.ray.intersectPlane(state.plane, new THREE.Vector3());
              if (!hit) return;
              const local = parent.worldToLocal(hit.add(state.offset));
              setLive([local.x, local.z]);
            }
          : undefined
      }
      onPointerUp={editable ? end : undefined}
      onPointerCancel={editable ? end : undefined}
    >
      {children}
    </group>
  );
}

/** Render configured upper rear shelves (levels 1..4) in exact proportion to the worktop. */
function BenchShelves({
  surfaces,
  worktopSurface,
  footprint,
  baseSurfaceY,
}: {
  surfaces: BenchSurfaceSpec[];
  worktopSurface: BenchSurfaceSpec;
  footprint: [number, number];
  baseSurfaceY: number;
}) {
  const shelves = surfaces.filter((s) => s.level > 0);
  if (!shelves.length) return null;
  const scaleX = footprint[0] / Math.max(1, worktopSurface.width_mm);
  const scaleZ = footprint[1] / Math.max(1, worktopSurface.depth_mm);
  const maxHeightM = Math.max(...shelves.map((s) => (s.height_mm - worktopSurface.height_mm) / 1000)) + 0.08;

  return (
    <group name="bench-upper-shelves">
      {/* Rear aluminum upright stanchions */}
      {[-0.46, 0.46].map((frac) => (
        <Part
          key={frac}
          size={[0.045, maxHeightM, 0.045]}
          position={[frac * footprint[0], baseSurfaceY + maxHeightM / 2, -footprint[1] * 0.46]}
          color="#64748b"
        />
      ))}
      {shelves.map((shelf) => {
        const w = shelf.width_mm * scaleX;
        const d = shelf.depth_mm * scaleZ;
        const liftM = (shelf.height_mm - worktopSurface.height_mm) / 1000;
        const centerX = (shelf.origin_x_mm + shelf.width_mm / 2 - worktopSurface.width_mm / 2) * scaleX;
        const centerZ = (worktopSurface.depth_mm / 2 - (shelf.origin_y_mm + shelf.depth_mm / 2)) * scaleZ;
        return (
          <group key={shelf.level} position={[centerX, baseSurfaceY + liftM - 0.018, centerZ]}>
            <Part size={[w, 0.032, d]} position={[0, 0, 0]} color="#475569" />
            <Part size={[w * 0.96, 0.005, d * 0.9]} position={[0, 0.018, 0]} color="#2b5553" />
          </group>
        );
      })}
    </group>
  );
}

export function BenchAssembly({
  bench,
  width,
  depth,
  onInspect,
  selected,
  showLabels = false,
  surfaces: propSurfaces,
  layout,
  warningIds,
  editable = false,
  snapMm = 25,
  onMoveLayout,
}: {
  bench: Bench;
  width: number;
  depth: number;
  onInspect?: (id: number) => void;
  selected?: number;
  showLabels?: boolean;
  surfaces?: BenchSurfaceSpec[];
  /** Explicit server/draft mm positions; devices without an entry fall back to bench_assignment.layout or auto grid. */
  layout?: BenchLayoutMap;
  /** Equipment IDs currently flagged with overlap or out-of-bounds warnings. */
  warningIds?: ReadonlySet<number>;
  /** Enables dragging devices across their assigned surface. */
  editable?: boolean;
  snapMm?: number;
  onMoveLayout?: (equipmentId: number, next: BenchEquipmentLayout) => void;
}) {
  const model = useVisualModel(bench.visual_model_id);
  const effectiveSurfaces: BenchSurfaceSpec[] =
    propSurfaces && propSurfaces.length > 0
      ? propSurfaces
      : bench.surfaces && bench.surfaces.length > 0
        ? bench.surfaces
        : [
            {
              level: 0,
              name: "Worktop",
              width_mm: Math.round(width * 1000),
              depth_mm: Math.round(depth * 1000),
              height_mm: 900,
              origin_x_mm: 0,
              origin_y_mm: 0,
              source: "default",
            },
          ];
  const worktopSurface = effectiveSurfaces.find((s) => s.level === 0) ?? effectiveSurfaces[0];

  const devices = [...bench.equipment].sort(
    (a, b) =>
      (a.bench_assignment?.position ?? Infinity) - (b.bench_assignment?.position ?? Infinity) || a.id - b.id,
  );
  const cols = Math.min(devices.length || 1, Math.max(1, Math.ceil(Math.sqrt((devices.length * width) / depth))));
  const rows = Math.max(1, Math.ceil(devices.length / cols));
  const unit = Math.min(width, depth);

  const surfaceMesh = (
    <>
      <Part size={[width, unit * 0.06, depth]} position={[0, unit * 0.03, 0]} color="#b7bdb7" />
      <Part
        size={[width * 0.94, unit * 0.008, depth * 0.86]}
        position={[0, unit * 0.064, depth * 0.015]}
        color="#356b68"
      />
      <Part size={[width, unit * 0.09, depth * 0.05]} position={[0, unit * 0.095, -depth * 0.47]} color={metal} />
    </>
  );

  const content = (surfaceHeight: number, footprint: [number, number] = [width, depth]) => {
    const fittedW = (footprint[0] * 0.9) / cols;
    const fittedD = (footprint[1] * 0.82) / rows;
    const fittedScale = Math.min(fittedW, fittedD / 0.82, 0.56);

    return (
      <>
        <BenchShelves
          surfaces={effectiveSurfaces}
          worktopSurface={worktopSurface}
          footprint={footprint}
          baseSurfaceY={surfaceHeight}
        />
        {devices.map((device, i) => {
          const explicitPos =
            layout && Object.prototype.hasOwnProperty.call(layout, device.id)
              ? layout[device.id]
              : device.bench_assignment?.layout ?? null;

          const autoX = ((i % cols) + 0.5 - cols / 2) * fittedW;
          const autoZ = (Math.floor(i / cols) + 0.5 - rows / 2) * fittedD;
          const resolved = explicitPos
            ? mmPositionToLocal(explicitPos, effectiveSurfaces, worktopSurface, footprint, surfaceHeight)
            : { position: [autoX, surfaceHeight, autoZ] as [number, number, number], rotationY: 0 };
          const hasWarning = warningIds?.has(device.id) ?? false;

          return (
            <DeviceSlot
              key={device.id}
              name={device.name}
              position={resolved.position}
              rotationY={resolved.rotationY}
              scale={fittedScale}
              editable={editable}
              onGrab={onInspect ? () => onInspect(device.id) : undefined}
              onDropLocal={
                onMoveLayout
                  ? (lx, lz) => {
                      const baseCurrent: BenchEquipmentLayout = explicitPos ?? {
                        x_mm: Math.round(worktopSurface.width_mm / 2),
                        y_mm: Math.round(worktopSurface.depth_mm / 2),
                        level: 0,
                        rotation_deg: 0,
                      };
                      onMoveLayout(
                        device.id,
                        localToMmPosition(lx, lz, baseCurrent, effectiveSurfaces, worktopSurface, footprint, snapMm),
                      );
                    }
                  : undefined
              }
              onClick={
                onInspect
                  ? (e) => {
                      if (e.delta < 5) {
                        e.stopPropagation();
                        onInspect(device.id);
                      }
                    }
                  : undefined
              }
            >
              {(selected === device.id || hasWarning) && (
                <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.48, 0.525, 48]} />
                  <meshBasicMaterial color={hasWarning ? "#fb7185" : "#ffc86a"} toneMapped={false} />
                </mesh>
              )}
              {onInspect && (showLabels || selected === device.id || hasWarning) && (
                <Html center position={[0, 0.8, 0]} zIndexRange={[4, 1]}>
                  <button
                    type="button"
                    className={`dcim-device-tag${hasWarning ? " is-warn" : ""}`}
                    aria-pressed={selected === device.id}
                    title={device.name || device.sku}
                    onClick={() => onInspect(device.id)}
                  >
                    {device.name || device.sku}
                  </button>
                </Html>
              )}
              <Instrument device={device} selected={selected === device.id} />
            </DeviceSlot>
          );
        })}
      </>
    );
  };

  if (model) {
    return (
      <group name={bench.name}>
        <ImportedModel
          model={model}
          dimensions={[width, Math.min(width, depth) * 0.8, depth]}
          fallback={
            <>
              {surfaceMesh}
              {content(unit * 0.068)}
            </>
          }
        >
          {(height, footprint) => content(height, footprint)}
        </ImportedModel>
      </group>
    );
  }
  return (
    <group name={bench.name}>
      {surfaceMesh}
      {content(unit * 0.068)}
    </group>
  );
}
