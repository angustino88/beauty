import { SceneHtml } from "./SceneHtml";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { instrumentFamily } from "../../utils/instrumentFamily";
import { TestEquipment } from "./TestEquipment";
import { useVisualModel } from "../../models/useVisualModel";
import { ImportedModel } from "../../models/ImportedModel";
import type { StationPosition } from "@/features/spaces/room/stationContents";
import { LabInstrument } from "./LabInstrument";
import { Part } from "./Part";
import { BenchDeviceSlot } from "./BenchDeviceSlot";
import { ArticulatedDeviceModel } from "./ArticulatedModel";
import { toggleActuatorSet } from "../../utils/storageLayout";
import {
  automaticPosition, clampPosition, DEFAULT_FOOTPRINT, DEFAULT_SURFACE,
  type BenchLayout, type BenchPosition, type Footprint, type Surface,
} from "../../utils/benchGeometry";

export type { BenchLayout } from "../../utils/benchGeometry";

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

/** Fit the actual meshes, including connectors and handles, to the declared physical footprint. */
function FittedSchematic({ footprint, height, children, family }: {
  footprint: Footprint;
  /** Real device height in the same units as the footprint; the schematic keeps its proportions without one. */
  height?: number | null;
  children: ReactNode;
  family: string;
}) {
  const group = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const content = group.current;
    if (!content) return;
    const bounds = new THREE.Box3();
    const box = new THREE.Box3();
    content.updateWorldMatrix(true, true);
    const inverse = content.matrixWorld.clone().invert();
    const matrix = new THREE.Matrix4();
    content.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      const geometry = node.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      box.copy(geometry.boundingBox).applyMatrix4(matrix.multiplyMatrices(inverse, node.matrixWorld));
      bounds.union(box);
    });
    if (bounds.isEmpty()) return;
    const size = bounds.getSize(new THREE.Vector3());
    if (size.x <= 0 || size.z <= 0) return;
    const yScale = height && size.y > 0 ? height / size.y : Math.min(footprint.width / size.x, footprint.depth / size.z);
    content.scale.set(footprint.width / size.x, yScale, footprint.depth / size.z);
    const centre = bounds.getCenter(new THREE.Vector3());
    content.position.set(-centre.x, -bounds.min.y, -centre.z).multiply(content.scale);
  }, [footprint.width, footprint.depth, height, family]);
  return <group ref={group}>{children}</group>;
}

/** Depth of a flat panel hung on a VESA mount, with no stand (the original rack's monitors are 60 mm deep). */
const HUNG_PANEL_DEPTH_MM = 60;

/**
 * A monitor hung on a carriage's VESA mount: a slim panel with no stand, its back against the mount, as the
 * monitors in the rack's original design. Millimetres, centred on the footprint with its bottom at y = 0.
 */
function HungPanel({ width, height, selected }: { width: number; height: number; selected: boolean }) {
  const depth = HUNG_PANEL_DEPTH_MM;
  const front = 24;
  const bezel = 12, chin = 20;
  return <>
    {/* Rear housing, inset from the edges, carrying the VESA plate. */}
    <Part position={[0, height / 2, -front / 2]} size={[width - 60, height - 60, depth - front]} color="#202326" />
    <Part position={[0, height / 2, depth / 2 - front / 2]} size={[width, height, front]} color={selected ? "#3a3220" : "#1a1a1a"} />
    <Part position={[0, chin + (height - chin - bezel) / 2, depth / 2 + 0.5]}
      size={[width - 2 * bezel, height - chin - bezel, 1]} color="#2b3640" />
    <Part position={[width / 2 - 40, chin / 2, depth / 2 + 0.5]} size={[8, 2.5, 1]} color="#e8f1f5" glow />
  </>;
}

/**
 * A monitor hung on a carriage, drawn as the stand-less VESA model the carriage names (fitted to the device's width
 * and height and the panel's depth), or as the schematic panel without one or while it loads.
 */
function HungDevice({ modelId, width, height, selected }: {
  modelId: number | null | undefined;
  width: number;
  height: number;
  selected: boolean;
}) {
  const model = useVisualModel(modelId);
  const panel = <HungPanel width={width} height={height} selected={selected} />;
  return model ? (
    <ImportedModel model={model} dimensions={[width, height, HUNG_PANEL_DEPTH_MM]} fitFootprint fitHeight fallback={panel} />
  ) : panel;
}

