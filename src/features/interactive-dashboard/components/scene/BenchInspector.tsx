import { ImportedModel } from "../../models/ImportedModel";
import { EquipmentSizeEditor } from "./SizeEditor";
import { formatDateTime } from '@/shared/utils/formatDate';
import { DetailLevel } from "../../models/DetailLevel";
import { rackLayout, type RackLayout } from "../../models/rackZone";
import { RACK_DEVICE_WIDTH_M, railPlanes, rackSize, schematicRackZone, type StationSizeMm } from "../../utils/rackGeometry";
import { SchematicRackShell, type RackFrame } from "./SchematicRack";
import { RackInterior, type RackItems } from "./RackInspector";
import type { StorageCompartment } from "../../models/api";
import type { RackShelf } from "../../utils/rackShelves";
import { useVisualModel } from "../../models/useVisualModel";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { BenchAssembly, type Bench } from "./BenchAssembly";
import { BenchFrame } from "./BenchFrame";
import { Part } from "./Part";
import { ArticulatedModel, type ArticulatedModelBounds } from "./ArticulatedModel";
import {
  actuatorStopAngles,
  estimatedSizeNote,
  formatActuatorLabel,
  setActuatorAngle,
  toggleActuatorSet,
} from "../../utils/storageLayout";

import { useBenchLayoutEditor } from "../../hooks/useBenchLayoutEditor";
import { useSurfaceColor } from "../../hooks/useSurfaceColor";
import { categoryColor } from "../../utils/categoryColor";
import { SurfaceColorPicker } from "./SurfaceColorPicker";
import { automaticPosition, clampPosition, DEFAULT_SURFACE, fitsSurface, positionOnTier, tierMisfit, tooTall, type BenchPosition } from "../../utils/benchGeometry";

const views = { iso: "3D", top: "Top", front: "Front" } as const;
type BenchView = keyof typeof views;

