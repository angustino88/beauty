import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
import type { StorageActuator, StorageCompartment } from "../../models/api";
import { rackLayout, type RackLayout } from "../../models/rackZone";
import { useVisualModel } from "../../models/useVisualModel";
import type { StationData } from "../../types";
import { categoryColor } from "../../utils/categoryColor";
import { findContiguousFreeU } from "../../utils/dcimMetrics";
import { rackShelves, shelfOccupancy, type RackShelf } from "../../utils/rackShelves";
import { heatHex, normalise } from "../../utils/overlays";
import { easeToward } from "../../utils/easing";
import {
  RACK_DEVICE_WIDTH_M,
  RACK_END_M,
  cageNutHeights,
  labelledUnits,
  rackHeightMismatchMm,
  rackSize,
  railPlanes,
  schematicRackZone,
  unitCentre,
} from "../../utils/rackGeometry";
import { rackMovingParts, railPartId, toggleRackPart } from "../../utils/rackMotion";
import { ArticulatedModel, type ArticulatedModelBounds } from "./ArticulatedModel";
import { SceneText } from "./SceneText";

type RackView = "iso" | "front" | "rear";
type RackItems = NonNullable<StationData["rackItems"]>;

/** Drawn size of the rack frame in metres (the shell's own size, or the schematic rack's). */
interface RackFrame {
  width: number;
  depth: number;
  height: number;
}

/** Schematic shell doors, the same hinges the backend shells carry: front opens left, rear opens right. */
const SCHEMATIC_DOORS: StorageActuator[] = [
  { node: "door_front", kind: "hinge", axis: "y", open_angle_deg: -110 },
  { node: "door_rear", kind: "hinge", axis: "y", open_angle_deg: 110 },
];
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