function Instrument({ device, selected, footprint, height, editable = false }: {
  device: Device;
  selected: boolean;
  footprint: Footprint;
  height?: number | null;
  editable?: boolean;
}) {
  const model = useVisualModel(device.visual_model_id);
  const [deviceOpen, setDeviceOpen] = useState<ReadonlySet<string>>(() => new Set());
  const actuators = model?.storageSpec?.actuators;
  const fallback = (
    <FittedSchematic footprint={footprint} height={height} family={instrumentFamily(device.name, device.category?.name)}>
      <SchematicInstrument device={device} selected={selected} />
    </FittedSchematic>
  );
  if (!model) return fallback;
  if (actuators && actuators.length > 0 && !editable) {
    return (
      <ArticulatedDeviceModel
        model={model}
        dimensions={[footprint.width, height ?? footprint.width, footprint.depth]}
        openNodes={deviceOpen}
        onToggleActuator={(node) => setDeviceOpen((prev) => toggleActuatorSet(prev, node, actuators, false))}
        fallback={fallback}
      />
    );
  }
  return (
    <ImportedModel model={model} dimensions={[footprint.width, height ?? footprint.width, footprint.depth]}
      fitFootprint fitHeight={!!height} fallback={fallback} />
  );
}

interface Props {
  bench: Bench;
  width: number;
  depth: number;
  onInspect?: (id: number) => void;
  selected?: number;
  showLabels?: boolean;
  layout?: BenchLayout;
  surfaces?: Surface[];
  /** Isolated overhead plan with physical dimensions for the selected tier. */
  planLevel?: number;
  footprints?: Record<number, Footprint>;
  /** Real device heights in mm from the layout, when known. */
  heights?: Record<number, number | null | undefined>;
  editable?: boolean;
  onMove?: (id: number, position: BenchPosition) => void;
  /** Colour of the work surface and shelves; defaults to the schematic's own colours. */
  surfaceColor?: string;
}

/**
 * How far a tier's mat stands above the tier's own height. A rack model's shelf or tray floor sits exactly at that
 * height, so a flush mat shares its top face and the two flicker (z-fight); 1.5 mm is invisible at any zoom.
 */
const SURFACE_LIFT_MM = 1.5;

