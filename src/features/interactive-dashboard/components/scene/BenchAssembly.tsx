import { Html } from "@react-three/drei";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import { useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { instrumentFamily } from "../../utils/instrumentFamily";
import { TestEquipment } from "./TestEquipment";
import { useVisualModel } from "../../models/useVisualModel";
import { ImportedModel } from "../../models/ImportedModel";
import type { StationPosition } from "@/features/spaces/room/stationContents";
import { LabInstrument } from "./LabInstrument";
import { Part } from "./Part";

export type Bench = StationPosition["benches"][number];
type Device = Bench["equipment"][number];
const chassis = "#73879a",
  dark = "#172838",
  metal = "#bbc9d2";
function SchematicInstrument({
  device,
  selected,
}: {
  device: Device;
  selected: boolean;
}) {
  const family = instrumentFamily(device.name, device.category?.name);
  if (family === "microscope" || family === "chamber" || family === "logicAnalyzer" || family === "hil" || family === "solder")
    return <TestEquipment kind={family} />;
  const accent = selected ? "#ffd06d" : "#69cfda";
  if (family === "vector")
    return (
      <>
        <Part size={[0.82, 0.24, 0.56]} position={[0, 0.12, 0]} color={dark} />
        <Part size={[0.86, 0.26, 0.06]} position={[0, 0.13, 0.22]} color="#c8102e" />
        <Part size={[0.86, 0.26, 0.06]} position={[0, 0.13, -0.22]} color="#c8102e" />
        <Part size={[0.72, 0.02, 0.36]} position={[0, 0.25, 0]} color="#f1f5f9" />
        <Part size={[0.62, 0.025, 0.10]} position={[0, 0.26, -0.02]} color="#c8102e" />
        <Part size={[0.20, 0.09, 0.06]} position={[-0.22, 0.12, 0.30]} color={metal} />
        <Part size={[0.20, 0.09, 0.06]} position={[0.08, 0.12, 0.30]} color={metal} />
      </>
    );
  if (family === "lauterbach")
    return (
      <>
        <Part size={[0.52, 0.16, 0.88]} position={[0, 0.08, 0]} color="#eef2f6" />
        <Part size={[0.42, 0.10, 0.28]} position={[0, 0.18, -0.02]} color={dark} />
        <Part size={[0.18, 0.06, 0.22]} position={[-0.12, 0.17, -0.32]} color="#1e293b" />
        <Part size={[0.18, 0.06, 0.22]} position={[0.12, 0.17, -0.32]} color="#1e293b" />
        <Part size={[0.10, 0.08, 0.04]} position={[-0.08, 0.08, 0.45]} color="#0284c7" />
        <Part size={[0.05, 0.02, 0.05]} position={[0.16, 0.17, 0.30]} color="#34d399" glow />
      </>
    );
  if (family === "rpi")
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
  if (family === "computer")
    return (
      <>
        <Part
          size={[0.85, 0.07, 0.58]}
          position={[0, 0.035, 0]}
          color={chassis}
        />
        <Part
          size={[0.81, 0.49, 0.06]}
          position={[0, 0.29, -0.2]}
          color={dark}
        />
        <Part
          size={[0.72, 0.39, 0.02]}
          position={[0, 0.29, -0.16]}
          color={accent}
        />
      </>
    );
  if (family === "board" || family === "scope" || family === "supply")
    return <LabInstrument kind={family === "supply" ? "power" : family} selected={selected}/>;
  if (family === "debugger")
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
  const low = family === "network" || family === "server";
  const height = low ? 0.2 : family === "meter" ? 0.48 : 0.38;
  const width = family === "meter" ? 0.48 : 0.94;
  return (
    <>
      <Part
        size={[width, height, 0.66]}
        position={[0, height / 2, 0]}
        color={family === "rf" ? "#cbd5e1" : chassis}
      />
      <Part
        size={[width * 0.94, height * 0.85, 0.035]}
        position={[0, height / 2, 0.333]}
        color={dark}
      />
      {low ? (
        Array.from({ length: family === "network" ? 8 : 4 }, (_, i) => {
          const count = family === "network" ? 8 : 4;
          return (
            <Part
              key={i}
              size={[0.67 / count, 0.078, 0.024]}
              position={[
                ((i + 0.5 - count / 2) * 0.84) / count,
                height * 0.52,
                0.36,
              ]}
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
          {(family === "power" ? ["#e05e50", "#263747"] : family === "rf"
              ? ["#eab308", metal]
              : [metal, metal]
          ).map((color, i) => (
            <mesh
              key={i}
              position={[width * 0.31, height * (0.32 + i * 0.37), 0.372]}
              rotation={[Math.PI / 2, 0, 0]}
            >
              <cylinderGeometry args={[0.034, 0.034, 0.06, 12]} />
              <meshStandardMaterial color={color} />
            </mesh>
          ))}
        </>
      )}
    </>
  );
}

function Instrument({
  device,
  selected,
}: {
  device: Device;
  selected: boolean;
}) {
  // The server resolves the device's own model, then its product model's, then its category's.
  const model = useVisualModel(device.visual_model_id);
  const fallback = <SchematicInstrument device={device} selected={selected} />;
  return model ? (
    <ImportedModel
      model={model}
      dimensions={[0.94, 0.65, 0.66]}
      fallback={fallback}
    />
  ) : (
    fallback
  );
}

/** Device position on the bench as a fraction of the work-surface footprint (x, z in -0.5..0.5). */
export type BenchLayout = Record<number, [number, number]>;

const LIMIT_X = 0.45,
  LIMIT_Z = 0.41;

function DeviceSlot({
  name,
  position,
  scale,
  footprint,
  editable,
  onGrab,
  onMove,
  onClick,
  children,
}: {
  name: string;
  position: [number, number, number];
  scale: number;
  footprint: [number, number];
  editable: boolean;
  onGrab?: () => void;
  onMove?: (fraction: [number, number]) => void;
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
    if (live) onMove?.([live[0] / footprint[0], live[1] / footprint[1]]);
    setLive(null);
  };

  return (
    <group
      ref={ref}
      name={name}
      position={live ? [live[0], position[1], live[1]] : position}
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
              const maxX = footprint[0] * LIMIT_X,
                maxZ = footprint[1] * LIMIT_Z;
              setLive([
                THREE.MathUtils.clamp(local.x, -maxX, maxX),
                THREE.MathUtils.clamp(local.z, -maxZ, maxZ),
              ]);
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

export function BenchAssembly({
  bench,
  width,
  depth,
  onInspect,
  selected,
  showLabels = false,
  layout,
  editable = false,
  onMove,
}: {
  bench: Bench;
  width: number;
  depth: number;
  onInspect?: (id: number) => void;
  selected?: number;
  showLabels?: boolean;
  /** Manual positions; devices without an entry use the automatic grid. */
  layout?: BenchLayout;
  /** Enables dragging devices across the work surface. */
  editable?: boolean;
  onMove?: (id: number, fraction: [number, number]) => void;
}) {
  const model = useVisualModel(bench.visual_model_id);
  const devices = [...bench.equipment].sort(
    (a, b) =>
      (a.bench_assignment?.position ?? Infinity) -
        (b.bench_assignment?.position ?? Infinity) || a.id - b.id,
  );
  const cols = Math.min(
    devices.length || 1,
    Math.max(1, Math.ceil(Math.sqrt((devices.length * width) / depth))),
  );
  const rows = Math.max(1, Math.ceil(devices.length / cols));
  const unit = Math.min(width, depth);
  const surface = (
    <>
      <Part
        size={[width, unit * 0.06, depth]}
        position={[0, unit * 0.03, 0]}
        color="#b7bdb7"
      />
      <Part size={[width * 0.94, unit * 0.008, depth * 0.86]}
        position={[0, unit * 0.064, depth * 0.015]} color="#356b68" />
      <Part
        size={[width, unit * 0.09, depth * 0.05]}
        position={[0, unit * 0.095, -depth * 0.47]}
        color={metal}
      />
    </>
  );
  const content = (
    surfaceHeight: number,
    footprint: [number, number] = [width, depth],
  ) => {
    const fittedW = (footprint[0] * 0.9) / cols,
      fittedD = (footprint[1] * 0.82) / rows;
    const fittedScale = Math.min(fittedW, fittedD / 0.82, 0.6);
    return (
      <>
        {devices.map((device, i) => {
          const manual = layout?.[device.id];
          return (
          <DeviceSlot
            key={device.id}
            name={device.name}
            position={
              manual
                ? [manual[0] * footprint[0], surfaceHeight, manual[1] * footprint[1]]
                : [
                    ((i % cols) + 0.5 - cols / 2) * fittedW,
                    surfaceHeight,
                    (Math.floor(i / cols) + 0.5 - rows / 2) * fittedD,
                  ]
            }
            scale={fittedScale}
            footprint={footprint}
            editable={editable}
            onGrab={onInspect ? () => onInspect(device.id) : undefined}
            onMove={onMove ? (fraction) => onMove(device.id, fraction) : undefined}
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
            {selected === device.id && (
              <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.49, 0.515, 48]}/>
                <meshBasicMaterial color="#ffc86a" toneMapped={false}/>
              </mesh>
            )}
            {onInspect && (showLabels || selected === device.id) && (
              <Html center position={[0, 0.8, 0]} zIndexRange={[4, 1]}>
                <button type="button" className="dcim-device-tag" aria-pressed={selected === device.id}
                  title={device.name || device.sku} onClick={() => onInspect(device.id)}>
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
  if (model)
    return (
      <group name={bench.name}>
        <ImportedModel
          model={model}
          dimensions={[width, Math.min(width, depth) * 0.8, depth]}
          fallback={
            <>
              {surface}
              {content(unit * 0.068)}
            </>
          }
        >
          {(height, footprint) => content(height, footprint)}
        </ImportedModel>
      </group>
    );
  return (
    <group name={bench.name}>
      {surface}
      {content(unit * 0.068)}
    </group>
  );
}
