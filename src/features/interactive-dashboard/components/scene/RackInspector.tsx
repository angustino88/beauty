import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DetailLevel } from "../../models/DetailLevel";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { getApiErrorMessage, notify } from "@/shared/notifications";
import {
  useGetRackMountCandidatesQuery,
  useMountRackEquipmentMutation,
  useUnmountRackEquipmentMutation,
} from "../../api/dcimTopologyApi";
import type { StorageCompartment } from "../../models/api";
import { rackLayout, type RackLayout } from "../../models/rackZone";
import { LibraryContext, useVisualModel } from "../../models/useVisualModel";
import type { StationData } from "../../types";
import { categoryColor } from "../../utils/categoryColor";
import { findContiguousFreeU } from "../../utils/dcimMetrics";
import { rackShelves, shelfOccupancy, type RackShelf } from "../../utils/rackShelves";
import { heatHex, normalise } from "../../utils/overlays";
import { easeToward } from "../../utils/easing";
import {
  RACK_DEVICE_WIDTH_M,
  rackHeightMismatchMm,
  SCHEMATIC_DOORS,
  rackSize,
  railPlanes,
  schematicRackZone,
} from "../../utils/rackGeometry";
import { rackMovingParts, railPartId, toggleRackPart } from "../../utils/rackMotion";
import { actuatorStopAngles, setActuatorAngle, toggleActuatorSet } from "../../utils/storageLayout";
import { ArticulatedDeviceModel, ArticulatedModel, type ArticulatedModelBounds } from "./ArticulatedModel";
import { ImportedModel } from "../../models/ImportedModel";
import { EquipmentSizeEditor } from "./SizeEditor";
import { RackEditorPanel } from "./RackEditorPanel";
import type { SimulatedStationState } from "../../utils/dcimSimulation";
import type { IDashboardRackItem, RackMountType } from "../../../spaces/room/types";
import { feedLoad, itemPlacement, type RackPlacement, type RackState } from "../../utils/rackPlacement";
import {
  applyOverrides,
  describeEdit,
  placedItem,
  settleOverrides,
  undoRequest,
  type RackEdit,
  type RackOverrides,
  type RackRequest,
} from "../../utils/rackEdits";
import { rackElevationSvg } from "../../utils/rackSvg";
import { SceneText } from "./SceneText";
import { RackRails, SchematicRackShell, type RackFrame } from "./SchematicRack";

type RackView = "iso" | "front" | "rear";
export type RackItems = NonNullable<StationData["rackItems"]>;

const NO_COMPARTMENTS: StorageCompartment[] = [];
const renderNoCompartment = () => null;