function BenchCamera({
  view,
  targetY,
  shelfRise,
  aim = "side",
}: {
  view: BenchView;
  targetY: number;
  shelfRise: number;
  /**
   * `rack`: look in through the rack's open front, inside its corner posts (the rack drawn 4 units tall);
   * `cabinet`: face a storage-compartment rack drawn at its real size; `side`: across a table bench.
   */
  aim?: "side" | "rack" | "cabinet";
}) {
  const controls = useRef<OrbitControlsImpl>(null);
  const goal = useRef<THREE.Vector3 | null>(null);
  const aspect = useThree(({ size }) => size.width / Math.max(1, size.height));
  const distance = (view === "top" ? 1 : Math.max(1, (shelfRise + 1.5) / 3)) / Math.max(0.55, Math.min(1, aspect));

  useEffect(() => {
    goal.current =
      view === "top"
        ? new THREE.Vector3(0, targetY + 3.45 * distance, 0.01)
        : view === "front"
          ? new THREE.Vector3(0, targetY, 4.55 * distance)
          : aim === "cabinet"
            ? new THREE.Vector3(0.75 * distance, targetY + 0.75 * distance, 3.0 * distance)
          : aim === "rack"
            ? new THREE.Vector3(1.9 * distance, targetY + 1.6 * distance, 6.4 * distance)
            : new THREE.Vector3(2.5 * distance, targetY + 1.9 * distance, 3.45 * distance);
  }, [view, targetY, distance, aim]);

  useFrame((state, delta) => {
    if (!goal.current || !controls.current) return;
    const t = 1 - Math.exp(-delta * 6);
    state.camera.position.lerp(goal.current, t);
    controls.current.target.lerp(new THREE.Vector3(0, targetY, 0), t);
    controls.current.update();
    if (state.camera.position.distanceToSquared(goal.current) < 1e-4) {
      // Land exactly on the goal: over the top view a leftover offset of a few millimetres turns the plan.
      state.camera.position.copy(goal.current);
      controls.current.target.set(0, targetY, 0);
      controls.current.update();
      goal.current = null;
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={[0, targetY, 0]}
      minDistance={0.6}
      maxDistance={11}
      enableRotate={view === "iso"}
      maxPolarAngle={Math.PI * 0.5}
      onStart={() => {
        goal.current = null;
      }}
    />
  );
}

/** A bench on a rack station: it is a shelf between the rails, never a table. */
export interface BenchRack {
  /** The rack station's model; the schematic rack is drawn when it is missing or fails to load. */
  modelId?: number | null;
  units: number;
  /** Where the shelf sits; `null` when the rack has no free units for it. */
  shelf: RackShelf | null;
  /** The station's recorded size; the schematic rack is drawn at it (600 x 1200 mm when not recorded). */
  sizeMm?: StationSizeMm;
  /** The rack's mounted devices, drawn at their units as in the rack inspector. */
  items?: RackItems;
  /** Every bench mounted as a shelf in the rack (this one included). */
  shelves?: RackShelf[];
}

/** Doors open as the rack inspector first shows them, so the shelf is in view. */
const OPEN_DOORS = ["door_front", "door_rear", "door_rear_left", "door_rear_right"];
const NO_COMPARTMENTS: StorageCompartment[] = [];
const NO_ITEMS: RackItems = [];
const NO_SHELVES: RackShelf[] = [];
const renderNoCompartment = () => null;
const ignoreSelect = () => {};

/** Size the rack is drawn at in the inspector (scene units): its height is scaled up to 4. */
const RACK_SCENE_HEIGHT = 4;

/** Reports a value to the parent once it is known (from inside a render callback). */
function Report({ value, onValue }: { value: number; onValue: (value: number) => void }) {
  useEffect(() => onValue(value), [value, onValue]);
  return null;
}

/**
 * The rack as designed, the same as the rack inspector draws it: the station's own 3D shell at its real size (the
 * schematic cabinet at the recorded size when it has none or it fails to load), its mounted devices and other
 * shelves at their units, and this bench's shelf between the rails at its units, carrying the bench's devices.
 */
function DesignedRackScene({
  rack,
  benchId,
  surfaceColor,
  onShelfY,
  children,
}: {
  rack: BenchRack;
  benchId: number;
  surfaceColor: string;
  /** The shelf's middle height in scene units, for the camera. */
  onShelfY: (y: number) => void;
  children: (width: number, depth: number) => ReactNode;
}) {
  const model = useVisualModel(rack.modelId ?? undefined);
  const size = useMemo(() => rackSize(rack.sizeMm, rack.units), [rack.sizeMm, rack.units]);
  const schematicFrame = useMemo(() => ({ width: size.width, depth: size.depth, height: size.height }), [size]);
  const actuators = model?.storageSpec?.actuators ?? [];
  const [openParts, setOpenParts] = useState<ReadonlySet<string>>(() => new Set(OPEN_DOORS));
  const [shellFrame, setShellFrame] = useState<RackFrame | null>(null);
  const handleBounds = useCallback(
    (bounds: ArticulatedModelBounds) => setShellFrame({ width: bounds.width, depth: bounds.depth, height: bounds.height }),
    [],
  );
  const toggleSchematic = useCallback((id: string) => {
    setOpenParts((open) => {
      const next = new Set(open);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const items = rack.items ?? NO_ITEMS;
  const others = useMemo(() => (rack.shelves ?? NO_SHELVES).filter((s) => s.bench.id !== benchId), [rack.shelves, benchId]);
  const frame = model && shellFrame ? shellFrame : schematicFrame;
  const scale = RACK_SCENE_HEIGHT / frame.height;
  const shelf = rack.shelf;

  const interior = (layout: RackLayout, drawn: RackFrame) => {
    const { front, rear } = railPlanes(drawn.depth);
    const plateWidth = RACK_DEVICE_WIDTH_M - 0.02;
    const plateDepth = front - rear;
    return (
      <>
        <RackInterior
          units={size.units}
          layout={layout}
          frame={drawn}
          items={items}
          shelves={others}
          selectedId={null}
          onSelect={ignoreSelect}
          openParts={openParts}
          thermalTint={false}
          showFreeBlocks={false}
          editMode={false}
          faceFilter="front"
        />
        {shelf ? (
          <group position={[0, layout.bottom + layout.pitch * (shelf.unit - 1), (front + rear) / 2]} name="bench-rack-shelf">
            <Report value={scale * (layout.bottom + layout.pitch * (shelf.unit - 1 + shelf.height / 2))} onValue={onShelfY} />
            {/* The same plate and front lip as the rack inspector's shelf, in the bench's surface colour. */}
            <Part position={[0, 0.008, 0]} size={[plateWidth, 0.016, plateDepth]} color={shelf.positionSet ? surfaceColor : "#b98a3a"} />
            <Part
              position={[0, Math.min(layout.pitch * 0.4, 0.03), plateDepth / 2]}
              size={[RACK_DEVICE_WIDTH_M, Math.min(layout.pitch * 0.8, 0.06), 0.01]}
              color="#6b7c8d"
            />
            <group position={[0, 0.017, 0]}>{children(plateWidth, plateDepth)}</group>
          </group>
        ) : null}
      </>
    );
  };
  const schematic = (
    <group>
      <SchematicRackShell frame={schematicFrame} openParts={openParts} xray={false} onTogglePart={toggleSchematic} sidePanelOpacity={0.3} />
      {interior(rackLayout(size.units, schematicFrame.height, schematicRackZone(size.units)), schematicFrame)}
    </group>
  );
  return (
    <group scale={scale} name="bench-designed-rack" userData={{ modelled: Boolean(model && shellFrame) }}>
      {model ? (
        <ArticulatedModel
          model={model}
          compartments={NO_COMPARTMENTS}
          actuators={actuators}
          openNodes={openParts}
          xray={false}
          onToggleActuator={(id) => setOpenParts((open) => toggleActuatorSet(open, id, actuators, false))}
          onBoundsReady={handleBounds}
          renderCompartment={renderNoCompartment}
          fallback={schematic}
        >
          {(fit, bounds) =>
            interior(rackLayout(size.units, bounds.height, fit.zone, fit.scale, fit.floor), {
              width: bounds.width,
              depth: bounds.depth,
              height: bounds.height,
            })
          }
        </ArticulatedModel>
      ) : (
        schematic
      )}
    </group>
  );
}

export function BenchInspector({
  bench,
  location,
  onClose,
  stationModelId,
  rack,
}: {
  bench: Bench;
  location: string;
  onClose: () => void;
  /** The station's model, reused as the work surface when the bench has none of its own. */
  stationModelId?: number | null;
  /**
   * Set on a rack station: the bench is drawn in the rack model's compartments when it has them, else as a shelf
   * at its units. A rack with no units (`units` 0) and no compartments falls back to the plain bench.
   */
  rack?: BenchRack | null;
}) {
  const rackModel = useVisualModel(rack ? rack.modelId : undefined);
  const custom = useVisualModel(bench.visual_model_id);
  const stationModel = useVisualModel(stationModelId);
  const ref = useRef<HTMLDialogElement>(null);
  const [showLabels, setShowLabels] = useState(false);
  const surfacePick = useSurfaceColor();
  const [id, setId] = useState<number>();
  const [view, setView] = useState<BenchView>("iso");
  const [activeLevel, setActiveLevel] = useState(0);
  const [destination, setDestination] = useState<number>();
  const destinationId = useId();
  const [moveStatus, setMoveStatus] = useState("");
  const editor = useBenchLayoutEditor(bench.id);
  // A rack bench whose tiers are the rack's storage compartments is drawn like storage: in the rack's own model,
  // each tier on its compartment floor, with the doors and drawers working as in the storage inspector.
  const rackSpec = rack ? rackModel?.storageSpec : undefined;
  const [openNodes, setOpenNodes] = useState<Set<string> | null>(null);
  const [actuatorAngles, setActuatorAngles] = useState<ReadonlyMap<string, number>>(() => new Map());
  const [xray, setXray] = useState(false);
  const [hoveredActuator, setHoveredActuator] = useState<string | null>(null);
  const [rackBounds, setRackBounds] = useState<ArticulatedModelBounds | null>(null);
  const [rackShelfY, setRackShelfY] = useState<number | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [moveError, setMoveError] = useState("");
  const arrange = !!editor.draft;
  const { snapshot, positions } = editor;
  const surfaces = snapshot?.surfaces ?? bench.surfaces ?? [DEFAULT_SURFACE];
  const baseSurface = surfaces.find(s => s.level === 0) ?? DEFAULT_SURFACE;
  const tiers = [...surfaces].sort((a, b) => a.level - b.level);
  const compartmentMode = !!rackSpec?.compartments?.length
    && tiers.length > 0 && tiers.every(tier => rackSpec.compartments?.some(c => c.id === tier.compartment_id));
  const actuators = useMemo(() => rackSpec?.actuators ?? [], [rackSpec?.actuators]);
  // Open every door and drawer at first so the bench's devices are in view, as Open all does in storage.
  const open = openNodes ?? new Set(actuators.map(a => a.node));
  const allActuatorsOpen = actuators.length > 0 && actuators.every(a => open.has(a.node));
  const handleSetAngle = useCallback((nodeName: string, angleDeg: number) => {
    const cur = openNodes ?? new Set(actuators.map(a => a.node));
    const next = setActuatorAngle(cur, actuatorAngles, nodeName, angleDeg, actuators, true);
    setOpenNodes(next.open);
    setActuatorAngles(next.angles);
  }, [openNodes, actuatorAngles, actuators]);
  const activeTier = tiers.find(tier => tier.level === activeLevel) ?? baseSurface;
  const items = new Map(snapshot?.items.map(item => [item.equipment_id, item]));
  const devices = snapshot
    ? bench.equipment.filter(device => {
        const item = items.get(device.id);
        return item && item.assignment_id === device.bench_assignment?.id;
      })
    : bench.equipment;
  const device = devices.find(item => item.id === id);
  const selectedItem = device && items.get(device.id);
  const stored = device && (positions ? positions[device.id] : device.bench_assignment?.layout);
  const surface = tiers.find(tier => tier.level === stored?.level) ?? baseSurface;
  const position = selectedItem && snapshot
    ? clampPosition(stored ?? automaticPosition(snapshot.items.indexOf(selectedItem), snapshot.items.length, baseSurface),
        surface, selectedItem.footprint_mm)
    : undefined;
  const equipmentByTier = new Map(tiers.map(tier => [tier.level, devices.filter(item => {
    const placed = positions ? positions[item.id] : item.bench_assignment?.layout;
    return tier.level === (tiers.find(t => t.level === placed?.level)?.level ?? 0);
  })]));
  // A tier that holds one category (a monitor carriage) takes only that category.
  const destinations = position && selectedItem ? tiers.filter(tier => tier.level !== surface.level
    && (!tier.holds || tier.holds === selectedItem.category)).map(tier => ({
    tier,
    position: positionOnTier(position, surface, tier, selectedItem.footprint_mm),
    misfit: tierMisfit(tier, selectedItem.footprint_mm, position.rotation_deg),
    tall: tooTall(tier, selectedItem.height_mm),
  })) : [];
  const nextPlacement = destinations.find(option => option.tier.level === destination);
  const outside = snapshot?.items.filter(item => {
    const target = positions?.[item.equipment_id];
    if (!target) return false;
    const level = snapshot.surfaces.find(s => s.level === target.level);
    return !level || !fitsSurface(target, level, item.footprint_mm);
  });
  const tooTallItems = snapshot?.items.filter(item => {
    const target = positions?.[item.equipment_id];
    const level = target && snapshot.surfaces.find(s => s.level === target.level);
    return !!level && tooTall(level, item.height_mm);
  });
  const scale = Math.min(3 / baseSurface.width_mm, 1.7 / baseSurface.depth_mm);
  const frameWidth = baseSurface.width_mm * scale;
  const frameDepth = baseSurface.depth_mm * scale;
  const editable = arrange && editor.allowed && !editor.saving && !editor.stale;
  const planLevel = view === "top" ? activeTier.level : undefined;
  const hasSavedOverlap = id !== undefined && editor.current?.warnings
    .some(warning => warning.code === "overlap" && warning.equipment_ids.includes(id));
  const hasSavedHeightWarning = id !== undefined && editor.current?.warnings
    .some(warning => warning.code === "height_exceeded" && warning.equipment_ids.includes(id));

  function selectDevice(deviceId?: number) {
    setId(deviceId);
    setDestination(undefined);
    setMoveStatus("");
    setMoveError("");
    if (deviceId === undefined) return;
    const placed = positions ? positions[deviceId] : devices.find(d => d.id === deviceId)?.bench_assignment?.layout;
    setActiveLevel(placed?.level ?? 0);
  }
  function showTier(level: number) {
    setActiveLevel(level);
    setView("top");
  }
  function begin(importLocal = false) {
    setMoveError("");
    setMoveStatus("");
    setDestination(undefined);
    editor.start(importLocal);
    showTier(device ? surface.level : activeTier.level);
  }
  function discard() {
    setConfirmClose(false);
    setActiveLevel(device ? editor.current?.items.find(item => item.equipment_id === device.id)?.position?.level ?? 0 : activeLevel);
    editor.end();
  }
  function moveDevice(deviceId: number, target: BenchPosition) {
    editor.change({ [deviceId]: target });
    setMoveError("");
  }
  function moveToTier() {
    if (!editable || !selectedItem || !device || !nextPlacement?.position) return;
    moveDevice(selectedItem.equipment_id, nextPlacement.position);
    showTier(nextPlacement.tier.level);
    setDestination(undefined);
    setMoveStatus(`${device.name || device.sku} moved to ${nextPlacement.tier.name}. Save layout to apply.`);
  }
  function stepHistory(direction: "undo" | "redo") {
    const target = editor.draft?.[direction].at(-1);
    if (target && id !== undefined) setActiveLevel(target[id]?.level ?? 0);
    editor[direction]();
    setDestination(undefined);
    setMoveStatus("");
    setMoveError("");
  }
  function adjust(updates: Partial<BenchPosition>) {
    if (!editable || !selectedItem || !position) return;
    const next = clampPosition({ ...position, ...updates }, surface, selectedItem.footprint_mm);
    if (!fitsSurface(next, surface, selectedItem.footprint_mm)) {
      setMoveError("This device’s footprint does not fit at that angle.");
      return;
    }
    moveDevice(selectedItem.equipment_id, next);
  }
  function shortcuts(event: KeyboardEvent<HTMLDialogElement>) {
    if (!editable || event.altKey || event.ctrlKey || event.metaKey ||
        (event.target instanceof HTMLElement && event.target.closest("select, input, textarea, [contenteditable=true]"))) return;
    if (!position) return;
    const step = event.shiftKey ? 1 : 10;
    switch (event.key.toLowerCase()) {
      case "arrowleft": adjust({ x_mm: position.x_mm - step }); break;
      case "arrowright": adjust({ x_mm: position.x_mm + step }); break;
      case "arrowup": adjust({ y_mm: position.y_mm + step }); break;
      case "arrowdown": adjust({ y_mm: position.y_mm - step }); break;
      case "r": adjust({ rotation_deg: (position.rotation_deg + 90) % 360 }); break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
  }
  function close() {
    if (editor.saving) return;
    if (editor.dirty) setConfirmClose(true);
    else onClose();
  }
  const displayBench = { ...bench, equipment: devices };
  const arrangeProps = { layout: positions, surfaces, planLevel,
    footprints: snapshot && Object.fromEntries(snapshot.items.map(item => [item.equipment_id, item.footprint_mm])),
    heights: snapshot && Object.fromEntries(snapshot.items.map(item => [item.equipment_id, item.height_mm])),
    editable, onMove: moveDevice, surfaceColor: surfacePick.color };
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  const assembly = (width: number, depth: number) => (
    <BenchAssembly
      bench={displayBench}
      width={width}
      depth={depth}
      selected={id}
      showLabels={showLabels}
      onInspect={selectDevice}
      {...arrangeProps}
    />
  );
  // On a rack station the bench is a shelf: the rack (model or schematic) is the frame, never table legs.
  const unitRack = rack && rack.units > 0 ? rack : null;
  const designedRack = unitRack ? (
    <DesignedRackScene rack={unitRack} benchId={bench.id} surfaceColor={surfacePick.color} onShelfY={setRackShelfY}>
      {assembly}
    </DesignedRackScene>
  ) : null;
  const compartmentScene = compartmentMode && rackModel && rackSpec?.compartments && planLevel === undefined ? (
    <ArticulatedModel
      model={rackModel}
      compartments={rackSpec.compartments}
      actuators={actuators}
      openNodes={open}
      actuatorAngles={actuatorAngles}
      xray={xray}
      onToggleActuator={node => setOpenNodes(toggleActuatorSet(open, node, actuators, true))}
      onHoverActuator={setHoveredActuator}
      onBoundsReady={setRackBounds}
      renderCompartment={comp => {
        const tier = tiers.find(t => t.compartment_id === comp.id);
        if (!tier) return null;
        // Millimetres to metres: the model is drawn at its real size, so a tier's plan maps 1:1000 onto its floor.
        return <group position={comp.surface_origin_m} name={`bench-tier-${tier.level}`}>
          <BenchAssembly bench={displayBench} width={tier.width_mm / 1000} depth={tier.depth_mm / 1000}
            selected={id} showLabels={showLabels} onInspect={selectDevice} {...arrangeProps} planLevel={tier.level} />
        </group>;
      }}
    />
  ) : null;
  const rackScene = compartmentScene ?? (unitRack && planLevel === undefined ? designedRack : null);
  const fallback = (
    <>
      <BenchAssembly
        bench={displayBench}
        width={3}
        depth={1.7}
        selected={id}
        showLabels={showLabels}
        onInspect={selectDevice}
        {...arrangeProps}
      />
      {planLevel === undefined && !custom && <group position={[0, -0.96, 0]}><BenchFrame width={frameWidth} height={0.96} depth={frameDepth}/></group>}
      {planLevel === undefined && !custom &&
        [-frameWidth * 0.46, frameWidth * 0.46].flatMap((x) =>
          [-frameDepth * 0.435, frameDepth * 0.435].map((z) => (
            <Part
              key={x + "," + z}
              position={[x, -0.48, z]}
              size={[0.09, 0.96, 0.09]}
              color="#708596"
            />
          )),
        )}
    </>
  );
  const shelfRise = (tiers.at(-1)?.height_mm ?? 0) * scale;
  // A rack shelf sits at its units; aim the camera there (the default rail span is 7 %–93 % of the height).
  const rackTargetY = rack?.shelf && rackShelfY !== null ? rackShelfY : RACK_SCENE_HEIGHT / 2;
  const targetY = planLevel === undefined
    ? compartmentMode ? (rackBounds?.height ?? 2) / 2 : unitRack ? rackTargetY : Math.max(stationModel || custom ? 0.65 : 0, shelfRise / 2)
    : 0;
  const shelf = rack?.shelf;
  const shelfLabel = shelf
    ? `U${shelf.unit}${shelf.height > 1 ? `–${shelf.unit + shelf.height - 1}` : ""}`
    : null;

  return (
    <dialog
      ref={ref}
      className="dcim-bench-dialog"
      aria-label={bench.name}
      onKeyDown={shortcuts}
      onCancel={event => { event.preventDefault(); close(); }}
    >
      <header>
        <div>
          <small>{location}</small>
          <h2>{bench.name}</h2>
          {compartmentMode || unitRack ? (
            <small className="dcim-bench-rack-note" data-testid="bench-rack-position">
              {compartmentMode
                ? `Rack compartments · ${tiers.length} ${tiers.length === 1 ? "tier" : "tiers"} from the rack model`
                : shelf
                ? shelf.positionSet
                  ? `Rack shelf · ${shelfLabel} · ${shelf.face === "rear" ? "rear" : "front"}`
                  : `Rack shelf · Position not set · shown at ${shelfLabel}`
                : "Rack shelf · No free units in this rack"}
            </small>
          ) : null}
          {editor.current?.updated_at && (
            <small>Last saved {editor.current.updated_by && `by ${editor.current.updated_by.name} `}
              · {formatDateTime(editor.current.updated_at)}</small>
          )}
        </div>
        <button autoFocus onClick={close} disabled={editor.saving}>Back to room</button>
      </header>

      <div className="dcim-bench-workspace">
        <section className="dcim-bench-stage" aria-label="Bench preview">
          <div className="dcim-bench-viewbar">
            <div className="dcim-inspector-controls" role="group" aria-label="View">
              {(Object.keys(views) as BenchView[]).map(preset => (
                <button key={preset} aria-pressed={view === preset}
                  onClick={() => setView(preset)}>
                  {views[preset]}
                </button>
              ))}
            </div>
            <div className="dcim-bench-viewbar-tools">
              {compartmentMode && actuators.length > 0 && (
                <>
                  <button
                    type="button"
                    aria-pressed={allActuatorsOpen}
                    onClick={() => setOpenNodes(allActuatorsOpen ? new Set() : new Set(actuators.map(a => a.node)))}
                  >
                    {allActuatorsOpen ? "Close all" : "Open all"}
                  </button>
                  <button type="button" aria-pressed={xray} onClick={() => setXray(v => !v)}>X-Ray</button>
                </>
              )}
              <SurfaceColorPicker value={surfacePick.key} onChange={surfacePick.choose} />
              <button aria-pressed={showLabels} onClick={() => setShowLabels(value => !value)}>Device labels</button>
              {editor.allowed && <button aria-pressed={arrange} disabled={editor.saving || (!arrange && !devices.length)}
                onClick={() => arrange ? discard() : begin()}>{arrange ? "Arranging" : "Arrange"}</button>}
            </div>
          </div>
          <div
            className="dcim-bench-canvas"
            data-bench-mode={compartmentMode ? "rack-compartments" : unitRack ? "rack" : "table"}
            data-shelf-unit={shelf?.unit}
            data-table-legs={!unitRack && !compartmentMode && planLevel === undefined && !custom ? "true" : "false"}
          >
            {hoveredActuator && (
              <p className="dcim-storage-hover-pill" role="status">
                Click to {open.has(hoveredActuator) ? "close" : "open"} {hoveredActuator.replace(/_/g, " ")}
              </p>
            )}
            <span className="dcim-bench-view-caption">{view === "top" ? activeTier.name : "All tiers"}</span>
            <Canvas camera={{ position: [2.8, 2.2, 3.6], fov: 42 }} shadows dpr={[1, 2]}>
              <DetailLevel detail>
                <color attach="background" args={["#0d1929"]} />
                <Environment resolution={256} frames={1}>
                  <Lightformer form="rect" intensity={2.2} color="#dceeff" position={[0, 5, 2]} rotation-x={Math.PI / 2} scale={[8, 8, 1]} />
                  <Lightformer form="rect" intensity={1.1} color="#7dd3fc" position={[-4, 2, 0]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
                </Environment>
                <ambientLight intensity={0.75} />
                <directionalLight position={[3, 6, 4]} intensity={1.8} castShadow />
                {rackScene ?? (planLevel === undefined && stationModel && !custom ? (
                  <ImportedModel
                    model={stationModel}
                    dimensions={[3, 1.5, 1.7]}
                    fallback={fallback}
                  >
                    {(height, footprint) => (
                      <group position={[0, height + 0.01, 0]}>
                        <BenchAssembly
                          bench={displayBench}
                          width={footprint[0]}
                          depth={footprint[1]}
                          selected={id}
                          showLabels={showLabels}
                          onInspect={selectDevice}
                          {...arrangeProps}
                        />
                      </group>
                    )}
                  </ImportedModel>
                ) : unitRack ? (
                  assembly(3, 1.7)
                ) : (
                  fallback
                ))}
                {planLevel === undefined && <ContactShadows position={[0, unitRack || compartmentMode || stationModel || custom ? 0.002 : -0.96, 0]} scale={6} blur={2.2} opacity={0.55} color="#020617" />}
                <BenchCamera view={view} targetY={targetY} shelfRise={compartmentMode ? 0 : shelfRise} aim={compartmentMode ? "cabinet" : unitRack ? "rack" : "side"} />
              </DetailLevel>
            </Canvas>
          </div>
          <p className="dcim-bench-view-help">
            {editable ? "Drag within a tier to align. Alt bypasses snapping. Arrow keys move 10 mm (Shift: 1 mm). R rotates."
              : view === "top" ? "Choose a tier to inspect it from above." : view === "iso" ? "Drag to orbit. Scroll to zoom." : "Front view · Scroll to zoom."}
          </p>
        </section>

        <aside className="dcim-bench-panel" aria-label="Bench tiers and equipment">
          <section>
            <h3>Tiers <span>{tiers.length}</span></h3>
            <ul className="dcim-bench-tiers">
              {tiers.map(tier => {
                const count = equipmentByTier.get(tier.level)?.length ?? 0;
                return <li key={tier.level}>
                  <button aria-pressed={planLevel === tier.level} onClick={() => showTier(tier.level)}>
                    <strong>{tier.name}</strong>
                    <span>{count} {count === 1 ? "device" : "devices"}</span>
                    <small>
                      {tier.width_mm} × {tier.depth_mm} mm
                      {tier.holds ? ` · ${tier.holds === "Display" ? "Monitor" : tier.holds} only`
                        : tier.height_mm ? ` · +${tier.height_mm} mm` : ""}
                    </small>
                  </button>
                </li>;
              })}
            </ul>
            {editor.allowed && tiers.length === 1 && !compartmentMode && <p>Add shelves under <strong>Edit Bench → Bench layout</strong>.</p>}
          </section>
          {compartmentMode && actuators.length > 0 && (
            <section aria-label="Moving parts and folding">
              <h3>Moving parts &amp; Folding <span>{actuators.filter(a => !a.linked).length}</span></h3>
              <ul className="dcim-actuator-strip">
                {actuators.filter(a => !a.linked).map(act => {
                  const isOpen = open.has(act.node);
                  const stops = actuatorStopAngles(act);
                  const activeAngle = isOpen ? (actuatorAngles.get(act.node) ?? act.open_angle_deg ?? 0) : 0;
                  return (
                    <li key={act.node} className="dcim-actuator-row">
                      <button
                        type="button"
                        aria-pressed={isOpen}
                        onClick={() => setOpenNodes(toggleActuatorSet(open, act.node, actuators, true))}
                      >
                        {isOpen ? "Close" : act.kind === "slide" ? "Pull" : act.kind === "detach" ? "Remove" : "Open"}{" "}
                        {formatActuatorLabel(act)}
                      </button>
                      {stops.length > 1 && (
                        <div className="dcim-snap-pills" role="group" aria-label={`${formatActuatorLabel(act)} angles`}>
                          {stops.map(deg => (
                            <button
                              key={deg}
                              type="button"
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
          )}
          <section>
            <h3>Equipment <span>{devices.length}</span></h3>
            {!devices.length && <p>No equipment assigned.</p>}
            <ul className="dcim-storage-item-list" aria-label="Equipment">
              {tiers.flatMap(tier => (equipmentByTier.get(tier.level) ?? []).map(item => {
                const foot = items.get(item.id)?.footprint_mm ?? item.footprint_mm;
                return <li key={item.id}>
                  <button type="button" aria-pressed={item.id === id}
                    className={`dcim-storage-item-btn${item.id === id ? " is-active" : ""}`}
                    onClick={() => selectDevice(item.id === id ? undefined : item.id)}>
                    <i style={{ background: categoryColor(item.category?.name) }} />
                    <span>
                      <strong>{item.name || item.sku}</strong>
                      <small>{item.sku} · {tier.name}{foot ? ` · ${Math.round(foot.width)}×${Math.round(foot.depth)} mm` : ""}</small>
                    </span>
                  </button>
                </li>;
              }))}
            </ul>
            {device && <dl className="dcim-bench-details">
              <div><dt>Asset</dt><dd>{device.sku}</dd></div>
              <div><dt>Current tier</dt><dd>{surface.name}</dd></div>
              {selectedItem && <div><dt>Size</dt>
                <dd>{selectedItem.footprint_mm.width} × {selectedItem.footprint_mm.depth}
                  {selectedItem.height_mm != null ? ` × ${selectedItem.height_mm}` : ""} mm
                  {selectedItem.dimensions_source?.value === "product_model" ? " · manufacturer size" : ""}</dd></div>}
              {selectedItem && estimatedSizeNote(selectedItem.dimensions_source, device.category?.name ?? null) && (
                <p className="dcim-size-estimated" title="Record its real size here or on the equipment page, or the published size on its product model.">
                  {estimatedSizeNote(selectedItem.dimensions_source, device.category?.name ?? null)}
                </p>
              )}
              {position && <div><dt>Position</dt>
                <dd>{stored ? `${position.x_mm}, ${position.y_mm} mm · ${position.rotation_deg}°` : "Automatic"}</dd></div>}
            </dl>}
            {device && <EquipmentSizeEditor key={device.id} equipmentId={device.id} name={device.name || device.sku}
              disabled={editor.dirty || editor.saving}
              drawn={selectedItem ? { width: selectedItem.footprint_mm.width, depth: selectedItem.footprint_mm.depth, height: selectedItem.height_mm ?? null } : undefined} />}
            {!arrange && hasSavedOverlap && <p className="dcim-bench-warning">This device overlaps another saved footprint on its tier.</p>}
            {!arrange && hasSavedHeightWarning && <p className="dcim-bench-warning">This device is taller than the clear height of its tier.</p>}
          </section>
          {arrange && device && position && <section aria-label="Position controls">
            {destinations.length > 0 && <div className="dcim-bench-transfer">
              <label htmlFor={destinationId}>Move to tier</label>
              <select id={destinationId} disabled={!editable} value={destination ?? ""}
                onChange={event => setDestination(event.target.value ? Number(event.target.value) : undefined)}>
                <option value="">Choose a destination</option>
                {destinations.map(({tier, position, misfit, tall}) => <option key={tier.level} value={tier.level} disabled={!position}>
                  {tier.name}{!position ? ` · ${misfit ?? "does not fit"}` : tall ? ` · taller than its ${tier.clear_height_mm} mm clear height` : ""}
                </option>)}
              </select>
              <button disabled={!editable || !nextPlacement?.position} onClick={moveToTier}>Move device</button>
            </div>}
            <div className="dcim-bench-position-actions">
              <button disabled={!editable} onClick={() => adjust({ rotation_deg: (position.rotation_deg + 90) % 360 })}>Rotate 90°</button>
              <button disabled={!editable || !stored} onClick={() => {
                editor.change({ [device.id]: null });
                setDestination(undefined);
                setMoveStatus("");
                setActiveLevel(0);
              }}>Use automatic position</button>
            </div>
            {moveError && <p className="dcim-bench-warning" role="status">{moveError}</p>}
            {moveStatus && <p role="status">{moveStatus}</p>}
          </section>}
          {arrange && !device && <p>Select a device in the list or drag it on the surface.</p>}
        </aside>
      </div>

      <footer className="dcim-bench-footer">
        <div className="dcim-bench-footer-actions">
          <span role="status">{editor.queryError ? "Layout unavailable" : editor.fetching && !snapshot ? "Loading layout…" : arrange
              ? editor.dirty ? "Unsaved changes" : "Editing layout" : editor.allowed ? "Shared layout" : "Read-only layout"}</span>
          {arrange && <div className="dcim-layout-row">
            <button disabled={!editable || !editor.draft?.undo.length} onClick={() => stepHistory("undo")}>Undo</button>
            <button disabled={!editable || !editor.draft?.redo.length} onClick={() => stepHistory("redo")}>Redo</button>
            <button disabled={!editable || !Object.values(positions ?? {}).some(Boolean)}
              onClick={() => {
                if (!snapshot) return;
                editor.change(Object.fromEntries(snapshot.items.map(item => [item.equipment_id, null])));
                setActiveLevel(0);
                setDestination(undefined);
                setMoveStatus("");
              }}>Reset layout</button>
            <button disabled={editor.saving} onClick={discard}>Discard</button>
            <button className="dcim-layout-save" disabled={!editable || !editor.dirty || !!outside?.length}
              onClick={() => { setConfirmClose(false); void editor.save(); }}>
              {editor.saving ? "Saving…" : "Save layout"}
            </button>
          </div>}
        </div>
        {editor.canImport && (
          <div className="dcim-layout-row">
            <span>This browser has a local layout for this bench.</span>
            <button onClick={() => begin(true)}>Import local layout</button>
            <button onClick={editor.forgetLegacy}>Dismiss</button>
          </div>
        )}
        {editor.stale && (
          <div className="dcim-layout-row" role="status">
            <span>The shared layout changed{editor.current?.updated_by ? ` · ${editor.current.updated_by.name}` : ""}. Your edits are still here.</span>
            {editor.refreshed && editor.allowed ? <>
              <button onClick={editor.reload}>Discard edits and reload</button>
              {editor.rebased && <button onClick={editor.reapply}>Reapply my edits to latest layout</button>}
            </> : <button disabled={editor.fetching} onClick={editor.refetch}>Refresh layout</button>}
          </div>
        )}
        {editor.queryError && <div className="dcim-layout-row" role="alert">
          <span>{editor.queryError}</span><button disabled={editor.fetching} onClick={editor.refetch}>Retry</button>
        </div>}
        {!!outside?.length && <p className="dcim-layout-row" role="status">
          Outside the configured surface: {outside.map(i => devices.find(d => d.id === i.equipment_id)?.name || `#${i.equipment_id}`).join(", ")}.
          {editable && " Move these devices or use automatic positions before saving."}
        </p>}
        {!!tooTallItems?.length && <p className="dcim-layout-row" role="status">
          Taller than the clear height of their tier: {tooTallItems.map(i => {
            const level = snapshot?.surfaces.find(s => s.level === positions?.[i.equipment_id]?.level);
            const name = devices.find(d => d.id === i.equipment_id)?.name || `#${i.equipment_id}`;
            return `${name} (${Math.round(i.height_mm ?? 0)} mm, ${level?.clear_height_mm} mm clear)`;
          }).join(", ")}. It is saved with a warning; a taller compartment or the bench top fits it.
        </p>}
        {editor.problem && <p className="dcim-layout-row" role="alert">{editor.problem}</p>}
        {confirmClose && <div className="dcim-layout-row" role="alert">
          <span>Discard unsaved changes and return to the room?</span>
          <button onClick={() => setConfirmClose(false)}>Keep editing</button>
          <button onClick={onClose}>Discard and close</button>
        </div>}
      </footer>
    </dialog>
  );
}
