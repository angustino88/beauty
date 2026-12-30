import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DetailLevel } from "../../models/DetailLevel";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { SceneHtml } from "./SceneHtml";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import {
  AlertTriangle,
  Box,
  Check,
  Eye,
  Layers,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { StorageCompartment } from "../../models/api";
import { ImportedModel } from "../../models/ImportedModel";
import { EquipmentSizeEditor } from "./SizeEditor";
import { resolveAsset } from "../../models/resolve";
import { LibraryContext, useVisualModel } from "../../models/useVisualModel";
import type { StationData } from "../../types";
import { categoryColor } from "../../utils/categoryColor";
import { useSurfaceColor } from "../../hooks/useSurfaceColor";
import { SurfaceColorPicker } from "./SurfaceColorPicker";
import {
  actuatorStopAngles,
  estimatedSizeNote,
  autoPlaceInCompartment,
  clampPositionToCompartment,
  computeLocalStorageWarnings,
  fitsCompartment,
  formatActuatorLabel,
  normalizeRotationDeg,
  openActuatorsForCompartment,
  resolveItemPosition,
  setActuatorAngle,
  SNAP_MM,
  toggleActuatorSet,
  type StorageLayoutItem,
  type StoragePosition,
} from "../../utils/storageLayout";
import {
  useGetStationStorageLayoutQuery,
  usePlaceEquipmentInStorageMutation,
  useRemoveEquipmentFromStorageMutation,
  useSaveStationStorageLayoutMutation,
  useSearchPlaceableEquipmentQuery,
} from "@/features/spaces/station/api";
import { ArticulatedDeviceModel, ArticulatedModel, type ArticulatedModelBounds } from "./ArticulatedModel";

type StorageView = "iso" | "front" | "top";

function formatApiError(err: unknown, fallback: string): string {
  if (!err || typeof err !== "object") return fallback;
  const e = err as { data?: { detail?: string; error?: { message?: string }; message?: string }; error?: string };
  return e.data?.error?.message ?? e.data?.detail ?? e.data?.message ?? e.error ?? fallback;
}

function isVersionConflict(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { status?: number; data?: { error?: { code?: string }; code?: string } };
  return e.status === 409 || e.data?.error?.code === "version_conflict" || e.data?.code === "version_conflict";
}

function isCompartmentAccessible(
  comp: StorageCompartment,
  openNodes: ReadonlySet<string>,
): boolean {
  if (comp.attach_to_node && !openNodes.has(comp.attach_to_node)) return false;
  if (comp.door_nodes.length > 0 && !comp.door_nodes.some((n) => openNodes.has(n))) return false;
  return true;
}

function StorageCamera({
  view,
  bounds,
  focusTarget,
  focusSeq,
}: {
  view: StorageView;
  bounds: ArticulatedModelBounds;
  focusTarget: [number, number, number] | null;
  focusSeq: number;
}) {
  const controls = useRef<OrbitControlsImpl>(null);
  const posGoal = useRef<THREE.Vector3 | null>(null);
  const targetGoal = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    const midY = bounds.height * 0.5;
    const span = Math.max(bounds.width, bounds.height, bounds.depth, 1.0);
    if (view === "top" && focusTarget) {
      targetGoal.current = new THREE.Vector3(focusTarget[0], focusTarget[1], focusTarget[2]);
      posGoal.current = new THREE.Vector3(
        focusTarget[0],
        focusTarget[1] + Math.max(1.05, bounds.width * 1.25),
        focusTarget[2] + 0.28,
      );
    } else if (view === "top") {
      targetGoal.current = new THREE.Vector3(0, midY, 0);
      posGoal.current = new THREE.Vector3(0, bounds.height + span * 1.15, 0.35);
    } else if (view === "front") {
      const ty = focusTarget ? focusTarget[1] + 0.08 : midY;
      targetGoal.current = new THREE.Vector3(focusTarget ? focusTarget[0] : 0, ty, focusTarget ? focusTarget[2] : 0);
      posGoal.current = new THREE.Vector3(
        focusTarget ? focusTarget[0] : 0,
        ty + 0.14,
        span * 1.45 + 0.75,
      );
    } else {
      const ty = focusTarget ? focusTarget[1] + 0.04 : midY;
      targetGoal.current = new THREE.Vector3(focusTarget ? focusTarget[0] : 0, ty, focusTarget ? focusTarget[2] : 0);
      posGoal.current = new THREE.Vector3(
        (focusTarget ? focusTarget[0] : 0) + span * 0.82 + 0.3,
        ty + span * 0.58 + 0.26,
        (focusTarget ? focusTarget[2] : 0) + span * 1.08 + 0.52,
      );
    }
  }, [view, bounds.width, bounds.height, bounds.depth, focusTarget, focusSeq]);

  useFrame((state, delta) => {
    if (!posGoal.current || !targetGoal.current || !controls.current) return;
    const t = 1 - Math.exp(-Math.min(delta, 0.1) * 7);
    state.camera.position.lerp(posGoal.current, t);
    controls.current.target.lerp(targetGoal.current, t);
    controls.current.update();
    if (
      state.camera.position.distanceToSquared(posGoal.current) < 1e-4 &&
      controls.current.target.distanceToSquared(targetGoal.current) < 1e-4
    ) {
      posGoal.current = null;
      targetGoal.current = null;
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={[0, bounds.height * 0.5, 0]}
      minDistance={0.35}
      maxDistance={8}
      maxPolarAngle={Math.PI * 0.54}
      onStart={() => {
        posGoal.current = null;
        targetGoal.current = null;
      }}
    />
  );
}

function ProceduralStorageDevice({
  width,
  height,
  depth,
  category,
  selected,
  warned,
}: {
  width: number;
  height: number;
  depth: number;
  category: string | null;
  selected: boolean;
  warned: boolean;
}) {
  const accent = categoryColor(category);
  const bodyColor = warned ? "#5c252e" : selected ? "#1e3a5f" : "#22354a";
  const emissive = warned ? "#ef4444" : selected ? "#38bdf8" : "#000000";
  const bezelH = Math.max(0.012, height * 0.84);
  return (
    <group>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial
          color={bodyColor}
          metalness={0.55}
          roughness={0.42}
          emissive={emissive}
          emissiveIntensity={warned ? 0.3 : selected ? 0.25 : 0}
        />
      </mesh>
      {/* Front bezel */}
      <mesh position={[0, height / 2, depth / 2 + 0.002]}>
        <boxGeometry args={[width * 0.94, bezelH, 0.004]} />
        <meshStandardMaterial color="#0f1c2c" metalness={0.45} roughness={0.5} />
      </mesh>
      {/* Category indicator bar */}
      <mesh position={[-width * 0.38, height / 2, depth / 2 + 0.005]}>
        <boxGeometry args={[Math.max(0.008, width * 0.08), bezelH * 0.72, 0.003]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.1} toneMapped={false} />
      </mesh>
      {/* Status LED */}
      <mesh position={[width * 0.36, height * 0.62, depth / 2 + 0.005]}>
        <boxGeometry args={[Math.max(0.006, width * 0.05), Math.max(0.006, height * 0.14), 0.003]} />
        <meshStandardMaterial
          color={warned ? "#fbbf24" : "#34d399"}
          emissive={warned ? "#fbbf24" : "#34d399"}
          emissiveIntensity={1.5}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function StorageDeviceMesh({
  item,
  compartmentHeightMm,
  selected,
  warned,
  editable,
  openNodes,
  onToggleActuator,
}: {
  item: StorageLayoutItem;
  compartmentHeightMm: number;
  selected: boolean;
  warned: boolean;
  editable: boolean;
  openNodes: ReadonlySet<string>;
  onToggleActuator: (nodeName: string) => void;
}) {
  const model = useVisualModel(item.visual_model_id);
  const w = Math.max(0.03, item.footprint_mm.width / 1000);
  const d = Math.max(0.03, item.footprint_mm.depth / 1000);
  const h = Math.max(0.025, (item.height_mm ?? Math.min(compartmentHeightMm * 0.68, 105)) / 1000);
  const fallback = (
    <ProceduralStorageDevice
      width={w}
      height={h}
      depth={d}
      category={item.category}
      selected={selected}
      warned={warned}
    />
  );
  if (!model) return fallback;
  if (!editable && model.storageSpec?.actuators?.length) {
    return (
      <ArticulatedDeviceModel
        model={model}
        dimensions={[w, h, d]}
        openNodes={openNodes}
        onToggleActuator={onToggleActuator}
        fallback={fallback}
      />
    );
  }
  return (
    <ImportedModel model={model} dimensions={[w, h, d]} fallback={fallback} />
  );
}

function StorageDeviceSlot({
  item,
  compartment,
  position,
  editable,
  selected,
  warned,
  showLabels,
  deviceOpenNodes,
  onToggleDeviceActuator,
  onSelect,
  onMove,
}: {
  item: StorageLayoutItem;
  compartment: StorageCompartment;
  position: StoragePosition;
  editable: boolean;
  selected: boolean;
  warned: boolean;
  showLabels: boolean;
  deviceOpenNodes: ReadonlySet<string>;
  onToggleDeviceActuator: (equipmentId: number, nodeName: string) => void;
  onSelect: (equipmentId: number) => void;
  onMove: (equipmentId: number, compartmentId: string, pos: StoragePosition) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const getState = useThree((state) => state.get);
  const setControls = (enabled: boolean) => {
    const controls = getState().controls as { enabled: boolean } | null;
    if (controls) controls.enabled = enabled;
  };
  const dragRef = useRef<{ plane: THREE.Plane; offset: THREE.Vector3 } | null>(null);
  const [livePos, setLivePos] = useState<StoragePosition | null>(null);

  const activePos = livePos ?? position;
  const localX = (activePos.x_mm - compartment.width_mm / 2) / 1000;
  const localZ = (compartment.depth_mm / 2 - activePos.y_mm) / 1000;
  const rotY = -THREE.MathUtils.degToRad(activePos.rotation_deg);
  const w = Math.max(0.03, item.footprint_mm.width / 1000);
  const d = Math.max(0.03, item.footprint_mm.depth / 1000);
  const h = Math.max(0.025, (item.height_mm ?? Math.min(compartment.height_mm * 0.68, 105)) / 1000);

  const endDrag = (e: ThreeEvent<PointerEvent>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    (e.target as Element).releasePointerCapture?.(e.pointerId);
    setControls(true);
    document.body.style.cursor = editable ? "grab" : "";
    if (livePos) {
      onMove(item.equipment_id, compartment.id, livePos);
    }
    setLivePos(null);
  };

  return (
    <group
      ref={groupRef}
      name={`storage-device-${item.equipment_id}`}
      position={[localX, 0, localZ]}
      rotation={[0, rotY, 0]}
      onClick={(e) => {
        if (e.delta < 5) {
          e.stopPropagation();
          onSelect(item.equipment_id);
        }
      }}
      onPointerOver={
        editable
          ? (e) => {
              e.stopPropagation();
              document.body.style.cursor = "grab";
            }
          : undefined
      }
      onPointerOut={
        editable
          ? () => {
              if (!dragRef.current) document.body.style.cursor = "";
            }
          : undefined
      }
      onPointerDown={
        editable
          ? (e) => {
              const group = groupRef.current;
              if (!group) return;
              e.stopPropagation();
              const world = group.getWorldPosition(new THREE.Vector3());
              const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -world.y);
              const hit = e.ray.intersectPlane(plane, new THREE.Vector3());
              if (!hit) return;
              dragRef.current = { plane, offset: world.sub(hit) };
              (e.target as Element).setPointerCapture?.(e.pointerId);
              setControls(false);
              document.body.style.cursor = "grabbing";
              onSelect(item.equipment_id);
            }
          : undefined
      }
      onPointerMove={
        editable
          ? (e) => {
              const state = dragRef.current;
              const parent = groupRef.current?.parent;
              if (!state || !parent) return;
              e.stopPropagation();
              const hit = e.ray.intersectPlane(state.plane, new THREE.Vector3());
              if (!hit) return;
              const local = parent.worldToLocal(hit.add(state.offset));
              const x_mm = local.x * 1000 + compartment.width_mm / 2;
              const y_mm = compartment.depth_mm / 2 - local.z * 1000;
              setLivePos(
                clampPositionToCompartment(
                  { x_mm, y_mm, rotation_deg: position.rotation_deg },
                  item.footprint_mm,
                  compartment,
                  SNAP_MM,
                ),
              );
            }
          : undefined
      }
      onPointerUp={editable ? endDrag : undefined}
      onPointerCancel={editable ? endDrag : undefined}
    >
      {/* Footprint outline pad for selection / warning feedback */}
      {(selected || warned || editable) && (
        <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[w + 0.016, d + 0.016]} />
          <meshBasicMaterial
            color={warned ? "#f87171" : selected ? "#fbbf24" : "#38bdf8"}
            transparent
            opacity={warned ? 0.36 : selected ? 0.3 : 0.12}
            depthWrite={false}
          />
        </mesh>
      )}
      <StorageDeviceMesh
        item={item}
        compartmentHeightMm={compartment.height_mm}
        selected={selected}
        warned={warned}
        editable={editable}
        openNodes={deviceOpenNodes}
        onToggleActuator={(nodeName) => onToggleDeviceActuator(item.equipment_id, nodeName)}
      />
      {showLabels && (
        <SceneHtml center position={[0, h + 0.05, 0]} zIndexRange={[5, 1]}>
          <button
            type="button"
            className="dcim-device-tag"
            aria-pressed={selected}
            title={`${item.name || item.sku} (${activePos.x_mm}, ${activePos.y_mm} mm)`}
            onClick={(ev) => {
              ev.stopPropagation();
              onSelect(item.equipment_id);
            }}
          >
            {item.name || item.sku}
          </button>
        </SceneHtml>
      )}
    </group>
  );
}

function CompartmentSurfaceLayer({
  compartment,
  items,
  isActive,
  isAccessible,
  arrange,
  selectedEquipmentId,
  warnedIds,
  showLabels,
  canClickToPlace,
  surfaceColor,
  deviceOpenByEquipment,
  onToggleDeviceActuator,
  onSelectEquipment,
  onMoveItem,
  onClickSurface,
}: {
  compartment: StorageCompartment;
  /** The chosen floor colour, laid over the model's shelf so it stands apart from the cabinet body. */
  surfaceColor: string;
  items: readonly StorageLayoutItem[];
  isActive: boolean;
  isAccessible: boolean;
  arrange: boolean;
  selectedEquipmentId: number | null;
  warnedIds: ReadonlySet<number>;
  showLabels: boolean;
  canClickToPlace: boolean;
  deviceOpenByEquipment: ReadonlyMap<number, ReadonlySet<string>>;
  onToggleDeviceActuator: (equipmentId: number, nodeName: string) => void;
  onSelectEquipment: (id: number) => void;
  onMoveItem: (equipmentId: number, compartmentId: string, pos: StoragePosition) => void;
  onClickSurface?: (compartment: StorageCompartment, localX: number, localZ: number) => void;
}) {
  const w = compartment.width_mm / 1000;
  const d = compartment.depth_mm / 1000;
  const showPad = isAccessible && (isActive || arrange);
  const emptySet = useMemo<ReadonlySet<string>>(() => new Set(), []);

  return (
    <group position={compartment.surface_origin_m}>
      <mesh name="storage-surface-mat" position={[0, 0.0006, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[w * 0.995, d * 0.995]} />
        <meshStandardMaterial color={surfaceColor} roughness={0.85} metalness={0.05} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      {showPad && (
        <mesh
          position={[0, 0.0012, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          onClick={
            canClickToPlace && onClickSurface
              ? (e) => {
                  if (e.delta >= 5) return;
                  e.stopPropagation();
                  const local = e.object.parent?.worldToLocal(e.point.clone());
                  if (local) onClickSurface(compartment, local.x, local.z);
                }
              : undefined
          }
        >
          <planeGeometry args={[w, d]} />
          <meshBasicMaterial
            color={isActive ? "#38bdf8" : "#34d399"}
            transparent
            opacity={isActive ? (arrange ? 0.18 : 0.1) : 0.06}
            depthWrite={false}
          />
        </mesh>
      )}
      {items.map((item) => {
        const pos = resolveItemPosition(item, items, compartment);
        return (
          <StorageDeviceSlot
            key={item.equipment_id}
            item={item}
            compartment={compartment}
            position={pos}
            editable={arrange && isAccessible}
            selected={selectedEquipmentId === item.equipment_id}
            warned={warnedIds.has(item.equipment_id) || item.is_out_of_bounds}
            showLabels={showLabels}
            deviceOpenNodes={deviceOpenByEquipment.get(item.equipment_id) ?? emptySet}
            onToggleDeviceActuator={onToggleDeviceActuator}
            onSelect={onSelectEquipment}
            onMove={onMoveItem}
          />
        );
      })}
    </group>
  );
}

function itemsEqual(a: readonly StorageLayoutItem[], b: readonly StorageLayoutItem[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (x.equipment_id !== y.equipment_id || x.compartment_id !== y.compartment_id) return false;
    if ((x.position == null) !== (y.position == null)) return false;
    if (
      x.position &&
      y.position &&
      (x.position.x_mm !== y.position.x_mm ||
        x.position.y_mm !== y.position.y_mm ||
        x.position.rotation_deg !== y.position.rotation_deg)
    ) {
      return false;
    }
  }
  return true;
}

export function StorageInspector({
  station,
  onClose,
}: {
  station: StationData;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { data, isLoading, isError, refetch } = useGetStationStorageLayoutQuery(station.id);
  const [saveLayout, { isLoading: saving }] = useSaveStationStorageLayoutMutation();
  const [placeEquipment, { isLoading: placing }] = usePlaceEquipmentInStorageMutation();
  const [removeEquipment, { isLoading: removing }] = useRemoveEquipmentFromStorageMutation();

  const parentLibrary = useContext(LibraryContext);
  const mergedLibrary = useMemo(() => {
    const extra = data?.visual_models;
    if (!extra?.length) return parentLibrary;
    const merged = new Map(parentLibrary);
    for (const asset of extra) {
      merged.set(asset.id, resolveAsset(asset));
    }
    return merged;
  }, [parentLibrary, data?.visual_models]);

  const effectiveStationModelId = data?.visual_model_id ?? station.visualModelId;
  const stationModel = effectiveStationModelId == null ? undefined : mergedLibrary.get(effectiveStationModelId);

  const [draftState, setDraftState] = useState<{ key: string; items: StorageLayoutItem[] } | null>(null);
  const [openNodes, setOpenNodes] = useState<Set<string>>(() => new Set());
  const [actuatorAngles, setActuatorAngles] = useState<ReadonlyMap<string, number>>(() => new Map());
  const [deviceOpenByEquipment, setDeviceOpenByEquipment] = useState<ReadonlyMap<number, ReadonlySet<string>>>(() => new Map());
  const [selectedCompartmentId, setSelectedCompartmentId] = useState<string | null>(null);
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<number | null>(null);
  const [view, setView] = useState<StorageView>("iso");
  const [focusSeq, setFocusSeq] = useState(0);
  const [xray, setXray] = useState(false);
  const [showLabels, setShowLabels] = useState(false);
  const surface = useSurfaceColor();
  const [arrange, setArrange] = useState(false);
  const [hoveredActuator, setHoveredActuator] = useState<string | null>(null);
  const [bounds, setBounds] = useState<ArticulatedModelBounds>({
    width: 1.0,
    height: 1.8,
    depth: 0.55,
    offset: [0, 0, 0],
  });
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showAddDrawer, setShowAddDrawer] = useState(false);
  const [equipmentQuery, setEquipmentQuery] = useState("");
  const [unassignedOnly, setUnassignedOnly] = useState(true);
  const [confirmRemoveId, setConfirmRemoveId] = useState<number | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const compartments = useMemo(() => data?.compartments ?? [], [data?.compartments]);
  const actuators = useMemo(() => data?.actuators ?? [], [data?.actuators]);
  const serverItems = useMemo(() => data?.items ?? [], [data?.items]);
  const canEdit = Boolean(data?.can_edit);
  const serverKey = data ? `${data.version}:${data.revision}` : "";

  const draftItems = useMemo(
    () => (draftState && draftState.key === serverKey ? draftState.items : serverItems),
    [draftState, serverKey, serverItems],
  );
  const activeCompartmentId = selectedCompartmentId ?? compartments[0]?.id ?? null;

  const dirty = useMemo(
    () => Boolean(data) && !itemsEqual(draftItems, serverItems),
    [data, draftItems, serverItems],
  );

  const localWarnings = useMemo(
    () => computeLocalStorageWarnings(draftItems, compartments),
    [draftItems, compartments],
  );

  const warnedIds = useMemo(() => {
    const set = new Set<number>();
    for (const w of localWarnings) {
      for (const id of w.equipment_ids) set.add(id);
    }
    return set;
  }, [localWarnings]);

  const compartmentById = useMemo(
    () => new Map(compartments.map((c) => [c.id, c])),
    [compartments],
  );
  const actuatorByNode = useMemo(
    () => new Map(actuators.map((a) => [a.node, a])),
    [actuators],
  );

  const itemsByCompartment = useMemo(() => {
    const map = new Map<string, StorageLayoutItem[]>();
    for (const item of draftItems) {
      if (!item.compartment_id) continue;
      const list = map.get(item.compartment_id) ?? [];
      list.push(item);
      map.set(item.compartment_id, list);
    }
    return map;
  }, [draftItems]);

  const unassignedItems = useMemo(
    () => draftItems.filter((item) => !item.compartment_id),
    [draftItems],
  );

  const selectedItem = useMemo(
    () => draftItems.find((i) => i.equipment_id === selectedEquipmentId) ?? null,
    [draftItems, selectedEquipmentId],
  );

  const activeCompartment = activeCompartmentId ? compartmentById.get(activeCompartmentId) ?? null : null;

  // Compute approximate world focus point only when a compartment is explicitly selected;
  // otherwise keep null so StorageCamera frames the full cabinet centered vertically.
  const focusTarget = useMemo<[number, number, number] | null>(() => {
    const focusedCompartment = selectedCompartmentId ? compartmentById.get(selectedCompartmentId) ?? null : null;
    if (!focusedCompartment) return null;
    const [ox, oy, oz] = focusedCompartment.surface_origin_m;
    let tx = ox + bounds.offset[0];
    let ty = oy + bounds.offset[1];
    let tz = oz + bounds.offset[2];
    if (focusedCompartment.attach_to_node) {
      const rest = bounds.nodeRestPositions?.[focusedCompartment.attach_to_node];
      if (rest) {
        tx += rest[0];
        ty += rest[1];
        tz += rest[2];
      } else {
        const idx = compartments.findIndex((c) => c.id === focusedCompartment.id);
        if (ty < 0.08 && compartments.length > 0 && idx >= 0) {
          ty = ((idx + 0.5) / compartments.length) * bounds.height * 0.88 + 0.08;
        }
      }
      const act = actuatorByNode.get(focusedCompartment.attach_to_node);
      if (act?.kind === "slide" && openNodes.has(act.node)) {
        const travel = act.travel_m ?? 0;
        if (act.axis === "x") tx += travel;
        else if (act.axis === "y") ty += travel;
        else tz += travel;
      }
    }
    return [tx, ty, tz];
  }, [selectedCompartmentId, compartmentById, bounds, compartments, actuatorByNode, openNodes]);

  const handleBoundsReady = useCallback((next: ArticulatedModelBounds) => {
    setBounds((prev) =>
      Math.abs(prev.width - next.width) < 1e-4 &&
      Math.abs(prev.height - next.height) < 1e-4 &&
      Math.abs(prev.depth - next.depth) < 1e-4
        ? prev
        : next,
    );
  }, []);

  const handleToggleActuator = useCallback(
    (nodeName: string) => {
      const act = actuatorByNode.get(nodeName);
      setOpenNodes((prev) => {
        const next = toggleActuatorSet(prev, nodeName, actuators, true);
        if (act?.compartment_id && next.has(nodeName)) {
          setSelectedCompartmentId(act.compartment_id);
        } else if (act?.covers_compartments?.length && next.has(nodeName)) {
          setSelectedCompartmentId(act.covers_compartments[0]);
        }
        return next;
      });
    },
    [actuators, actuatorByNode],
  );

  const handleSetAngle = useCallback(
    (nodeName: string, angleDeg: number) => {
      const next = setActuatorAngle(openNodes, actuatorAngles, nodeName, angleDeg, actuators, true);
      setOpenNodes(next.open);
      setActuatorAngles(next.angles);
    },
    [openNodes, actuatorAngles, actuators],
  );

  const handleToggleDeviceActuator = useCallback(
    (equipmentId: number, nodeName: string) => {
      const item = draftItems.find((i) => i.equipment_id === equipmentId);
      const devModel = item?.visual_model_id != null ? mergedLibrary.get(item.visual_model_id) : undefined;
      const devActuators = devModel?.storageSpec?.actuators;
      setDeviceOpenByEquipment((prev) => {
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
    [draftItems, mergedLibrary],
  );

  const handleSelectCompartment = useCallback(
    (comp: StorageCompartment) => {
      setSelectedCompartmentId(comp.id);
      setOpenNodes((prev) => openActuatorsForCompartment(prev, comp, actuators, true));
      setFocusSeq((n) => n + 1);
    },
    [actuators],
  );

  const allActuatorsOpen = actuators.length > 0 && actuators.every((a) => openNodes.has(a.node));
  const handleToggleAll = () => {
    if (allActuatorsOpen) {
      setOpenNodes(new Set());
    } else {
      setOpenNodes(new Set(actuators.map((a) => a.node)));
    }
  };

  const updateItemPlacement = useCallback(
    (equipmentId: number, compartmentId: string | null, position: StoragePosition | null) => {
      setDraftState((prev) => {
        const base = prev && prev.key === serverKey ? prev.items : serverItems;
        return {
          key: serverKey,
          items: base.map((item) => {
            if (item.equipment_id !== equipmentId) return item;
            const comp = compartmentId ? compartmentById.get(compartmentId) : undefined;
            const outOfBounds =
              Boolean(comp && position) && !fitsCompartment(comp!, item.footprint_mm, position!);
            return {
              ...item,
              compartment_id: compartmentId,
              position,
              is_out_of_bounds: outOfBounds,
            };
          }),
        };
      });
      setActionError(null);
    },
    [compartmentById, serverKey, serverItems],
  );

  const handleMoveToCompartment = useCallback(
    (item: StorageLayoutItem, targetCompartmentId: string | null) => {
      if (!targetCompartmentId) {
        updateItemPlacement(item.equipment_id, null, null);
        return;
      }
      const comp = compartmentById.get(targetCompartmentId);
      if (!comp) return;
      const pos = autoPlaceInCompartment(draftItems, item.equipment_id, item.footprint_mm, comp);
      updateItemPlacement(item.equipment_id, comp.id, pos);
      handleSelectCompartment(comp);
      setSelectedEquipmentId(item.equipment_id);
    },
    [compartmentById, draftItems, updateItemPlacement, handleSelectCompartment],
  );

  const handleRotateSelected = useCallback(
    (deltaDeg: number) => {
      if (!canEdit || !selectedItem || !selectedItem.compartment_id) return;
      const comp = compartmentById.get(selectedItem.compartment_id);
      if (!comp) return;
      const currentPos = resolveItemPosition(
        selectedItem,
        itemsByCompartment.get(comp.id) ?? [],
        comp,
      );
      const nextPos = clampPositionToCompartment(
        {
          ...currentPos,
          rotation_deg: normalizeRotationDeg(currentPos.rotation_deg + deltaDeg),
        },
        selectedItem.footprint_mm,
        comp,
        SNAP_MM,
      );
      updateItemPlacement(selectedItem.equipment_id, comp.id, nextPos);
    },
    [canEdit, selectedItem, compartmentById, itemsByCompartment, updateItemPlacement],
  );

  const handleAutoFitSelected = useCallback(() => {
    if (!canEdit || !selectedItem || !selectedItem.compartment_id) return;
    const comp = compartmentById.get(selectedItem.compartment_id);
    if (!comp) return;
    const pos = autoPlaceInCompartment(draftItems, selectedItem.equipment_id, selectedItem.footprint_mm, comp);
    updateItemPlacement(selectedItem.equipment_id, comp.id, pos);
  }, [canEdit, selectedItem, compartmentById, draftItems, updateItemPlacement]);

  // Keyboard shortcut: 'R' rotates the selected device by 90° while arranging.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.key === "r" || e.key === "R") && canEdit && selectedItem?.compartment_id) {
        e.preventDefault();
        handleRotateSelected(90);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canEdit, selectedItem, handleRotateSelected]);

  // Click empty spot on an open compartment surface to place an unassigned selected device right there.
  const handleClickSurface = useCallback(
    (comp: StorageCompartment, localX: number, localZ: number) => {
      if (!arrange || !canEdit || !selectedItem) return;
      if (selectedItem.compartment_id && selectedItem.compartment_id !== comp.id) return;
      const x_mm = localX * 1000 + comp.width_mm / 2;
      const y_mm = comp.depth_mm / 2 - localZ * 1000;
      const pos = clampPositionToCompartment(
        { x_mm, y_mm, rotation_deg: selectedItem.position?.rotation_deg ?? 0 },
        selectedItem.footprint_mm,
        comp,
        SNAP_MM,
      );
      updateItemPlacement(selectedItem.equipment_id, comp.id, pos);
    },
    [arrange, canEdit, selectedItem, updateItemPlacement],
  );

  const handleSave = async () => {
    if (!data || !dirty) return;
    setActionError(null);
    setConflictError(null);
    try {
      const saved = await saveLayout({
        stationId: station.id,
        body: {
          version: data.version,
          revision: data.revision,
          items: draftItems.map((item) => ({
            equipment_id: item.equipment_id,
            assignment_id: item.assignment_id,
            compartment_id: item.compartment_id,
            position: item.compartment_id ? item.position : null,
          })),
        },
      }).unwrap();
      setDraftState({ key: `${saved.version}:${saved.revision}`, items: saved.items });
    } catch (err) {
      if (isVersionConflict(err)) {
        setConflictError("Another operator updated this storage layout. Reload to see the latest arrangement.");
      } else {
        setActionError(formatApiError(err, "Unable to save storage layout."));
      }
    }
  };

  const handleDiscard = () => {
    setDraftState(null);
    setActionError(null);
    setConflictError(null);
  };

  const handleReload = async () => {
    setConflictError(null);
    setActionError(null);
    setDraftState(null);
    await refetch();
  };

  const { data: searchResults = [], isFetching: searching } = useSearchPlaceableEquipmentQuery(
    { q: equipmentQuery, unassignedOnly },
    { skip: !showAddDrawer || !canEdit },
  );

  const existingIds = useMemo(
    () => new Set(draftItems.map((i) => i.equipment_id)),
    [draftItems],
  );
  const availableToAdd = useMemo(
    () =>
      searchResults.filter(
        (item) => !existingIds.has(item.id) && (!unassignedOnly || !item.placementLabel),
      ),
    [searchResults, existingIds, unassignedOnly],
  );

  const handleAddEquipment = async (equipmentId: number) => {
    if (dirty) return;
    setActionError(null);
    const targetCompId = activeCompartmentId ?? compartments[0]?.id ?? "";
    try {
      await placeEquipment({
        equipmentId,
        stationId: station.id,
        storageCompartment: targetCompId,
      }).unwrap();
      setSelectedEquipmentId(equipmentId);
      const comp = targetCompId ? compartmentById.get(targetCompId) : undefined;
      if (comp) handleSelectCompartment(comp);
    } catch (err) {
      setActionError(formatApiError(err, "Unable to add equipment to this cabinet."));
    }
  };

  const handleRemoveEquipment = async (equipmentId: number) => {
    if (dirty) return;
    setActionError(null);
    try {
      await removeEquipment({ equipmentId, stationId: station.id }).unwrap();
      setConfirmRemoveId(null);
      if (selectedEquipmentId === equipmentId) setSelectedEquipmentId(null);
    } catch (err) {
      setActionError(formatApiError(err, "Unable to remove equipment from this cabinet."));
    }
  };

  const handleSelectEquipment = useCallback(
    (equipmentId: number) => {
      setSelectedEquipmentId(equipmentId);
      setConfirmRemoveId(null);
      const found = draftItems.find((i) => i.equipment_id === equipmentId);
      if (found?.compartment_id) {
        const comp = compartmentById.get(found.compartment_id);
        if (comp) {
          setSelectedCompartmentId(comp.id);
          setOpenNodes((prev) => openActuatorsForCompartment(prev, comp, actuators, true));
        }
      }
    },
    [draftItems, compartmentById, actuators],
  );

  const hoveredLabel = useMemo(() => {
    if (!hoveredActuator) return null;
    const act = actuatorByNode.get(hoveredActuator);
    if (!act) return null;
    const isOpen = openNodes.has(act.node);
    const verb = act.kind === "slide" ? (isOpen ? "Close" : "Pull out") : isOpen ? "Close" : "Open";
    if (act.compartment_id) {
      const comp = compartmentById.get(act.compartment_id);
      return `${verb} ${comp?.label ?? act.node}`;
    }
    return `${verb} ${act.node.replace(/_/g, " ")}`;
  }, [hoveredActuator, actuatorByNode, openNodes, compartmentById]);

  const useGlbModel = data?.spec_source === "visual_model" ? stationModel : undefined;

  return (
    <dialog
      ref={dialogRef}
      className="dcim-bench-dialog dcim-storage-dialog"
      aria-label={`${station.name} 3D Storage Inspector`}
      onCancel={onClose}
    >
      <header>
        <div>
          <small>
            3D storage inspector · slot {station.slotCode ?? "unplaced"}
            {data && (
              <>
                {" · "}
                {compartments.length} {compartments.length === 1 ? "compartment" : "compartments"}
                {data.spec_source === "fallback" ? " · Schematic" : ""}
              </>
            )}
          </small>
          <h2>{station.name}</h2>
        </div>

        <div className="dcim-inspector-controls">
          {(["iso", "front", "top"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => {
                setView(v);
                setFocusSeq((n) => n + 1);
              }}
            >
              {v === "iso" ? "3D" : v === "front" ? "Front" : "Top"}
            </button>
          ))}
          {actuators.length > 0 && (
            <button type="button" onClick={handleToggleAll} aria-pressed={allActuatorsOpen}>
              {allActuatorsOpen ? "Close all" : "Open all"}
            </button>
          )}
          <button type="button" aria-pressed={xray} onClick={() => setXray((x) => !x)}>
            <Eye size={13} />
            X-Ray
          </button>
          <button type="button" aria-pressed={showLabels} onClick={() => setShowLabels((l) => !l)}>
            Labels
          </button>
          <SurfaceColorPicker value={surface.key} onChange={surface.choose} />
          {canEdit && (
            <button
              type="button"
              aria-pressed={arrange}
              onClick={() => setArrange((a) => !a)}
              className="dcim-storage-arrange-btn"
            >
              {arrange ? "Arranging" : "Arrange"}
            </button>
          )}
          {dirty && canEdit && (
            <>
              <button
                type="button"
                className="is-primary"
                disabled={saving}
                onClick={handleSave}
              >
                <Check size={13} />
                {saving ? "Saving…" : "Save"}
              </button>
              <button type="button" disabled={saving} onClick={handleDiscard}>
                <RotateCcw size={13} />
                Discard
              </button>
            </>
          )}
          <button type="button" autoFocus onClick={onClose}>
            <X size={13} />
            Close
          </button>
        </div>
      </header>

      <div className="dcim-storage-body">
        <div className="dcim-storage-stage" data-arranging={arrange || undefined}>
          {hoveredLabel && (
            <p className="dcim-storage-hover-pill" role="status">
              Click to {hoveredLabel.toLowerCase()}
            </p>
          )}
          {arrange && !hoveredLabel && (
            <p className="dcim-bench-hint" role="status">
              Drag equipment inside open drawers or shelves (10 mm snap). Press R to rotate 90°.
            </p>
          )}
          {isLoading ? (
            <div className="dcim-storage-loading">Loading storage layout…</div>
          ) : isError || !data ? (
            <div className="dcim-storage-loading">
              <p>Could not load storage layout for this station.</p>
              <button type="button" onClick={handleReload}>
                <RefreshCw size={13} /> Retry
              </button>
            </div>
          ) : (
            <Canvas camera={{ position: [1.8, 1.35, 2.3], fov: 40 }} shadows dpr={[1, 2]}>
              <DetailLevel detail>
                <color attach="background" args={["#0b1523"]} />
                <Environment resolution={256} frames={1}>
                  <Lightformer form="rect" intensity={2.3} color="#dceeff" position={[0, 4.5, 2]} rotation-x={Math.PI / 2} scale={[7, 7, 1]} />
                  <Lightformer form="rect" intensity={1.3} color="#7dd3fc" position={[4, 2.2, 2]} rotation-y={-Math.PI / 2} scale={[5, 4, 1]} />
                  <Lightformer form="rect" intensity={1.1} color="#a5f3fc" position={[-4, 2, 1]} rotation-y={Math.PI / 2} scale={[5, 3, 1]} />
                </Environment>
                <ambientLight intensity={0.72} />
                <hemisphereLight args={["#dbeafe", "#24364d", 1.05]} />
                <directionalLight position={[3, 6, 4.5]} intensity={1.85} castShadow />
                <directionalLight position={[-3, 3, -3]} intensity={0.85} color="#93c5fd" />

                <LibraryContext.Provider value={mergedLibrary}>
                  <ArticulatedModel
                    model={useGlbModel}
                    compartments={compartments}
                    actuators={actuators}
                    openNodes={openNodes}
                    actuatorAngles={actuatorAngles}
                    xray={xray}
                    onToggleActuator={handleToggleActuator}
                    onHoverActuator={setHoveredActuator}
                    onBoundsReady={handleBoundsReady}
                    renderCompartment={(comp) => {
                      const compItems = itemsByCompartment.get(comp.id) ?? [];
                      const accessible = isCompartmentAccessible(comp, openNodes);
                      return (
                        <CompartmentSurfaceLayer
                          compartment={comp}
                          items={compItems}
                          isActive={activeCompartmentId === comp.id}
                          isAccessible={accessible}
                          arrange={arrange}
                          selectedEquipmentId={selectedEquipmentId}
                          warnedIds={warnedIds}
                          showLabels={showLabels && (accessible || xray)}
                          canClickToPlace={
                            arrange &&
                            canEdit &&
                            Boolean(selectedItem && !selectedItem.compartment_id)
                          }
                          surfaceColor={surface.color}
                          deviceOpenByEquipment={deviceOpenByEquipment}
                          onToggleDeviceActuator={handleToggleDeviceActuator}
                          onSelectEquipment={handleSelectEquipment}
                          onMoveItem={updateItemPlacement}
                          onClickSurface={handleClickSurface}
                        />
                      );
                    }}
                  />
                </LibraryContext.Provider>

                <ContactShadows position={[0, 0.002, 0]} scale={4.5} blur={2.2} opacity={0.55} color="#020617" />
                <StorageCamera
                  view={view}
                  bounds={bounds}
                  focusTarget={focusTarget}
                  focusSeq={focusSeq}
                />
              </DetailLevel>
            </Canvas>
          )}
        </div>

        <aside className="dcim-storage-panel" aria-label="Storage compartments and equipment">
          {conflictError && (
            <div className="dcim-storage-banner is-error" role="alert">
              <AlertTriangle size={14} />
              <div>
                <p>{conflictError}</p>
                <button type="button" onClick={handleReload}>
                  <RefreshCw size={12} /> Reload latest
                </button>
              </div>
            </div>
          )}

          {actionError && (
            <div className="dcim-storage-banner is-error" role="alert">
              <AlertTriangle size={14} />
              <p>{actionError}</p>
            </div>
          )}

          {localWarnings.length > 0 && (
            <div className="dcim-storage-banner is-warning" role="status">
              <AlertTriangle size={14} />
              <div>
                <strong>{localWarnings.length} layout {localWarnings.length === 1 ? "warning" : "warnings"}</strong>
                <ul>
                  {localWarnings.slice(0, 4).map((w, idx) => (
                    <li key={`${w.code}-${idx}`}>
                      {w.code === "overlap"
                        ? "Devices overlap inside a compartment"
                        : w.code === "height_exceeded"
                          ? "Device height exceeds compartment clearance"
                          : "Device references an unknown compartment"}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Compartments section */}
          <section className="dcim-storage-section">
            <div className="dcim-storage-section-head">
              <h4>
                <Layers size={13} />
                Compartments ({compartments.length})
              </h4>
              {canEdit && (
                <button
                  type="button"
                  aria-pressed={showAddDrawer}
                  disabled={dirty}
                  title={dirty ? "Save or discard layout edits before adding equipment" : "Add equipment to this cabinet"}
                  onClick={() => setShowAddDrawer((v) => !v)}
                >
                  <Plus size={12} />
                  Add
                </button>
              )}
            </div>

            {showAddDrawer && canEdit && (
              <div className="dcim-storage-add-box">
                <div className="dcim-storage-search">
                  <Search size={13} />
                  <input
                    value={equipmentQuery}
                    onChange={(e) => setEquipmentQuery(e.target.value)}
                    placeholder="Search SKU or equipment name…"
                    aria-label="Search equipment to place"
                  />
                </div>
                <label className="dcim-storage-checkbox">
                  <input
                    type="checkbox"
                    checked={unassignedOnly}
                    onChange={(e) => setUnassignedOnly(e.target.checked)}
                  />
                  Unassigned equipment only
                </label>
                {activeCompartment && (
                  <small className="dcim-muted">
                    Adding to: <strong>{activeCompartment.label}</strong>
                  </small>
                )}
                <div className="dcim-storage-add-list">
                  {searching ? (
                    <small className="dcim-muted">Searching…</small>
                  ) : availableToAdd.length === 0 ? (
                    <small className="dcim-muted">No matching equipment found.</small>
                  ) : (
                    availableToAdd.slice(0, 8).map((eq) => (
                      <div key={eq.id} className="dcim-storage-add-row">
                        <div>
                          <strong>{eq.name || eq.sku}</strong>
                          <small>
                            {eq.sku}
                            {eq.category ? ` · ${eq.category}` : ""}
                            {eq.placementLabel ? ` · ${eq.placementLabel}` : ""}
                          </small>
                        </div>
                        <button
                          type="button"
                          disabled={placing || dirty}
                          onClick={() => handleAddEquipment(eq.id)}
                        >
                          <Plus size={12} />
                          Place
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            <ul className="dcim-storage-comp-list">
              {compartments.map((comp) => {
                const count = itemsByCompartment.get(comp.id)?.length ?? 0;
                const isOpen = isCompartmentAccessible(comp, openNodes);
                const isActive = activeCompartmentId === comp.id;
                const hasActuator = Boolean(comp.attach_to_node || comp.door_nodes.length > 0);
                return (
                  <li key={comp.id}>
                    <button
                      type="button"
                      className={`dcim-storage-comp-btn${isActive ? " is-active" : ""}`}
                      onClick={() => handleSelectCompartment(comp)}
                    >
                      <div className="dcim-storage-comp-title">
                        <strong>{comp.label}</strong>
                        <span className="dcim-storage-count">{count}</span>
                      </div>
                      <small>
                        {comp.width_mm}×{comp.depth_mm}×{comp.height_mm} mm
                        {hasActuator ? (isOpen ? " · Open" : " · Closed") : ""}
                      </small>
                    </button>
                    {comp.attach_to_node && (
                      <button
                        type="button"
                        className="dcim-storage-act-btn"
                        title={openNodes.has(comp.attach_to_node) ? "Close drawer" : "Pull out drawer"}
                        onClick={() => handleToggleActuator(comp.attach_to_node!)}
                      >
                        {openNodes.has(comp.attach_to_node) ? "Close" : "Pull"}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Doors, lids, detach panels, and folding actuators with snap_deg presets */}
          {(() => {
            const visibleActs = actuators.filter(
              (a) => !a.linked && (a.kind === "hinge" || a.kind === "detach" || !a.compartment_id),
            );
            if (visibleActs.length === 0) return null;
            return (
              <section className="dcim-storage-section" aria-label="Doors, lids, and folding controls">
                <h4>Doors, lids &amp; folding ({visibleActs.length})</h4>
                <ul className="dcim-actuator-strip">
                  {visibleActs.map((act) => {
                    const isOpen = openNodes.has(act.node);
                    const stops = actuatorStopAngles(act);
                    const activeAngle = isOpen ? (actuatorAngles.get(act.node) ?? act.open_angle_deg ?? 0) : 0;
                    const label = formatActuatorLabel(act, compartmentById);
                    const verb = isOpen
                      ? act.kind === "detach" ? "Refit" : "Close"
                      : act.kind === "slide" ? "Pull" : act.kind === "detach" ? "Remove" : "Open";
                    return (
                      <li key={act.node} className="dcim-actuator-row">
                        <button
                          type="button"
                          aria-pressed={isOpen}
                          onClick={() => handleToggleActuator(act.node)}
                        >
                          {verb} {label}
                        </button>
                        {stops.length > 1 && (
                          <div className="dcim-snap-pills" role="group" aria-label={`${label} angles`}>
                            {stops.map((deg) => (
                              <button
                                key={deg}
                                type="button"
                                className="dcim-snap-pill"
                                aria-pressed={isOpen && Math.abs(activeAngle - deg) < 0.5}
                                onClick={() => handleSetAngle(act.node, deg)}
                              >
                                {Math.abs(Math.round(deg))}°
                              </button>
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })()}

          {/* Active compartment equipment list */}
          {activeCompartment && (
            <section className="dcim-storage-section">
              <h4>
                <Box size={13} />
                {activeCompartment.label} ({(itemsByCompartment.get(activeCompartment.id) ?? []).length})
              </h4>
              {(itemsByCompartment.get(activeCompartment.id) ?? []).length === 0 ? (
                <p className="dcim-muted">Empty compartment.</p>
              ) : (
                <ul className="dcim-storage-item-list">
                  {(itemsByCompartment.get(activeCompartment.id) ?? []).map((item) => {
                    const isSelected = item.equipment_id === selectedEquipmentId;
                    const isWarned = warnedIds.has(item.equipment_id) || item.is_out_of_bounds;
                    return (
                      <li key={item.equipment_id}>
                        <button
                          type="button"
                          className={`dcim-storage-item-btn${isSelected ? " is-active" : ""}${isWarned ? " is-warned" : ""}`}
                          onClick={() => handleSelectEquipment(item.equipment_id)}
                        >
                          <i style={{ background: categoryColor(item.category) }} />
                          <span>
                            <strong>{item.name || item.sku}</strong>
                            <small>
                              {item.sku} · {Math.round(item.footprint_mm.width)}×{Math.round(item.footprint_mm.depth)} mm
                            </small>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {/* Selected equipment controls */}
          {selectedItem && (
            <section className="dcim-storage-section dcim-storage-selected">
              <h4>Selected device</h4>
              <div className="dcim-storage-selected-head">
                <strong>{selectedItem.name || selectedItem.sku}</strong>
                <small>
                  {selectedItem.sku} · {selectedItem.category ?? "Uncategorized"} ·{" "}
                  {Math.round(selectedItem.footprint_mm.width)}×{Math.round(selectedItem.footprint_mm.depth)}
                  {selectedItem.height_mm != null ? `×${Math.round(selectedItem.height_mm)}` : ""} mm
                  {selectedItem.dimensions_source?.value === "product_model" ? " · manufacturer size" : ""}
                </small>
                {estimatedSizeNote(selectedItem.dimensions_source, selectedItem.category) && (
                  <small className="dcim-size-estimated" title="Record its real size here or on the equipment page, or the published size on its product model.">
                    {estimatedSizeNote(selectedItem.dimensions_source, selectedItem.category)}
                  </small>
                )}
                {selectedItem.position && (
                  <small>
                    Pos: ({selectedItem.position.x_mm}, {selectedItem.position.y_mm}) mm ·{" "}
                    {selectedItem.position.rotation_deg}°
                  </small>
                )}
              </div>
              <EquipmentSizeEditor
                key={selectedItem.equipment_id}
                equipmentId={selectedItem.equipment_id}
                name={selectedItem.name || selectedItem.sku}
                disabled={dirty}
                drawn={{ ...selectedItem.footprint_mm, height: selectedItem.height_mm }}
              />

              {canEdit && (
                <div className="dcim-storage-controls-stack">
                  <label>
                    Compartment
                    <select
                      value={selectedItem.compartment_id ?? ""}
                      onChange={(e) =>
                        handleMoveToCompartment(selectedItem, e.target.value || null)
                      }
                    >
                      <option value="">Unassigned in cabinet</option>
                      {compartments.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="dcim-storage-btn-row">
                    <button
                      type="button"
                      disabled={!selectedItem.compartment_id}
                      onClick={() => handleRotateSelected(90)}
                      title="Rotate 90° clockwise (shortcut: R)"
                    >
                      <RotateCw size={12} />
                      Rotate 90°
                    </button>
                    <button
                      type="button"
                      disabled={!selectedItem.compartment_id}
                      onClick={handleAutoFitSelected}
                      title="Find a clean non-overlapping position in this compartment"
                    >
                      Auto-fit
                    </button>
                  </div>
                  {confirmRemoveId === selectedItem.equipment_id ? (
                    <div className="dcim-storage-confirm-row">
                      <small>Remove from cabinet?</small>
                      <button
                        type="button"
                        className="is-danger"
                        disabled={removing || dirty}
                        onClick={() => handleRemoveEquipment(selectedItem.equipment_id)}
                      >
                        Confirm
                      </button>
                      <button type="button" onClick={() => setConfirmRemoveId(null)}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="dcim-storage-remove-btn"
                      disabled={removing || dirty}
                      title={
                        dirty
                          ? "Save or discard layout edits before removing equipment"
                          : "Remove equipment placement from this station"
                      }
                      onClick={() => setConfirmRemoveId(selectedItem.equipment_id)}
                    >
                      <Trash2 size={12} />
                      Remove from cabinet
                    </button>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Unassigned-in-station items */}
          {unassignedItems.length > 0 && (
            <section className="dcim-storage-section">
              <h4>Unassigned in cabinet ({unassignedItems.length})</h4>
              <ul className="dcim-storage-item-list">
                {unassignedItems.map((item) => (
                  <li key={item.equipment_id} className="dcim-storage-unassigned-row">
                    <button
                      type="button"
                      className={`dcim-storage-item-btn${selectedEquipmentId === item.equipment_id ? " is-active" : ""}`}
                      onClick={() => setSelectedEquipmentId(item.equipment_id)}
                    >
                      <i style={{ background: categoryColor(item.category) }} />
                      <span>
                        <strong>{item.name || item.sku}</strong>
                        <small>{item.sku}</small>
                      </span>
                    </button>
                    {canEdit && activeCompartment && (
                      <button
                        type="button"
                        className="dcim-storage-act-btn"
                        title={`Place in ${activeCompartment.label}`}
                        onClick={() => handleMoveToCompartment(item, activeCompartment.id)}
                      >
                        Place
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </dialog>
  );
}