export function BenchAssembly({ bench, width, depth, onInspect, selected, showLabels = false, layout,
  surfaces = bench.surfaces, planLevel, footprints, heights, editable = false, onMove, surfaceColor }: Props) {
  const model = useVisualModel(bench.visual_model_id);
  const base = surfaces?.find(s => s.level === 0) ?? DEFAULT_SURFACE;
  const plan = planLevel === undefined ? undefined : surfaces?.find(s => s.level === planLevel) ?? base;
  const shelves = (surfaces ?? []).filter(s => s.level > 0);
  const devices = [...bench.equipment].sort((a, b) =>
    (a.bench_assignment?.position ?? Infinity) - (b.bench_assignment?.position ?? Infinity) || a.id - b.id);
  const placed = devices.map((device, index) => {
    const manual = layout && Object.hasOwn(layout, device.id) ? layout[device.id] : device.bench_assignment?.layout;
    const surface = surfaces?.find(s => s.level === manual?.level) ?? base;
    const footprint = footprints?.[device.id] ?? device.footprint_mm ?? DEFAULT_FOOTPRINT;
    const position = clampPosition(manual ?? automaticPosition(index, devices.length, base), surface, footprint);
    const height = heights?.[device.id] ?? device.height_mm;
    return { device, surface, footprint, height, position };
  });

  function devicesOnSurface(surfaceHeight: number, available: [number, number]) {
    // Fit the complete physical coordinate system into either scene without stretching rotated equipment.
    const fit = plan ?? base;
    const scale = Math.min(available[0] / fit.width_mm, available[1] / fit.depth_mm);
    const offsetX = plan ? base.width_mm / 2 - plan.origin_x_mm - plan.width_mm / 2 : 0;
    const offsetZ = plan ? plan.origin_y_mm + (plan.depth_mm - base.depth_mm) / 2 : 0;
    const displayedSurfaces = plan ? [plan] : shelves;
    const visible = plan ? placed.filter(item => item.surface.level === plan.level) : placed;
    return <group position={[scale * offsetX, surfaceHeight - scale * (plan?.height_mm ?? 0), scale * offsetZ]} scale={scale}>
      {/* A carriage that holds one category (a monitor) has no floor: its device hangs on the mount. */}
      {displayedSurfaces.filter(s => !s.holds).map(s => (
        <Part key={s.level} overlay
          position={[s.origin_x_mm + (s.width_mm - base.width_mm) / 2, s.height_mm - 6 + SURFACE_LIFT_MM,
            (base.depth_mm - s.depth_mm) / 2 - s.origin_y_mm]}
          size={[s.width_mm, 12, s.depth_mm]} color={surfaceColor ?? (plan ? "#35596a" : "#899b9d")} />
      ))}
      {visible.map(item => {
        const { device, surface, height } = item;
        const isSelected = selected === device.id;
        // On a carriage the monitor hangs flat against the mount at the back of the tier, not on a stand.
        const hung = !!surface.holds;
        const footprint = hung ? { width: item.footprint.width, depth: HUNG_PANEL_DEPTH_MM } : item.footprint;
        const position = hung
          ? { ...item.position, rotation_deg: 0, y_mm: surface.depth_mm - HUNG_PANEL_DEPTH_MM / 2 }
          : item.position;
        return <BenchDeviceSlot key={device.id} name={device.name}
          position={position} surface={surface} base={base} footprint={footprint}
          editable={editable} selected={isSelected} neighbours={editable ? visible.filter(other => other !== item) : []}
          onSelect={onInspect ? () => onInspect(device.id) : undefined}
          onMove={onMove ? next => onMove(device.id, next) : undefined}>
          {onInspect && showLabels && (
            <SceneHtml center position={[0, (height ?? Math.max(footprint.width, footprint.depth) * 0.85) + 40,
              footprint.depth / 2 + 40]} zIndexRange={[4, 1]}>
              <button type="button" className="dcim-device-tag" aria-pressed={isSelected}
                title={device.name || device.sku} onClick={() => onInspect(device.id)}>
                {device.name || device.sku}
              </button>
            </SceneHtml>
          )}
          {hung
            ? <HungDevice modelId={surface.mount_visual_model_id} width={footprint.width}
                height={height ?? Math.round(footprint.width * 0.68)} selected={isSelected} />
            : <Instrument device={device} selected={isSelected} footprint={footprint} height={height} editable={editable} />}
        </BenchDeviceSlot>;
      })}
    </group>;
  }

  if (plan) return devicesOnSurface(0, [width, depth]);

  const scale = Math.min(width / base.width_mm, depth / base.depth_mm);
  const w = base.width_mm * scale, d = base.depth_mm * scale;
  const unit = Math.min(w, d);
  const shelfHeight = Math.max(0, ...shelves.map(s => s.height_mm)) * scale;
  const schematic = <>
    <Part size={[w, unit * 0.06, d]} position={[0, unit * 0.03, 0]} color="#b7bdb7" />
    <Part size={[w * 0.94, unit * 0.008, d * 0.86]} position={[0, unit * 0.064, d * 0.015]} color={surfaceColor ?? "#356b68"} />
    <Part size={[w, unit * 0.09, d * 0.05]} position={[0, unit * 0.095, -d * 0.47]} color={metal} />
    {shelfHeight > 0 && [-1, 1].map(side => (
      <Part key={side} size={[0.045, shelfHeight, 0.045]}
        position={[side * (w / 2 - 0.035), unit * 0.068 + shelfHeight / 2, -d / 2 + 0.032]} color="#738a9a" />
    ))}
    {devicesOnSurface(unit * 0.068, [w, d])}
  </>;
  return <group name={bench.name}>
    {model ? <ImportedModel model={model} dimensions={[w, unit * 0.8, d]} fallback={schematic}>
      {devicesOnSurface}
    </ImportedModel> : schematic}
  </group>;
}
