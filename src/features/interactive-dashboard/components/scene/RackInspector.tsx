import { useEffect, useMemo, useRef, useState } from "react";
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
import type { StationData } from "../../types";
import { categoryColor } from "../../utils/categoryColor";
import { findContiguousFreeU } from "../../utils/dcimMetrics";
import { rackShelves, shelfOccupancy, type RackShelf } from "../../utils/rackShelves";
import { heatHex, normalise } from "../../utils/overlays";
import { SceneText } from "./SceneText";

type RackView = "iso" | "front" | "rear";

const RACK_W = 0.64;
const RACK_H = 2.04;
const RACK_D = 1.02;

function InspectorCamera({ view }: { view: RackView }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const goal = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    goal.current =
      view === "front"
        ? new THREE.Vector3(0, RACK_H * 0.5, 3.25)
        : view === "rear"
          ? new THREE.Vector3(0, RACK_H * 0.5, -3.25)
          : new THREE.Vector3(2.2, RACK_H * 0.62, 2.85);
  }, [view]);

  useFrame((state, delta) => {
    if (!goal.current || !controls.current) return;
    const t = 1 - Math.exp(-delta * 6);
    state.camera.position.lerp(goal.current, t);
    controls.current.target.lerp(new THREE.Vector3(0, RACK_H * 0.5, 0), t);
    controls.current.update();
    if (state.camera.position.distanceToSquared(goal.current) < 1e-4) {
      goal.current = null;
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={[0, RACK_H * 0.5, 0]}
      minDistance={1.2}
      maxDistance={7.5}
      maxPolarAngle={Math.PI * 0.54}
      onStart={() => {
        goal.current = null;
      }}
    />
  );
}

function RackChassis3D({
  units,
  items,
  selectedId,
  onSelect,
  xray,
  thermalTint,
  showFreeBlocks,
  editMode,
  faceFilter,
  onPickFreeU,
  shelves = [],
  onInspectBench,
}: {
  units: number;
  items: NonNullable<StationData["rackItems"]>;
  /** Benches mounted as shelves; their units count as used on both faces. */
  shelves?: RackShelf[];
  onInspectBench?: (benchId: number) => void;
  selectedId: number | null;
  onSelect: (id: number) => void;
  xray: boolean;
  thermalTint: boolean;
  showFreeBlocks: boolean;
  editMode: boolean;
  faceFilter: "front" | "rear";
  onPickFreeU?: (startU: number) => void;
}) {
  const bottom = 0.12;
  const usableH = RACK_H - 0.24;
  const unitH = usableH / units;
  const freeRanges = useMemo(
    () => findContiguousFreeU(units, [...items, ...shelfOccupancy(shelves)], faceFilter),
    [units, items, shelves, faceFilter],
  );
  const maxPower = useMemo(
    () => Math.max(500, ...items.map((item) => item.power_draw_w ?? 0)),
    [items],
  );

  return (
    <group>
      {/* Plinth and roof */}
      <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[RACK_W, 0.1, RACK_D]} />
        <meshStandardMaterial color="#1e2f44" metalness={0.5} roughness={0.45} />
      </mesh>
      <mesh position={[0, RACK_H - 0.05, 0]} castShadow>
        <boxGeometry args={[RACK_W, 0.1, RACK_D]} />
        <meshStandardMaterial color="#1e2f44" metalness={0.5} roughness={0.45} />
      </mesh>
      {/* Vertical rear rack PDUs (Left = Feed A Cyan, Right = Feed B Amber) */}
      <mesh position={[-(RACK_W / 2 - 0.055), RACK_H / 2, -(RACK_D / 2 - 0.08)]}>
        <boxGeometry args={[0.03, usableH * 0.92, 0.03]} />
        <meshStandardMaterial color="#0c4a6e" emissive="#38bdf8" emissiveIntensity={0.65} toneMapped={false} />
      </mesh>
      <mesh position={[RACK_W / 2 - 0.055, RACK_H / 2, -(RACK_D / 2 - 0.08)]}>
        <boxGeometry args={[0.03, usableH * 0.92, 0.03]} />
        <meshStandardMaterial color="#78350f" emissive="#f59e0b" emissiveIntensity={0.65} toneMapped={false} />
      </mesh>

      {/* Corner frame uprights */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`${sx}-${sz}`}
            position={[sx * (RACK_W / 2 - 0.025), RACK_H / 2, sz * (RACK_D / 2 - 0.025)]}
            castShadow
          >
            <boxGeometry args={[0.045, RACK_H - 0.2, 0.045]} />
            <meshStandardMaterial color="#2b3f57" metalness={0.6} roughness={0.4} />
          </mesh>
        )),
      )}
      {/* Side panels (translucent in X-Ray mode) */}
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * (RACK_W / 2 - 0.008), RACK_H / 2, 0]}>
          <boxGeometry args={[0.014, RACK_H - 0.2, RACK_D - 0.1]} />
          <meshStandardMaterial
            color="#263950"
            metalness={0.45}
            roughness={0.5}
            transparent={xray}
            opacity={xray ? 0.14 : 0.92}
            depthWrite={!xray}
          />
        </mesh>
      ))}
      {/* Mounting rails */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`rail-${sx}-${sz}`}
            position={[sx * (RACK_W / 2 - 0.06), bottom + usableH / 2, sz * (RACK_D / 2 - 0.06)]}
          >
            <boxGeometry args={[0.022, usableH, 0.014]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.3} />
          </mesh>
        )),
      )}
      {/* U-number ruler */}
      {Array.from({ length: units }, (_, i) => i + 1)
        .filter((u) => u === 1 || u === units || u % 5 === 0)
        .map((u) => {
          const y = bottom + (u - 0.5) * unitH;
          return (
            <group key={`u-${u}`}>
              <SceneText
                position={[-RACK_W / 2 - 0.04, y, RACK_D / 2 - 0.03]}
                fontSize={0.032}
                color="#7dd3fc"
                anchorX="right"
                anchorY="middle"
              >
                {`U${u}`}
              </SceneText>
              <SceneText
                position={[RACK_W / 2 + 0.04, y, -(RACK_D / 2 - 0.03)]}
                rotation={[0, Math.PI, 0]}
                fontSize={0.032}
                color="#7dd3fc"
                anchorX="right"
                anchorY="middle"
              >
                {`U${u}`}
              </SceneText>
            </group>
          );
        })}

      {/* Free contiguous U blocks — clickable in Edit mode to move/mount into that exact slot */}
      {(showFreeBlocks || editMode) &&
        freeRanges.map((range) => {
          const h = range.sizeU * unitH * 0.96;
          const y = bottom + (range.startU - 1) * unitH + (range.sizeU * unitH) / 2;
          const z = faceFilter === "rear" ? -(RACK_D / 2 - 0.07) : RACK_D / 2 - 0.07;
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
                <boxGeometry args={[RACK_W - 0.14, h, 0.028]} />
                <meshBasicMaterial
                  color={editMode ? "#34d399" : "#10b981"}
                  transparent
                  opacity={editMode ? 0.28 : 0.16}
                  depthWrite={false}
                />
              </mesh>
              {range.sizeU >= 2 && (
                <SceneText
                  position={[0, 0, faceFilter === "rear" ? -0.018 : 0.018]}
                  rotation={[0, faceFilter === "rear" ? Math.PI : 0, 0]}
                  fontSize={0.034}
                  color="#6ee7b7"
                  anchorX="center"
                  anchorY="middle"
                >
                  {editMode ? `CLICK TO PLACE · U${range.startU}–${range.endU}` : `${range.sizeU}U FREE (U${range.startU}–${range.endU})`}
                </SceneText>
              )}
            </group>
          );
        })}

      {/* Benches mounted as shelves: a plate across the rails at their bottom unit, with a front lip. */}
      {shelves.map((shelf) => {
        const y = bottom + (shelf.unit - 1) * unitH;
        return (
          <group
            key={`shelf-${shelf.bench.id}`}
            position={[0, y, 0]}
            onClick={(e) => {
              if (e.delta < 5) {
                e.stopPropagation();
                onInspectBench?.(shelf.bench.id);
              }
            }}
          >
            <mesh position={[0, 0.008, 0]} castShadow receiveShadow>
              <boxGeometry args={[RACK_W - 0.14, 0.016, RACK_D * 0.8]} />
              <meshStandardMaterial
                color={shelf.positionSet ? "#8a9aab" : "#b98a3a"}
                metalness={0.6}
                roughness={0.45}
              />
            </mesh>
            <mesh position={[0, Math.min(unitH * 0.4, 0.03), RACK_D * 0.4]}>
              <boxGeometry args={[RACK_W - 0.14, Math.min(unitH * 0.8, 0.06), 0.01]} />
              <meshStandardMaterial color="#6b7c8d" metalness={0.6} roughness={0.45} />
            </mesh>
            {shelf.bench.equipment.slice(0, 4).map((device, index, list) => (
              <mesh
                key={device.id}
                position={[((index + 0.5) / list.length - 0.5) * (RACK_W - 0.24), 0.016 + Math.min(unitH * shelf.height * 0.35, 0.06), 0]}
                castShadow
              >
                <boxGeometry
                  args={[
                    ((RACK_W - 0.24) / list.length) * 0.8,
                    Math.min(unitH * shelf.height * 0.7, 0.12),
                    RACK_D * 0.5,
                  ]}
                />
                <meshStandardMaterial color="#1f2f45" metalness={0.4} roughness={0.5} />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* Mounted equipment chassis with detailed faceplates & optional thermal load tint */}
      {items.map((item) => {
        const isRear = (item.rack_face || "front").toLowerCase() === "rear";
        const faceSign = isRear ? -1 : 1;
        const h = Math.max(0.02, item.rack_unit_height * unitH * 0.92);
        const y = bottom + (item.rack_unit - 1) * unitH + (item.rack_unit_height * unitH) / 2;
        const depth = isRear ? RACK_D * 0.34 : RACK_D * 0.78;
        const z = faceSign * (RACK_D / 2 - depth / 2 - 0.05);
        const accent = categoryColor(item.category);
        const isSelected = selectedId === item.equipment_id;
        const thermalColor =
          thermalTint && item.power_draw_w != null
            ? heatHex(normalise(item.power_draw_w, [0, maxPower]))
            : null;
        const isSwitch = /switch|network|patch|router/i.test(`${item.category ?? ""} ${item.name}`);

        return (
          <group
            key={item.equipment_id}
            position={[0, y, z]}
            onClick={(e) => {
              if (e.delta < 5) {
                e.stopPropagation();
                onSelect(item.equipment_id);
              }
            }}
          >
            {/* Main chassis body */}
            <mesh castShadow receiveShadow>
              <boxGeometry args={[RACK_W - 0.14, h, depth]} />
              <meshStandardMaterial
                color={thermalColor ?? (isSelected ? "#1d3a5c" : "#162436")}
                metalness={0.65}
                roughness={0.4}
                emissive={isSelected ? "#38bdf8" : thermalColor ?? "#000000"}
                emissiveIntensity={isSelected ? 0.38 : thermalColor ? 0.25 : 0}
              />
            </mesh>
            {/* Front bezel */}
            <mesh position={[0, 0, faceSign * (depth / 2 + 0.004)]}>
              <boxGeometry args={[RACK_W - 0.12, h * 0.94, 0.008]} />
              <meshStandardMaterial color="#0f1b2b" metalness={0.5} roughness={0.45} />
            </mesh>
            {/* Drive bays or switch port bank detailing */}
            {isSwitch
              ? Array.from({ length: 8 }, (_, idx) => (
                  <mesh
                    key={idx}
                    position={[-0.14 + idx * 0.04, -h * 0.12, faceSign * (depth / 2 + 0.01)]}
                  >
                    <boxGeometry args={[0.026, Math.min(0.016, h * 0.34), 0.006]} />
                    <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.45} />
                  </mesh>
                ))
              : Array.from({ length: 4 }, (_, idx) => (
                  <mesh
                    key={idx}
                    position={[-0.15 + idx * 0.095, -h * 0.16, faceSign * (depth / 2 + 0.01)]}
                  >
                    <boxGeometry args={[0.08, Math.min(0.018, h * 0.26), 0.005]} />
                    <meshStandardMaterial color="#24384e" metalness={0.7} roughness={0.35} />
                  </mesh>
                ))}
            {/* Category accent bar */}
            <mesh position={[-(RACK_W - 0.16) / 2 + 0.015, 0, faceSign * (depth / 2 + 0.011)]}>
              <boxGeometry args={[0.018, h * 0.72, 0.006]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.2} toneMapped={false} />
            </mesh>
            {/* Status LED */}
            <mesh position={[(RACK_W - 0.16) / 2 - 0.025, 0, faceSign * (depth / 2 + 0.011)]}>
              <boxGeometry args={[0.014, Math.min(0.014, h * 0.35), 0.006]} />
              <meshStandardMaterial color="#34d399" emissive="#34d399" emissiveIntensity={1.6} toneMapped={false} />
            </mesh>
            {/* Unit label on bezel */}
            <SceneText
              position={[0, h * 0.12, faceSign * (depth / 2 + 0.013)]}
              rotation={[0, isRear ? Math.PI : 0, 0]}
              fontSize={Math.min(0.029, h * 0.38)}
              color={isSelected ? "#e0f2fe" : "#cbd5e1"}
              anchorX="center"
              anchorY="middle"
            >
              {(item.name || item.sku).slice(0, 18)}
            </SceneText>
          </group>
        );
      })}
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
          <RackChassis3D
            units={units}
            items={items}
            selectedId={selectedId}
            onSelect={selectItem}
            xray={xray}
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
          <ContactShadows position={[0, 0.002, 0]} scale={4} blur={2.2} opacity={0.6} color="#020617" />
          <InspectorCamera view={view} />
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