/** A hinged door leaf that eases open and closed like `ArticulatedModel`'s doors. */
function SchematicDoor({
  hinge,
  width,
  height,
  angleDeg,
  open,
  xray,
  onToggle,
}: {
  hinge: [number, number, number];
  width: number;
  height: number;
  angleDeg: number;
  open: boolean;
  xray: boolean;
  onToggle: () => void;
}) {
  const leaf = useRef<THREE.Group>(null);
  const target = open ? THREE.MathUtils.degToRad(angleDeg) : 0;
  useFrame((_state, delta) => {
    const node = leaf.current;
    if (node) node.rotation.y = easeToward(node.rotation.y, target, delta);
  });
  const side = Math.sign(width);
  return (
    <group position={hinge} ref={leaf}>
      <group
        position={[width / 2, 0, 0]}
        onClick={(e) => {
          if (e.delta < 5) {
            e.stopPropagation();
            onToggle();
          }
        }}
      >
        {/* Perforated steel: drawn see-through so the units stay visible with the door shut. */}
        <mesh>
          <boxGeometry args={[Math.abs(width), height, 0.012]} />
          <meshStandardMaterial
            color="#2b3f57"
            metalness={0.55}
            roughness={0.45}
            transparent
            opacity={xray ? 0.08 : 0.32}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[side * (Math.abs(width) / 2 - 0.035), 0, 0.016]}>
          <boxGeometry args={[0.018, Math.min(0.32, height * 0.18), 0.022]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}

/** Schematic rack shell at its real size: plinth, roof, uprights, side panels and hinged doors. */
function SchematicRackShell({
  frame,
  openParts,
  xray,
  onTogglePart,
}: {
  frame: RackFrame;
  openParts: ReadonlySet<string>;
  xray: boolean;
  onTogglePart: (id: string) => void;
}) {
  const { width: w, depth: d, height: h } = frame;
  const doorH = h - 2 * RACK_END_M;
  return (
    <group name="schematic-rack-shell">
      {[RACK_END_M / 2, h - RACK_END_M / 2].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, RACK_END_M, d]} />
          <meshStandardMaterial color="#1e2f44" metalness={0.5} roughness={0.45} />
        </mesh>
      ))}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}-${sz}`} position={[sx * (w / 2 - 0.022), h / 2, sz * (d / 2 - 0.022)]} castShadow>
            <boxGeometry args={[0.04, h - 2 * RACK_END_M, 0.04]} />
            <meshStandardMaterial color="#2b3f57" metalness={0.6} roughness={0.4} />
          </mesh>
        )),
      )}
      {/* Side panels: static until the storage_spec has a detach actuator (see docs/dcim-api-requests.md). */}
      {[-1, 1].map((sx) => (
        <mesh key={sx} name={sx < 0 ? "panel_left" : "panel_right"} position={[sx * (w / 2 - 0.006), h / 2, 0]}>
          <boxGeometry args={[0.012, doorH, d - 0.06]} />
          <meshStandardMaterial
            color="#263950"
            metalness={0.45}
            roughness={0.5}
            transparent={xray}
            opacity={xray ? 0.12 : 1}
            depthWrite={!xray}
          />
        </mesh>
      ))}
      <SchematicDoor
        hinge={[-w / 2 + 0.01, h / 2, d / 2 + 0.008]}
        width={w - 0.02}
        height={doorH}
        angleDeg={SCHEMATIC_DOORS[0].open_angle_deg ?? -110}
        open={openParts.has("door_front")}
        xray={xray}
        onToggle={() => onTogglePart("door_front")}
      />
      <SchematicDoor
        hinge={[-w / 2 + 0.01, h / 2, -d / 2 - 0.008]}
        width={w - 0.02}
        height={doorH}
        angleDeg={SCHEMATIC_DOORS[1].open_angle_deg ?? 110}
        open={openParts.has("door_rear")}
        xray={xray}
        onToggle={() => onTogglePart("door_rear")}
      />
    </group>
  );
}

/** Four vertical rails with cage-nut holes, U numbers on the front and rear, and the rail depth. */
function RackRails({ units, layout, frame }: { units: number; layout: RackLayout; frame: RackFrame }) {
  const holes = useMemo(() => cageNutHeights(units, layout), [units, layout]);
  const { front, rear, railDepth } = railPlanes(frame.depth);
  const railX = RACK_DEVICE_WIDTH_M / 2 - 0.004;
  const span = units * layout.pitch;
  const holeMesh = useRef<THREE.InstancedMesh>(null);
  const holePlacements = useMemo(
    () =>
      [-1, 1].flatMap((sx) =>
        [front, rear].flatMap((z) => holes.map((y) => [sx * railX, y, z + (z === front ? 0.008 : -0.008)] as const)),
      ),
    [holes, front, rear, railX],
  );
  useLayoutEffect(() => {
    const mesh = holeMesh.current;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    holePlacements.forEach(([x, y, z], index) => {
      mesh.setMatrixAt(index, matrix.makeTranslation(x, y, z));
    });
    mesh.count = holePlacements.length;
    mesh.instanceMatrix.needsUpdate = true;
  }, [holePlacements]);

  return (
    <group name="rack-rails">
      {[-1, 1].flatMap((sx) =>
        [front, rear].map((z) => (
          <mesh key={`${sx}-${z}`} position={[sx * railX, layout.bottom + span / 2, z]}>
            <boxGeometry args={[0.016, span, 0.014]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.3} />
          </mesh>
        )),
      )}
      <instancedMesh ref={holeMesh} args={[undefined, undefined, Math.max(1, holePlacements.length)]}>
        <boxGeometry args={[0.0095, 0.0095, 0.004]} />
        <meshBasicMaterial color="#0b1523" />
      </instancedMesh>
      {/* U numbers printed on the rail faces, reading inward, so the uprights never hide them. */}
      {labelledUnits(units).map((u) => {
        const y = unitCentre(layout, u);
        const fontSize = Math.min(0.024, layout.pitch * 0.6);
        return (
          <group key={`u-${u}`}>
            <SceneText
              position={[-railX + 0.01, y, front + 0.014]}
              fontSize={fontSize}
              color="#7dd3fc"
              anchorX="left"
              anchorY="middle"
            >
              {`U${u}`}
            </SceneText>
            <SceneText
              position={[railX - 0.01, y, rear - 0.014]}
              rotation={[0, Math.PI, 0]}
              fontSize={fontSize}
              color="#7dd3fc"
              anchorX="left"
              anchorY="middle"
            >
              {`U${u}`}
            </SceneText>
          </group>
        );
      })}
      <SceneText
        position={[0, layout.bottom + span + 0.03, (front + rear) / 2]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.035}
        color="#94a3b8"
        anchorX="center"
        anchorY="middle"
      >
        {`Rail depth ${Math.round(railDepth * 1000)} mm`}
      </SceneText>
      {/* A/B rack PDUs (0U) behind the rear rails: feed A cyan on the left, feed B amber on the right. */}
      {[
        [-1, "#0c4a6e", "#38bdf8"],
        [1, "#78350f", "#f59e0b"],
      ].map(([sx, color, glow]) => (
        <mesh
          key={String(sx)}
          position={[(sx as number) * (frame.width / 2 - 0.05), layout.bottom + span / 2, rear - 0.12]}
        >
          <boxGeometry args={[0.03, span * 0.92, 0.03]} />
          <meshStandardMaterial color={color as string} emissive={glow as string} emissiveIntensity={0.65} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/** A mounted device on its slide rails: ears on the rail plane, sliding out of its face when open. */
function MountedUnit({
  item,
  layout,
  frame,
  extended,
  selected,
  thermalColor,
  onSelect,
}: {
  item: RackItems[number];
  layout: RackLayout;
  frame: RackFrame;
  extended: boolean;
  selected: boolean;
  thermalColor: string | null;
  onSelect: (id: number) => void;
}) {
  const isRear = (item.rack_face || "front").toLowerCase() === "rear";
  const faceSign = isRear ? -1 : 1;
  const { front, rear, railDepth } = railPlanes(frame.depth);
  const earZ = isRear ? rear : front;
  const h = Math.max(0.01, item.rack_unit_height * layout.pitch - 0.0008);
  const y = layout.bottom + (item.rack_unit - 1) * layout.pitch + (item.rack_unit_height * layout.pitch) / 2;
  const depth = Math.min(railDepth * (isRear ? 0.45 : 0.9), 0.8);
  const travel = Math.min(depth * 0.75, 0.6);
  const bodyW = RACK_DEVICE_WIDTH_M - 0.034;
  const accent = categoryColor(item.category);
  const isSwitch = /switch|network|patch|router/i.test(`${item.category ?? ""} ${item.name}`);
  const slide = useRef<THREE.Group>(null);
  const target = extended ? faceSign * travel : 0;
  useFrame((_state, delta) => {
    const node = slide.current;
    if (node) node.position.z = easeToward(node.position.z, target, delta);
  });

  return (
    <group position={[0, y, earZ]}>
      <group
        ref={slide}
        name={`rack-item-${item.equipment_id}`}
        onClick={(e) => {
          if (e.delta < 5) {
            e.stopPropagation();
            onSelect(item.equipment_id);
          }
        }}
      >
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
          <boxGeometry args={[RACK_DEVICE_WIDTH_M, h, 0.008]} />
          <meshStandardMaterial color="#0f1b2b" metalness={0.5} roughness={0.45} />
        </mesh>
        {(isSwitch ? Array.from({ length: 8 }, (_, idx) => idx) : Array.from({ length: 4 }, (_, idx) => idx)).map(
          (idx) => (
            <mesh
              key={idx}
              position={
                isSwitch
                  ? [-0.14 + idx * 0.04, -h * 0.12, faceSign * 0.01]
                  : [-0.15 + idx * 0.095, -h * 0.16, faceSign * 0.01]
              }
            >
              <boxGeometry args={isSwitch ? [0.026, Math.min(0.016, h * 0.34), 0.006] : [0.08, Math.min(0.018, h * 0.26), 0.005]} />
              <meshStandardMaterial
                color={isSwitch ? "#38bdf8" : "#24384e"}
                emissive={isSwitch ? "#38bdf8" : "#000000"}
                emissiveIntensity={isSwitch ? 0.45 : 0}
                metalness={0.7}
                roughness={0.35}
              />
            </mesh>
          ),
        )}
        <mesh position={[-bodyW / 2 + 0.03, 0, faceSign * 0.011]}>
          <boxGeometry args={[0.018, h * 0.72, 0.006]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.2} toneMapped={false} />
        </mesh>
        <mesh position={[bodyW / 2 - 0.03, 0, faceSign * 0.011]}>
          <boxGeometry args={[0.014, Math.min(0.014, h * 0.35), 0.006]} />
          <meshStandardMaterial color="#34d399" emissive="#34d399" emissiveIntensity={1.6} toneMapped={false} />
        </mesh>
        <SceneText
          position={[0, h * 0.12, faceSign * 0.013]}
          rotation={[0, isRear ? Math.PI : 0, 0]}
          fontSize={Math.min(0.029, h * 0.38)}
          color={selected ? "#e0f2fe" : "#cbd5e1"}
          anchorX="center"
          anchorY="middle"
        >
          {(item.name || item.sku).slice(0, 18)}
        </SceneText>
      </group>
    </group>
  );
}

/** Everything inside the rack frame: rails, free blocks, shelves and mounted units, placed by `rackLayout`. */
function RackInterior({
  units,
  layout,
  frame,
  items,
  shelves,
  onInspectBench,
  selectedId,
  onSelect,
  openParts,
  thermalTint,
  showFreeBlocks,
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
  thermalTint: boolean;
  showFreeBlocks: boolean;
  editMode: boolean;
  faceFilter: "front" | "rear";
  onPickFreeU?: (startU: number) => void;
}) {
  const freeRanges = useMemo(
    () => findContiguousFreeU(units, [...items, ...shelfOccupancy(shelves)], faceFilter),
    [units, items, shelves, faceFilter],
  );
  const maxPower = useMemo(() => Math.max(500, ...items.map((item) => item.power_draw_w ?? 0)), [items]);
  const { front, rear } = railPlanes(frame.depth);
  const shelfDepth = front - rear;

  return (
    <group name="rack-interior">
      <RackRails units={units} layout={layout} frame={frame} />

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

      {items.map((item) => (
        <MountedUnit
          key={item.equipment_id}
          item={item}
          layout={layout}
          frame={frame}
          extended={openParts.has(railPartId(item.equipment_id))}
          selected={selectedId === item.equipment_id}
          thermalColor={
            thermalTint && item.power_draw_w != null ? heatHex(normalise(item.power_draw_w, [0, maxPower])) : null
          }
          onSelect={onSelect}
        />
      ))}
    </group>
  );
}

export function RackInspector({
  station,
  roomId,
  canEdit = false,
  initialEquipmentId,
  onClose,
  onInspectBench,
}: {
  station: StationData;
  roomId?: number;
  canEdit?: boolean;
  initialEquipmentId?: number | null;
  onClose: () => void;
  /** Opens the bench inspector for a shelf. */
  onInspectBench?: (benchId: number) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const units = station.capacity?.rack_units ?? 42;
  const items = useMemo(() => station.rackItems ?? [], [station.rackItems]);
  const shelves = useMemo(() => rackShelves(units, station.slots, items), [units, station.slots, items]);
  const [selectedId, setSelectedId] = useState<number | null>(
    initialEquipmentId ?? items[0]?.equipment_id ?? null,
  );
  const [view, setView] = useState<RackView>("iso");
  const [xray, setXray] = useState(false);
  const [thermalTint, setThermalTint] = useState(false);
  const [showFree, setShowFree] = useState(true);
  const [editMode, setEditMode] = useState(false);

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
        // Not a door or a device (e.g. a drawer in a custom shell): ArticulatedModel moves it freely.
        setOpenParts((open) => {
          const next = new Set(open);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
        return;
      }
      const result = toggleRackPart(id, openParts, parts);
      setMotionNote(result.check.ok ? null : result.check.reason);
      setOpenParts(result.open);
    },
    [parts, openParts],
  );

  // Move / Mount controls state.
  const [targetU, setTargetU] = useState<number>(1);
  const [targetHeight, setTargetHeight] = useState<number>(2);
  const [targetFace, setTargetFace] = useState<"front" | "rear">("front");
  const [mountEquipmentId, setMountEquipmentId] = useState<string>("");

  const [mountEquipment, { isLoading: mounting }] = useMountRackEquipmentMutation();
  const [unmountEquipment, { isLoading: unmounting }] = useUnmountRackEquipmentMutation();
  const { data: candidates = [] } = useGetRackMountCandidatesQuery({}, { skip: !editMode || !canEdit });

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const selectedItem = items.find((i) => i.equipment_id === selectedId) ?? null;

  const selectItem = (eqId: number | null) => {
    setSelectedId(eqId);
    const found = items.find((i) => i.equipment_id === eqId);
    if (found) {
      setTargetU(found.rack_unit);
      setTargetHeight(found.rack_unit_height);
      setTargetFace(found.rack_face === "rear" ? "rear" : "front");
    }
  };

  const faceFilter: "front" | "rear" = view === "rear" ? "rear" : "front";
  const freeRanges = useMemo(
    () => findContiguousFreeU(units, [...items, ...shelfOccupancy(shelves)], faceFilter),
    [units, items, shelves, faceFilter],
  );
  const maxFreeU = freeRanges.reduce((best, r) => Math.max(best, r.sizeU), 0);
  const powerRated = station.capacity?.power_capacity_w ?? 0;

  const handleMoveSelected = async (overrideU?: number) => {
    if (!selectedItem) return;
    const nextU = overrideU ?? targetU;
    try {
      await mountEquipment({
        equipmentId: selectedItem.equipment_id,
        roomId,
        body: {
          station_id: station.id,
          rack_unit: nextU,
          rack_unit_height: targetHeight,
          rack_face: targetFace,
        },
      }).unwrap();
      setTargetU(nextU);
      notify.success(`Moved ${selectedItem.name || selectedItem.sku} to U${nextU}`);
    } catch (err: unknown) {
      notify.error("Unable to move rack unit", {
        description: getApiErrorMessage(err, "Check that target U-slots are free and within rack height."),
      });
    }
  };

  const handleMountNew = async () => {
    const eqId = Number(mountEquipmentId);
    if (!eqId) return;
    try {
      await mountEquipment({
        equipmentId: eqId,
        roomId,
        body: {
          station_id: station.id,
          rack_unit: targetU,
          rack_unit_height: targetHeight,
          rack_face: targetFace,
        },
      }).unwrap();
      setMountEquipmentId("");
      notify.success(`Mounted equipment at U${targetU} (${targetHeight}U ${targetFace})`);
    } catch (err: unknown) {
      notify.error("Unable to mount equipment", {
        description: getApiErrorMessage(err, "Target rack units may already be occupied."),
      });
    }
  };

  const handleUnmount = async () => {
    if (!selectedItem) return;
    try {
      await unmountEquipment({ equipmentId: selectedItem.equipment_id, roomId }).unwrap();
      setSelectedId(null);
      notify.success(`Unmounted ${selectedItem.name || selectedItem.sku}`);
    } catch (err: unknown) {
      notify.error("Unable to unmount equipment", {
        description: getApiErrorMessage(err, "Please try again."),
      });
    }
  };

  const mountedIds = useMemo(() => new Set(items.map((i) => i.equipment_id)), [items]);
  const unmountedCandidates = useMemo(
    () => candidates.filter((c) => !mountedIds.has(c.id)),
    [candidates, mountedIds],
  );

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
          {canEdit && (
            <button aria-pressed={editMode} onClick={() => setEditMode((e) => !e)}>
              {editMode ? "Done Editing" : "Edit Rack"}
            </button>
          )}
          <button autoFocus onClick={onClose}>
            Close
          </button>
        </div>
      </header>

      <div className="dcim-bench-canvas" data-arranging={editMode || undefined}>
        {editMode && (
          <p className="dcim-bench-hint" role="status">
            {selectedItem
              ? `Editing ${selectedItem.name || selectedItem.sku}: click any green Free U block in 3D or use controls below to relocate.`
              : "Click a mounted chassis to relocate/unmount, or mount new equipment below."}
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
                  thermalTint={thermalTint}
                  showFreeBlocks={showFree}
                  editMode={editMode}
                  faceFilter={faceFilter}
                  shelves={shelves}
                  onInspectBench={onInspectBench}
                  onPickFreeU={(startU) => {
                    setTargetU(startU);
                    if (selectedItem) void handleMoveSelected(startU);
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
                  xray={xray}
                  onToggleActuator={togglePart}
                  onBoundsReady={handleShellBounds}
                  renderCompartment={renderNoCompartment}
                  fallback={schematic}
                >
                  {(rack, bounds) =>
                    interior(rackLayout(units, bounds.height, rack.zone, rack.scale, rack.floor), {
                      width: bounds.width,
                      depth: bounds.depth,
                      height: bounds.height,
                    })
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
        <div className="dcim-bench-editbar">
          <label>
            Start U
            <input
              type="number"
              min={1}
              max={units}
              value={targetU}
              onChange={(e) => setTargetU(Math.max(1, Math.min(units, Number(e.target.value) || 1)))}
              style={{ width: 64 }}
            />
          </label>
          <label>
            Height (U)
            <input
              type="number"
              min={1}
              max={12}
              value={targetHeight}
              onChange={(e) => setTargetHeight(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
              style={{ width: 58 }}
            />
          </label>
          <label>
            Face
            <select value={targetFace} onChange={(e) => setTargetFace(e.target.value as "front" | "rear")}>
              <option value="front">Front</option>
              <option value="rear">Rear</option>
            </select>
          </label>
          {selectedItem && (
            <>
              <button type="button" className="is-primary" disabled={mounting} onClick={() => void handleMoveSelected()}>
                {mounting ? "Moving…" : `Move to U${targetU}`}
              </button>
              <button type="button" className="is-danger" disabled={unmounting} onClick={() => void handleUnmount()}>
                {unmounting ? "Removing…" : "Unmount"}
              </button>
            </>
          )}
          <span className="dcim-editbar-sep" />
          <label>
            Mount unit
            <select value={mountEquipmentId} onChange={(e) => setMountEquipmentId(e.target.value)}>
              <option value="">Select equipment…</option>
              {unmountedCandidates.map((eq) => (
                <option key={eq.id} value={eq.id}>
                  {eq.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={!mountEquipmentId || mounting}
            onClick={() => void handleMountNew()}
          >
            Mount @ U{targetU}
          </button>
        </div>
      )}

      <footer className="dcim-rack-dialog-footer">
        <div className="dcim-rack-dialog-size" data-testid="rack-size">
          <span>
            {Math.round(frame.width * 1000)} × {Math.round(frame.depth * 1000)} mm · {units}U ·{" "}
            {Math.round(frame.height * 1000)} mm tall{shellLoaded ? " (rack model)" : ""}
          </span>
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
            .map((part) => (
              <button
                type="button"
                key={part.id}
                aria-pressed={openParts.has(part.id)}
                onClick={() => togglePart(part.id)}
              >
                {openParts.has(part.id) ? `Close ${part.label.toLowerCase()}` : `Open ${part.label.toLowerCase()}`}
              </button>
            ))}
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
          <small>
            Max contiguous free ({faceFilter}): <strong>{maxFreeU}U</strong>
          </small>
        </div>
      </footer>
    </dialog>
  );
}