function InspectorCamera({ view, frame }: { view: RackView; frame: RackFrame }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const goal = useRef<THREE.Vector3 | null>(null);
  // Far enough for the whole height to fit the 40° field of view, plus half the depth and a margin.
  const reach = (frame.height * 0.5 + 0.2) / Math.tan(THREE.MathUtils.degToRad(20)) + frame.depth * 0.5;
  const centreY = frame.height * 0.5;

  useEffect(() => {
    goal.current =
      view === "front"
        ? new THREE.Vector3(0, centreY, reach)
        : view === "rear"
          ? new THREE.Vector3(0, centreY, -reach)
          : new THREE.Vector3(0.52, 0.22, 0.83).normalize().multiplyScalar(reach).add(new THREE.Vector3(0, centreY, 0));
  }, [view, reach, centreY, frame.height]);

  useFrame((state, delta) => {
    if (!goal.current || !controls.current) return;
    const t = 1 - Math.exp(-delta * 6);
    state.camera.position.lerp(goal.current, t);
    controls.current.target.lerp(new THREE.Vector3(0, centreY, 0), t);
    controls.current.update();
    if (state.camera.position.distanceToSquared(goal.current) < 1e-4) {
      goal.current = null;
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={[0, centreY, 0]}
      minDistance={0.8}
      maxDistance={reach * 2.6}
      maxPolarAngle={Math.PI * 0.54}
      onStart={() => {
        goal.current = null;
      }}
    />
  );
}

/** Tells the dialog whether the loaded rack model has 19-inch rails (from inside the model's render callback). */
function RailZone({ railed, onChange }: { railed: boolean; onChange: (railless: boolean) => void }) {
  useEffect(() => onChange(!railed), [railed, onChange]);
  return null;
}

/** A hinged door leaf that eases open and closed like `ArticulatedModel`'s doors. */
/** Rack-mount depth used when the API does not say (most 1U-2U servers are 600-800 mm deep). */
const DEFAULT_UNIT_DEPTH_M = 0.7;

/** The fallback body of a device with no 3D model: a chassis with its front panel, ports and status LEDs. */
function UnitBox({
  item,
  h,
  width = RACK_DEVICE_WIDTH_M,
  depth,
  faceSign,
  isRear,
  selected,
  thermalColor,
}: {
  item: RackItems[number];
  h: number;
  width?: number;
  depth: number;
  faceSign: number;
  isRear: boolean;
  selected: boolean;
  thermalColor: string | null;
}) {
  // A narrow unit on a shelf keeps its ports and lights on its own front.
  const k = width / RACK_DEVICE_WIDTH_M;
  const bodyW = (RACK_DEVICE_WIDTH_M - 0.034) * k;
  const accent = categoryColor(item.category);
  const isSwitch = /switch|network|patch|router/i.test(`${item.category ?? ""} ${item.name}`);
  return (
    <>
      <mesh position={[0, 0, -faceSign * (depth / 2)]} castShadow receiveShadow>
        <boxGeometry args={[bodyW, h, depth]} />
        <meshStandardMaterial
          color={thermalColor ?? (selected ? "#1d3a5c" : "#162436")}
          metalness={0.65}
          roughness={0.4}
          emissive={selected ? "#38bdf8" : (thermalColor ?? "#000000")}
          emissiveIntensity={selected ? 0.38 : thermalColor ? 0.25 : 0}
        />
      </mesh>
      {/* Front panel with ears across the full 482.6 mm. */}
      <mesh position={[0, 0, faceSign * 0.004]}>
        <boxGeometry args={[width, h, 0.008]} />
        <meshStandardMaterial color="#0f1b2b" metalness={0.5} roughness={0.45} />
      </mesh>
      {(isSwitch ? Array.from({ length: 8 }, (_, idx) => idx) : Array.from({ length: 4 }, (_, idx) => idx)).map((idx) => (
        <mesh
          key={idx}
          position={
            isSwitch ? [(-0.14 + idx * 0.04) * k, -h * 0.12, faceSign * 0.01] : [(-0.15 + idx * 0.095) * k, -h * 0.16, faceSign * 0.01]
          }
        >
          <boxGeometry args={isSwitch ? [0.026 * k, Math.min(0.016, h * 0.34), 0.006] : [0.08 * k, Math.min(0.018, h * 0.26), 0.005]} />
          <meshStandardMaterial
            color={isSwitch ? "#38bdf8" : "#24384e"}
            emissive={isSwitch ? "#38bdf8" : "#000000"}
            emissiveIntensity={isSwitch ? 0.45 : 0}
            metalness={0.7}
            roughness={0.35}
          />
        </mesh>
      ))}
      <mesh position={[-bodyW / 2 + 0.03 * k, 0, faceSign * 0.011]}>
        <boxGeometry args={[0.018 * k, h * 0.72, 0.006]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.2} toneMapped={false} />
      </mesh>
      <mesh position={[bodyW / 2 - 0.03 * k, 0, faceSign * 0.011]}>
        <boxGeometry args={[0.014 * k, Math.min(0.014, h * 0.35), 0.006]} />
        <meshStandardMaterial color="#34d399" emissive="#34d399" emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
      <SceneText
        position={[0, h * 0.12, faceSign * 0.013]}
        rotation={[0, isRear ? Math.PI : 0, 0]}
        fontSize={Math.min(0.029, h * 0.38) * k}
        color={selected ? "#e0f2fe" : "#cbd5e1"}
        anchorX="center"
        anchorY="middle"
      >
        {(item.name || item.sku).slice(0, 18)}
      </SceneText>
    </>
  );
}

/**
 * A mounted device at its units and face. On slide rails it slides out of its face when open; on ears or a shelf
 * it stays put, and on a shelf it sits back by its shelf offset. It is drawn with its own 3D model (front face on
 * the ear plane, depth not scaled) and falls back to a box.
 */
function MountedUnit({
  item,
  layout,
  frame,
  extended,
  deviceOpen,
  onToggleDeviceActuator,
  selected,
  thermalColor,
  onSelect,
}: {
  item: RackItems[number];
  layout: RackLayout;
  frame: RackFrame;
  extended: boolean;
  deviceOpen: ReadonlySet<string>;
  onToggleDeviceActuator: (equipmentId: number, nodeName: string) => void;
  selected: boolean;
  thermalColor: string | null;
  onSelect: (id: number) => void;
}) {
  const isRear = (item.rack_face || "front").toLowerCase() === "rear";
  const faceSign = isRear ? -1 : 1;
  const { front, rear, railDepth } = railPlanes(frame.depth);
  const mountType = item.mount_type ?? "rails";
  const offset = mountType === "shelf" ? (item.shelf_offset_mm ?? 0) / 1000 : 0;
  const earZ = (isRear ? rear : front) - faceSign * offset;
  const slotHeight = Math.max(0.01, item.rack_unit_height * layout.pitch - 0.0008);
  // Anything on rails or ears fills its units; a unit standing on a shelf keeps its own width and height.
  const real = item.size_mm;
  const onShelf = mountType === "shelf" ? real : null;
  const width = onShelf?.width ? Math.min(onShelf.width / 1000, RACK_DEVICE_WIDTH_M) : RACK_DEVICE_WIDTH_M;
  const h = onShelf?.height ? Math.min(onShelf.height / 1000, slotHeight) : slotHeight;
  const y = layout.bottom + (item.rack_unit - 1) * layout.pitch + (item.rack_unit_height * layout.pitch - (slotHeight - h)) / 2;
  const knownDepth = item.depth_mm ?? real?.depth ?? null;
  const depth = Math.min(knownDepth ? knownDepth / 1000 : Math.min(railDepth * 0.9, DEFAULT_UNIT_DEPTH_M), railDepth);
  const exactAxes = useMemo(
    () => [Boolean(onShelf?.width), Boolean(onShelf?.height), Boolean(knownDepth)] as const,
    [onShelf, knownDepth],
  );
  // With no known depth a deep limit leaves the depth to the model's own proportions.
  const modelSize: [number, number, number] = [width, h, knownDepth ? depth : 3];
  const travel = Math.min(depth * 0.75, 0.6);
  const model = useVisualModel(item.visual_model_id);
  const hasDeviceActuators = Boolean(model?.storageSpec?.actuators?.length);
  const slide = useRef<THREE.Group>(null);
  const target = extended && mountType === "rails" ? faceSign * travel : 0;
  useFrame((_state, delta) => {
    const node = slide.current;
    if (node) node.position.z = easeToward(node.position.z, target, delta);
  });
  const box = (
    <UnitBox item={item} h={h} width={width} depth={depth} faceSign={faceSign} isRear={isRear} selected={selected} thermalColor={thermalColor} />
  );
  const fallbackWrapped = (
    <group rotation={[0, isRear ? Math.PI : 0, 0]} position={[0, h / 2, 0]}>
      {box}
    </group>
  );

  return (
    <group position={[0, y, earZ]}>
      <group
        ref={slide}
        name={`rack-item-${item.equipment_id}`}
        userData={{ mountType, modelled: Boolean(model), articulated: hasDeviceActuators }}
        onClick={(e) => {
          if (e.delta < 5) {
            e.stopPropagation();
            onSelect(item.equipment_id);
          }
        }}
      >
        {model ? (
          <>
            <group position={[0, -h / 2, 0]} rotation={[0, isRear ? Math.PI : 0, 0]}>
              {hasDeviceActuators ? (
                <ArticulatedDeviceModel
                  model={model}
                  anchor="front"
                  dimensions={modelSize}
                  exactAxes={exactAxes}
                  openNodes={deviceOpen}
                  onToggleActuator={(nodeName) => onToggleDeviceActuator(item.equipment_id, nodeName)}
                  fallback={fallbackWrapped}
                />
              ) : (
                <ImportedModel model={model} anchor="front" dimensions={modelSize} exactAxes={exactAxes} fallback={fallbackWrapped} />
              )}
            </group>
            {(selected || thermalColor) && (
              <mesh position={[0, 0, faceSign * 0.006]}>
                <boxGeometry args={[width + 0.01, h + 0.006, 0.004]} />
                <meshBasicMaterial color={selected ? "#38bdf8" : (thermalColor ?? "#38bdf8")} transparent opacity={0.35} depthWrite={false} />
              </mesh>
            )}
          </>
        ) : (
          box
        )}
      </group>
    </group>
  );
}

/** A 0U unit (a vertical PDU) in its side channel at the rear, between the rear rails and the side panel. */
function ZeroUUnit({
  item,
  layout,
  frame,
  selected,
  onSelect,
}: {
  item: RackItems[number];
  layout: RackLayout;
  frame: RackFrame;
  selected: boolean;
  onSelect: (id: number) => void;
}) {
  const { rear, front } = railPlanes(frame.depth);
  const isRear = (item.rack_face || "rear") === "rear";
  const side = item.zero_u_side === "right" ? 1 : -1;
  const x = side * (frame.width / 2 - 0.045);
  const z = isRear ? rear - 0.07 : front + 0.03;
  const h = item.rack_unit_height * layout.pitch;
  const y = layout.bottom + (item.rack_unit - 1) * layout.pitch + h / 2;
  const outlets = Math.max(2, Math.floor(h / 0.09));
  const model = useVisualModel(item.visual_model_id);
  const procedural = (
    <>
      <mesh castShadow>
        <boxGeometry args={[0.052, h, 0.055]} />
        <meshStandardMaterial
          color={selected ? "#7c2d12" : "#1f2937"}
          emissive={selected ? "#f59e0b" : "#000000"}
          emissiveIntensity={selected ? 0.4 : 0}
          metalness={0.5}
          roughness={0.45}
        />
      </mesh>
      {Array.from({ length: outlets }, (_, idx) => (
        <mesh key={idx} position={[-side * 0.027, -h / 2 + ((idx + 0.5) / outlets) * h, 0]}>
          <boxGeometry args={[0.004, 0.03, 0.03]} />
          <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.5} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
  return (
    <group
      name={`rack-item-${item.equipment_id}`}
      userData={{ mountType: "zero_u", modelled: Boolean(model) }}
      position={[x, y, z]}
      onClick={(e) => {
        if (e.delta < 5) {
          e.stopPropagation();
          onSelect(item.equipment_id);
        }
      }}
    >
      {model ? (
        <group position={[0, -h / 2, 0]} rotation={[0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
          <ImportedModel
            model={model}
            dimensions={[0.06, h, 0.065]}
            fallback={
              <group position={[0, h / 2, 0]} rotation={[0, side > 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
                {procedural}
              </group>
            }
          />
        </group>
      ) : (
        procedural
      )}
    </group>
  );
}

/** Everything inside the rack frame: rails, free blocks, shelves and mounted units, placed by `rackLayout`. */
export function RackInterior({
  units,
  layout,
  frame,
  items,
  shelves,
  onInspectBench,
  selectedId,
  onSelect,
  openParts,
  deviceOpenNodes,
  onToggleDeviceActuator,
  thermalTint,
  showFreeBlocks,
  showBlanking = false,
  editMode,
  faceFilter,
  onPickFreeU,
}: {
  units: number;
  layout: RackLayout;
  frame: RackFrame;
  items: RackItems;
  /** Benches mounted as shelves; their units count as used on both faces. */
  shelves: RackShelf[];
  onInspectBench?: (benchId: number) => void;
  selectedId: number | null;
  onSelect: (id: number) => void;
  openParts: ReadonlySet<string>;
  deviceOpenNodes?: ReadonlyMap<number, ReadonlySet<string>>;
  onToggleDeviceActuator?: (equipmentId: number, nodeName: string) => void;
  thermalTint: boolean;
  showFreeBlocks: boolean;
  showBlanking?: boolean;
  editMode: boolean;
  faceFilter: "front" | "rear";
  onPickFreeU?: (startU: number) => void;
}) {
  const freeRanges = useMemo(
    () => findContiguousFreeU(units, [...items, ...shelfOccupancy(shelves)], faceFilter),
    [units, items, shelves, faceFilter],
  );
  const frontFreeRanges = useMemo(
    () => (showBlanking ? findContiguousFreeU(units, [...items, ...shelfOccupancy(shelves)], "front") : []),
    [showBlanking, units, items, shelves],
  );
  const maxPower = useMemo(() => Math.max(500, ...items.map((item) => item.power_draw_w ?? 0)), [items]);
  const { front, rear } = railPlanes(frame.depth);
  const shelfDepth = front - rear;
  const noopDeviceToggle = useCallback(() => {}, []);
  const emptyNodeSet = useMemo<ReadonlySet<string>>(() => new Set(), []);

  return (
    <group name="rack-interior">
      <RackRails units={units} layout={layout} frame={frame} />

      {showBlanking &&
        frontFreeRanges.flatMap((range) =>
          Array.from({ length: range.sizeU }, (_, offset) => {
            const u = range.startU + offset;
            const y = layout.bottom + (u - 1) * layout.pitch + layout.pitch / 2;
            return (
              <group key={`blank-${u}`} name={`blanking-panel-u${u}`} position={[0, y, front - 0.002]}>
                <mesh>
                  <boxGeometry args={[RACK_DEVICE_WIDTH_M, layout.pitch - 0.0014, 0.008]} />
                  <meshStandardMaterial color="#111924" metalness={0.45} roughness={0.62} />
                </mesh>
                <mesh position={[0, 0, 0.0046]}>
                  <boxGeometry args={[RACK_DEVICE_WIDTH_M - 0.08, 0.004, 0.0016]} />
                  <meshStandardMaterial color="#1f2d3d" metalness={0.5} roughness={0.5} />
                </mesh>
              </group>
            );
          }),
        )}

      {(showFreeBlocks || editMode) &&
        freeRanges.map((range) => {
          const h = range.sizeU * layout.pitch * 0.96;
          const y = layout.bottom + (range.startU - 1) * layout.pitch + (range.sizeU * layout.pitch) / 2;
          const z = faceFilter === "rear" ? rear - 0.016 : front + 0.016;
          return (
            <group
              key={`free-${range.startU}`}
              position={[0, y, z]}
              onClick={
                editMode && onPickFreeU
                  ? (e) => {
                      if (e.delta < 5) {
                        e.stopPropagation();
                        onPickFreeU(range.startU);
                      }
                    }
                  : undefined
              }
            >
              <mesh>
                <boxGeometry args={[RACK_DEVICE_WIDTH_M - 0.03, h, 0.012]} />
                <meshBasicMaterial
                  color={editMode ? "#34d399" : "#10b981"}
                  transparent
                  opacity={editMode ? 0.28 : 0.16}
                  depthWrite={false}
                />
              </mesh>
              {range.sizeU >= 2 && (
                <SceneText
                  position={[0, 0, faceFilter === "rear" ? -0.012 : 0.012]}
                  rotation={[0, faceFilter === "rear" ? Math.PI : 0, 0]}
                  fontSize={0.03}
                  color="#6ee7b7"
                  anchorX="center"
                  anchorY="middle"
                >
                  {editMode
                    ? `CLICK TO PLACE · U${range.startU}–${range.endU}`
                    : `${range.sizeU}U FREE (U${range.startU}–${range.endU})`}
                </SceneText>
              )}
            </group>
          );
        })}

      {/* Benches mounted as shelves: a plate across the rails at their bottom unit, with a front lip. */}
      {shelves.map((shelf) => {
        const y = layout.bottom + (shelf.unit - 1) * layout.pitch;
        return (
          <group
            key={`shelf-${shelf.bench.id}`}
            position={[0, y, (front + rear) / 2]}
            onClick={(e) => {
              if (e.delta < 5) {
                e.stopPropagation();
                onInspectBench?.(shelf.bench.id);
              }
            }}
          >
            <mesh position={[0, 0.008, 0]} castShadow receiveShadow>
              <boxGeometry args={[RACK_DEVICE_WIDTH_M - 0.02, 0.016, shelfDepth]} />
              <meshStandardMaterial color={shelf.positionSet ? "#8a9aab" : "#b98a3a"} metalness={0.6} roughness={0.45} />
            </mesh>
            <mesh position={[0, Math.min(layout.pitch * 0.4, 0.03), shelfDepth / 2]}>
              <boxGeometry args={[RACK_DEVICE_WIDTH_M, Math.min(layout.pitch * 0.8, 0.06), 0.01]} />
              <meshStandardMaterial color="#6b7c8d" metalness={0.6} roughness={0.45} />
            </mesh>
            {shelf.bench.equipment.slice(0, 4).map((device, index, list) => (
              <mesh
                key={device.id}
                position={[
                  ((index + 0.5) / list.length - 0.5) * (RACK_DEVICE_WIDTH_M - 0.08),
                  0.016 + Math.min(layout.pitch * shelf.height * 0.35, 0.06),
                  0,
                ]}
                castShadow
              >
                <boxGeometry
                  args={[
                    ((RACK_DEVICE_WIDTH_M - 0.08) / list.length) * 0.8,
                    Math.min(layout.pitch * shelf.height * 0.7, 0.12),
                    shelfDepth * 0.6,
                  ]}
                />
                <meshStandardMaterial color="#1f2f45" metalness={0.4} roughness={0.5} />
              </mesh>
            ))}
          </group>
        );
      })}

      {items.map((item) =>
        item.mount_type === "zero_u" ? (
          <ZeroUUnit
            key={item.equipment_id}
            item={item}
            layout={layout}
            frame={frame}
            selected={selectedId === item.equipment_id}
            onSelect={onSelect}
          />
        ) : (
        <MountedUnit
          key={item.equipment_id}
          item={item}
          layout={layout}
          frame={frame}
          extended={openParts.has(railPartId(item.equipment_id))}
          deviceOpen={deviceOpenNodes?.get(item.equipment_id) ?? emptyNodeSet}
          onToggleDeviceActuator={onToggleDeviceActuator ?? noopDeviceToggle}
          selected={selectedId === item.equipment_id}
          thermalColor={
            thermalTint && item.power_draw_w != null ? heatHex(normalise(item.power_draw_w, [0, maxPower])) : null
          }
          onSelect={onSelect}
        />
        ),
      )}
    </group>
  );
}

const MOUNT_LABELS: Record<RackMountType, string> = {
  rails: "Rails",
  shelf: "On a shelf",
  ears: "Ears (fixed)",
  zero_u: "0U side channel",
};

export function RackInspector({
  station,
  roomId,
  canEdit = false,
  initialEquipmentId,
  simState,
  onClose,
  onInspectBench,
}: {
  station: StationData;
  roomId?: number;
  canEdit?: boolean;
  initialEquipmentId?: number | null;
  /** The station's power simulation: which feeds are live. */
  simState?: SimulatedStationState;
  onClose: () => void;
  /** Opens the bench inspector for a shelf. */
  onInspectBench?: (benchId: number) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const library = useContext(LibraryContext);
  const units = station.capacity?.rack_units ?? 42;
  const serverItems = useMemo(() => station.rackItems ?? [], [station.rackItems]);
  // Optimistic edits show at once and are dropped when the room layout reloads with them (or rolled back).
  const [overrides, setOverrides] = useState<RackOverrides>(() => new Map());
  const [settledFor, setSettledFor] = useState(serverItems);
  if (settledFor !== serverItems) {
    setSettledFor(serverItems);
    setOverrides((current) => settleOverrides(current, serverItems));
  }
  const items = useMemo(() => applyOverrides(serverItems, overrides), [serverItems, overrides]);
  const shelves = useMemo(() => rackShelves(units, station.slots, items), [units, station.slots, items]);
  const [selectedId, setSelectedId] = useState<number | null>(
    initialEquipmentId ?? items[0]?.equipment_id ?? null,
  );
  const [view, setView] = useState<RackView>("iso");
  const [xray, setXray] = useState(false);
  const [thermalTint, setThermalTint] = useState(false);
  const [showFree, setShowFree] = useState(true);
  const [showBlanking, setShowBlanking] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [actuatorAngles, setActuatorAngles] = useState<ReadonlyMap<string, number>>(() => new Map());
  const [deviceOpenNodes, setDeviceOpenNodes] = useState<ReadonlyMap<number, ReadonlySet<string>>>(() => new Map());

  // Real size: the station layout and its units; a backend shell is drawn at its own size once loaded.
  const model = useVisualModel(station.visualModelId);
  const size = useMemo(() => rackSize(station.sizeMm, units), [station.sizeMm, units]);
  const schematicFrame = useMemo(
    () => ({ width: size.width, depth: size.depth, height: size.height }),
    [size],
  );
  const [shellFrame, setShellFrame] = useState<RackFrame | null>(null);
  const handleShellBounds = useCallback((bounds: ArticulatedModelBounds) => {
    setShellFrame({ width: bounds.width, depth: bounds.depth, height: bounds.height });
  }, []);
  const shellLoaded = Boolean(model && shellFrame);
  const frame = shellLoaded && shellFrame ? shellFrame : schematicFrame;
  // A loaded shell without a rail zone is a shelf cabinet: it has no 19-inch rails to draw units on.
  const [railless, setRailless] = useState(false);
  const heightMismatchMm = rackHeightMismatchMm(size.stationHeight, frame.height);

  // Moving parts: the shell's door hinges (or the schematic doors) and one slide rail per device.
  const shellActuators = model?.storageSpec?.actuators;
  const parts = useMemo(
    () => rackMovingParts(shellLoaded ? (shellActuators ?? []) : SCHEMATIC_DOORS, items),
    [shellLoaded, shellActuators, items],
  );
  const [openParts, setOpenParts] = useState<ReadonlySet<string>>(
    () => new Set(["door_front", "door_rear", "door_rear_left", "door_rear_right"]),
  );
  const [motionNote, setMotionNote] = useState<string | null>(null);
  const togglePart = useCallback(
    (id: string) => {
      if (!parts.some((part) => part.id === id)) {
        // Not a door or a device (a side panel, a drawer in a custom shell): ArticulatedModel moves it, after
        // what it requires.
        setOpenParts((open) => toggleActuatorSet(open, id, shellActuators ?? [], false));
        return;
      }
      const result = toggleRackPart(id, openParts, parts);
      setMotionNote(result.check.ok ? null : result.check.reason);
      setOpenParts(result.open);
    },
    [parts, openParts, shellActuators],
  );
  const handleSetShellAngle = useCallback(
    (nodeName: string, angleDeg: number) => {
      const next = setActuatorAngle(openParts, actuatorAngles, nodeName, angleDeg, shellActuators ?? [], false);
      setOpenParts(next.open);
      setActuatorAngles(next.angles);
      setMotionNote(null);
    },
    [openParts, actuatorAngles, shellActuators],
  );
  const handleToggleDeviceActuator = useCallback(
    (equipmentId: number, nodeName: string) => {
      const item = items.find((i) => i.equipment_id === equipmentId);
      const devModel = item?.visual_model_id != null ? library.get(item.visual_model_id) : undefined;
      const devActuators = devModel?.storageSpec?.actuators;
      setDeviceOpenNodes((prev) => {
        const next = new Map(prev);
        const cur = next.get(equipmentId) ?? new Set<string>();
        if (devActuators?.length) {
          next.set(equipmentId, toggleActuatorSet(cur, nodeName, devActuators, false));
        } else {
          const updated = new Set(cur);
          if (updated.has(nodeName)) updated.delete(nodeName);
          else updated.add(nodeName);
          next.set(equipmentId, updated);
        }
        return next;
      });
    },
    [items, library],
  );

  const [mountEquipment, { isLoading: mounting }] = useMountRackEquipmentMutation();
  const [unmountEquipment, { isLoading: unmounting }] = useUnmountRackEquipmentMutation();
  const { data: candidates = [] } = useGetRackMountCandidatesQuery({}, { skip: !editMode || !canEdit });

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const selectedItem = items.find((i) => i.equipment_id === selectedId) ?? null;

  const selectItem = (eqId: number | null) => setSelectedId(eqId);

  const faceFilter: "front" | "rear" = view === "rear" ? "rear" : "front";
  const freeRanges = useMemo(
    () => findContiguousFreeU(units, [...items, ...shelfOccupancy(shelves)], faceFilter),
    [units, items, shelves, faceFilter],
  );
  const maxFreeU = freeRanges.reduce((best, r) => Math.max(best, r.sizeU), 0);
  const powerRated = station.capacity?.power_capacity_w ?? 0;

  const mountedIds = useMemo(() => new Set(items.map((i) => i.equipment_id)), [items]);
  const unmountedCandidates = useMemo(
    () => candidates.filter((c) => !mountedIds.has(c.id)),
    [candidates, mountedIds],
  );

  const rackState: RackState = useMemo(
    () => ({
      units,
      depthMm: station.sizeMm?.depth_mm ?? null,
      items,
      shelves: shelves.map((shelf) => ({ unit: shelf.unit, height: shelf.height, name: shelf.bench.name })),
      powerCapacityW: station.capacity?.power_capacity_w ?? null,
      maxLoadKg: station.capacity?.max_load_kg ?? null,
      loadInstalledKg: station.capacity?.load_installed_kg ?? 0,
    }),
    [units, station.sizeMm, items, shelves, station.capacity],
  );

  // Every change is one call, shown at once and rolled back if the server refuses it; the last ones can be undone.
  const [history, setHistory] = useState<RackEdit[]>([]);
  const busy = mounting || unmounting;
  const send = async (request: RackRequest) => {
    if (request.kind === "unmount") {
      await unmountEquipment({ equipmentId: request.equipmentId, roomId }).unwrap();
      return;
    }
    const { placement } = request;
    await mountEquipment({
      equipmentId: request.equipmentId,
      roomId,
      body: {
        station_id: station.id,
        rack_unit: placement.unit,
        rack_unit_height: placement.height,
        rack_face: placement.face,
        mount_type: placement.mountType,
        zero_u_side: placement.mountType === "zero_u" ? (placement.zeroUSide ?? "") : "",
        depth_mm: placement.depthMm ?? null,
        shelf_offset_mm: placement.mountType === "shelf" ? (placement.shelfOffsetMm ?? null) : null,
      },
    }).unwrap();
  };
  const apply = async (edit: RackEdit, request: RackRequest, { undo = false } = {}) => {
    const previous = overrides;
    setOverrides((current) => new Map(current).set(edit.equipmentId, edit.after));
    try {
      await send(request);
      setHistory((current) => (undo ? current.slice(0, -1) : [...current.slice(-9), edit]));
      notify.success(undo ? `Undone: ${describeEdit({ ...edit, before: edit.after, after: edit.before })}` : describeEdit(edit));
    } catch (err: unknown) {
      setOverrides((current) => {
        const next = new Map(current);
        if (previous.has(edit.equipmentId)) next.set(edit.equipmentId, previous.get(edit.equipmentId) ?? null);
        else next.delete(edit.equipmentId);
        return next;
      });
      notify.error(undo ? "Unable to undo" : "The rack was not changed", {
        description: getApiErrorMessage(err, "The rack units may have been taken. The view shows the rack as saved."),
      });
    }
  };
  const place = (unit: { equipmentId: number; name: string; item: IDashboardRackItem | null }, placement: RackPlacement) => {
    const candidate = unmountedCandidates.find((option) => option.id === unit.equipmentId);
    const base = unit.item ?? {
      equipment_id: unit.equipmentId,
      sku: candidate?.sku ?? "",
      name: unit.name,
      category: null,
      power_draw_w: null,
    };
    const after = placedItem(base, placement);
    void apply({ equipmentId: unit.equipmentId, name: unit.name, before: unit.item, after }, {
      kind: "mount",
      equipmentId: unit.equipmentId,
      placement,
    });
    setSelectedId(unit.equipmentId);
  };
  const unmount = (item: IDashboardRackItem) => {
    void apply(
      { equipmentId: item.equipment_id, name: item.name || item.sku, before: item, after: null },
      { kind: "unmount", equipmentId: item.equipment_id },
    );
    setSelectedId(null);
  };
  const lastEdit = history.at(-1) ?? null;
  const undo = () => {
    if (!lastEdit) return;
    const request = undoRequest(lastEdit);
    const after = request.kind === "mount" ? placedItem(lastEdit.after ?? lastEdit.before!, request.placement) : null;
    void apply({ ...lastEdit, before: lastEdit.after, after }, request, { undo: true });
  };

  const exportSvg = () => {
    const svg = rackElevationSvg({
      name: station.name,
      units,
      items,
      shelves: rackState.shelves,
      location: station.slotCode ? `Slot ${station.slotCode}` : undefined,
    });
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${station.name.replace(/[^\w.-]+/g, "_")}-elevation.svg`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const feeds = feedLoad(items, station.capacity?.power_capacity_w ?? null);

  return (
    <dialog
      ref={ref}
      className="dcim-bench-dialog dcim-rack-dialog"
      aria-label={`${station.name} 3D Rack Elevation`}
      onCancel={onClose}
    >
      <header>
        <div>
          <small>
            3D RACK ELEVATION · {units}U · SLOT {station.slotCode ?? "UNPLACED"} · A/B rPDU RAILS
          </small>
          <h2>{station.name}</h2>
        </div>
        <div className="dcim-inspector-controls">
          {(["iso", "front", "rear"] as const).map((v) => (
            <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>
              {v === "iso" ? "3D" : v === "front" ? "Front" : "Rear"}
            </button>
          ))}
          <button aria-pressed={xray} onClick={() => setXray((x) => !x)}>
            X-Ray
          </button>
          <button aria-pressed={thermalTint} onClick={() => setThermalTint((t) => !t)}>
            Watts
          </button>
          <button aria-pressed={showFree} onClick={() => setShowFree((f) => !f)}>
            Free U
          </button>
          <button aria-pressed={showBlanking} onClick={() => setShowBlanking((b) => !b)}>
            Blanking
          </button>
          {canEdit && (
            <button aria-pressed={editMode} onClick={() => setEditMode((e) => !e)}>
              {editMode ? "Done Editing" : "Edit Rack"}
            </button>
          )}
          <button type="button" data-testid="rack-export-svg" onClick={exportSvg}>
            Export SVG
          </button>
          <button autoFocus onClick={onClose}>
            Close
          </button>
        </div>
      </header>

      <div className="dcim-bench-canvas" data-arranging={editMode || undefined}>
        {editMode && (
          <p className="dcim-bench-hint" role="status">
            {selectedItem
              ? `Selected ${selectedItem.name || selectedItem.sku}: click a green free block in 3D to move it there, or drag it on the unit list.`
              : "Click a mounted unit to move it, or choose a unit below to mount."}
          </p>
        )}
        <Canvas camera={{ position: [2.2, 1.28, 2.85], fov: 40 }} shadows dpr={[1, 2]}>
          <DetailLevel detail>
            <color attach="background" args={["#0b1523"]} />
            <Environment resolution={256} frames={1}>
              <Lightformer form="rect" intensity={2.4} color="#dceeff" position={[0, 4, 2]} scale={[6, 6, 1]} />
              <Lightformer form="rect" intensity={1.4} color="#7dd3fc" position={[4, 2, 2]} rotation-y={-Math.PI / 2} scale={[4, 4, 1]} />
              <Lightformer form="rect" intensity={1.2} color="#6ee7f9" position={[-3, 2, -2]} rotation-y={Math.PI / 2} scale={[4, 3, 1]} />
            </Environment>
            <ambientLight intensity={0.65} />
            <hemisphereLight args={["#dbeafe", "#273b54", 1.1]} />
            <directionalLight position={[3, 5, 4]} intensity={2.0} castShadow />
            <directionalLight position={[-3, 3, -4]} intensity={1.0} color="#93c5fd" />
            {(() => {
              const interior = (layout: RackLayout, drawn: RackFrame) => (
                <RackInterior
                  units={units}
                  layout={layout}
                  frame={drawn}
                  items={items}
                  selectedId={selectedId}
                  onSelect={selectItem}
                  openParts={openParts}
                  deviceOpenNodes={deviceOpenNodes}
                  onToggleDeviceActuator={handleToggleDeviceActuator}
                  thermalTint={thermalTint}
                  showFreeBlocks={showFree}
                  showBlanking={showBlanking}
                  editMode={editMode}
                  faceFilter={faceFilter}
                  shelves={shelves}
                  onInspectBench={onInspectBench}
                  onPickFreeU={(startU) => {
                    if (!selectedItem || busy) return;
                    place(
                      { equipmentId: selectedItem.equipment_id, name: selectedItem.name || selectedItem.sku, item: selectedItem },
                      { ...itemPlacement(selectedItem), unit: startU },
                    );
                  }}
                />
              );
              const schematic = (
                <group>
                  <SchematicRackShell frame={schematicFrame} openParts={openParts} xray={xray} onTogglePart={togglePart} />
                  {interior(rackLayout(units, schematicFrame.height, schematicRackZone(units)), schematicFrame)}
                </group>
              );
              return model ? (
                <ArticulatedModel
                  model={model}
                  compartments={NO_COMPARTMENTS}
                  actuators={model.storageSpec?.actuators ?? []}
                  openNodes={openParts}
                  actuatorAngles={actuatorAngles}
                  xray={xray}
                  onToggleActuator={togglePart}
                  onBoundsReady={handleShellBounds}
                  renderCompartment={renderNoCompartment}
                  fallback={schematic}
                >
                  {(rack, bounds) =>
                    rack.zone ? (
                      <>
                        <RailZone railed onChange={setRailless} />
                        {interior(rackLayout(units, bounds.height, rack.zone, rack.scale, rack.floor), {
                          width: bounds.width,
                          depth: bounds.depth,
                          height: bounds.height,
                        })}
                      </>
                    ) : (
                      // A shelf cabinet (no 19-inch rails in its model): draw it as designed, with no rails or units.
                      <RailZone railed={false} onChange={setRailless} />
                    )
                  }
                </ArticulatedModel>
              ) : (
                schematic
              );
            })()}
            <ContactShadows position={[0, 0.002, 0]} scale={4} blur={2.2} opacity={0.6} color="#020617" />
            <InspectorCamera view={view} frame={frame} />
          </DetailLevel>
        </Canvas>
      </div>

      {editMode && canEdit && (
        <RackEditorPanel
          rack={rackState}
          candidates={unmountedCandidates}
          selectedItem={selectedItem}
          onSelectItem={selectItem}
          busy={busy}
          lastEdit={lastEdit}
          onPlace={place}
          onUnmount={unmount}
          onUndo={undo}
        />
      )}

      <footer className="dcim-rack-dialog-footer">
        <div className="dcim-rack-dialog-size" data-testid="rack-size">
          <span>
            {Math.round(frame.width * 1000)} × {Math.round(frame.depth * 1000)} mm · {units}U ·{" "}
            {Math.round(frame.height * 1000)} mm tall{shellLoaded ? " (rack model)" : ""}
          </span>
          {shellLoaded && railless && (
            <span className="dcim-rack-dialog-warning" role="note" data-testid="rack-railless">
              This rack model is a shelf cabinet with no 19-inch rails, so mounted units are listed, not drawn. Its
              shelves and trays are the bench&apos;s tiers: open the bench to arrange them.
            </span>
          )}
          {heightMismatchMm != null && (
            <span className="dcim-rack-dialog-warning" role="note">
              Station height is {Math.round((size.stationHeight ?? 0) * 1000)} mm, but a {units}U rack is{" "}
              {Math.round(frame.height * 1000)} mm. Drawn at the rack&apos;s own size.
            </span>
          )}
        </div>
        <div className="dcim-rack-dialog-parts" role="group" aria-label="Moving parts">
          <span>Moving parts</span>
          {parts
            .filter((part) => part.kind === "door")
            .map((part) => {
              const shellAct = shellLoaded ? shellActuators?.find((a) => a.node === part.id) : undefined;
              const stops = shellAct ? actuatorStopAngles(shellAct) : [];
              const isOpen = openParts.has(part.id);
              const activeAngle = isOpen ? (actuatorAngles.get(part.id) ?? shellAct?.open_angle_deg ?? 0) : 0;
              return (
                <span key={part.id} className="dcim-rack-part-group">
                  <button
                    type="button"
                    aria-pressed={isOpen}
                    onClick={() => togglePart(part.id)}
                  >
                    {isOpen ? `Close ${part.label.toLowerCase()}` : `Open ${part.label.toLowerCase()}`}
                  </button>
                  {stops.length > 1 &&
                    stops.map((deg) => (
                      <button
                        key={deg}
                        type="button"
                        className="dcim-snap-pill"
                        aria-pressed={isOpen && Math.abs(activeAngle - deg) < 0.5}
                        onClick={() => handleSetShellAngle(part.id, deg)}
                      >
                        {Math.abs(Math.round(deg))}°
                      </button>
                    ))}
                </span>
              );
            })}
          {(shellLoaded ? (shellActuators ?? []) : [])
            .filter((act) => act.kind === "detach")
            .map((act) => {
              const label = act.node.includes("left") ? "left side panel" : act.node.includes("right") ? "right side panel" : act.node;
              return (
                <button
                  type="button"
                  key={act.node}
                  aria-pressed={openParts.has(act.node)}
                  onClick={() => togglePart(act.node)}
                >
                  {openParts.has(act.node) ? `Refit ${label}` : `Remove ${label}`}
                </button>
              );
            })}
          {selectedItem && (
            <button
              type="button"
              aria-pressed={openParts.has(railPartId(selectedItem.equipment_id))}
              onClick={() => togglePart(railPartId(selectedItem.equipment_id))}
            >
              {openParts.has(railPartId(selectedItem.equipment_id))
                ? `Slide ${selectedItem.name || selectedItem.sku} in`
                : `Slide ${selectedItem.name || selectedItem.sku} out`}
            </button>
          )}
          {(() => {
            if (!selectedItem || selectedItem.visual_model_id == null) return null;
            const devModel = library.get(selectedItem.visual_model_id);
            const primary = devModel?.storageSpec?.actuators?.find((a) => !a.linked);
            if (!primary) return null;
            const devOpen = deviceOpenNodes.get(selectedItem.equipment_id)?.has(primary.node) ?? false;
            return (
              <button
                type="button"
                aria-pressed={devOpen}
                onClick={() => handleToggleDeviceActuator(selectedItem.equipment_id, primary.node)}
              >
                {devOpen ? "Close / Fold device" : "Open / Fold device"}
              </button>
            );
          })()}
          <span className="dcim-rack-dialog-motion" role="status" aria-live="polite">
            {motionNote ?? ""}
          </span>
        </div>
        <label>
          Mounted unit{" "}
          <select
            value={selectedId ?? ""}
            onChange={(e) => selectItem(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">{items.length ? "Select mounted unit" : "No rack-mounted units"}</option>
            {items.map((item) => (
              <option key={item.equipment_id} value={item.equipment_id}>
                U{item.rack_unit}
                {item.rack_unit_height > 1 ? `–${item.rack_unit + item.rack_unit_height - 1}` : ""} ·{" "}
                {item.name || item.sku} ({item.rack_face || "front"})
              </option>
            ))}
          </select>
        </label>
        {shelves.length ? (
          <div className="dcim-rack-dialog-shelves" role="group" aria-label="Shelves">
            <span>Shelves</span>
            {shelves.map((shelf) => (
              <button
                type="button"
                key={shelf.bench.id}
                data-testid="rack-shelf"
                data-shelf-unit={shelf.unit}
                onClick={() => onInspectBench?.(shelf.bench.id)}
              >
                {shelf.positionSet
                  ? `U${shelf.unit}${shelf.height > 1 ? `–${shelf.unit + shelf.height - 1}` : ""}`
                  : "Position not set"}{" "}
                · {shelf.bench.name}
              </button>
            ))}
          </div>
        ) : null}
        <div className="dcim-rack-dialog-meta">
          {selectedItem ? (
            <span>
              <strong>
                U{selectedItem.rack_unit}
                {selectedItem.rack_unit_height > 1
                  ? `–${selectedItem.rack_unit + selectedItem.rack_unit_height - 1}`
                  : ""}{" "}
                ({selectedItem.rack_unit_height}U · {selectedItem.rack_face || "front"})
              </strong>{" "}
              · {MOUNT_LABELS[selectedItem.mount_type ?? "rails"]}
              {selectedItem.mount_type === "zero_u" && selectedItem.zero_u_side ? ` (${selectedItem.zero_u_side})` : ""}
              {selectedItem.depth_mm != null ? ` · ${selectedItem.depth_mm} mm deep` : ""}
              {selectedItem.depth_mm != null && selectedItem.size_mm?.depth != null && selectedItem.size_mm.depth !== selectedItem.depth_mm
                ? ` (set for this mount; real depth ${selectedItem.size_mm.depth} mm)`
                : ""}
              {selectedItem.mount_type === "shelf" && selectedItem.shelf_offset_mm != null
                ? ` · ${selectedItem.shelf_offset_mm} mm back`
                : ""}{" "}
              · {selectedItem.category || "Uncategorized"} · {selectedItem.sku}
              {selectedItem.power_draw_w != null && (
                <>
                  {" "}
                  · {selectedItem.power_draw_w} W
                  {powerRated > 0 ? ` (${Math.round((selectedItem.power_draw_w / powerRated) * 100)}% of rack)` : ""}
                </>
              )}
            </span>
          ) : (
            <span>Click any chassis in 3D to inspect specs.</span>
          )}
          {selectedItem && (
            <EquipmentSizeEditor
              key={selectedItem.equipment_id}
              equipmentId={selectedItem.equipment_id}
              name={selectedItem.name || selectedItem.sku}
            />
          )}
          <small>
            Max contiguous free ({faceFilter}): <strong>{maxFreeU}U</strong>
          </small>
          <small data-testid="rack-feeds">
            Feeds A/B: <strong>{Math.round(feeds.perFeedW)} W</strong> each
            {feeds.perFeedCapacityW != null ? ` of ${Math.round(feeds.perFeedCapacityW)} W` : ""}
            {simState && simState.configuredFeeds.length > 0
              ? ` · live ${simState.activeFeeds.map((feed) => (feed === "feed_a" ? "A" : "B")).join("+") || "none"}`
              : ""}
            {simState?.failoverState && simState.failoverState !== "nominal" ? ` · ${simState.failoverState}` : ""}
            {feeds.survivesFeedLoss === false ? (
              <span className="dcim-rack-dialog-warning" role="note">
                {" "}
                · {Math.round(feeds.onOneFeedW)} W on one feed is over its {Math.round(feeds.perFeedCapacityW ?? 0)} W
              </span>
            ) : null}
          </small>
        </div>
      </footer>
    </dialog>
  );
}
