import { ImportedModel } from "../../models/ImportedModel";
import { useVisualModel } from "../../models/useVisualModel";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { BenchAssembly, type Bench } from "./BenchAssembly";
import { BenchFrame } from "./BenchFrame";
import { Part } from "./Part";

import { useBenchLayoutEditor } from "../../hooks/useBenchLayoutEditor";
import { automaticPosition, clampPosition, fitsSurface, type BenchPosition } from "../../utils/benchGeometry";

type BenchView = "iso" | "top" | "front";

function BenchCamera({ view, targetY }: { view: BenchView; targetY: number }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const goal = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    goal.current =
      view === "top"
        ? new THREE.Vector3(0, targetY + 3.8, 0.01)
        : view === "front"
          ? new THREE.Vector3(0, targetY + 0.55, 3.6)
          : new THREE.Vector3(2.8, targetY + 2.0, 3.4);
  }, [view, targetY]);

  useFrame((state, delta) => {
    if (!goal.current || !controls.current) return;
    const t = 1 - Math.exp(-delta * 6);
    state.camera.position.lerp(goal.current, t);
    controls.current.target.lerp(new THREE.Vector3(0, targetY, 0), t);
    controls.current.update();
    if (state.camera.position.distanceToSquared(goal.current) < 1e-4) {
      goal.current = null;
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={[0, targetY, 0]}
      minDistance={0.6}
      maxDistance={9}
      maxPolarAngle={Math.PI * 0.5}
      onStart={() => {
        goal.current = null;
      }}
    />
  );
}

export function BenchInspector({
  bench,
  location,
  onClose,
  stationModelId,
}: {
  bench: Bench;
  location: string;
  onClose: () => void;
  /** The station's model, reused as the work surface when the bench has none of its own. */
  stationModelId?: number | null;
}) {
  const custom = useVisualModel(bench.visual_model_id);
  const stationModel = useVisualModel(stationModelId);
  const ref = useRef<HTMLDialogElement>(null);
  const [showLabels, setShowLabels] = useState(false);
  const [id, setId] = useState<number>();
  const [view, setView] = useState<BenchView>("iso");
  const editor = useBenchLayoutEditor(bench.id);
  const [confirmClose, setConfirmClose] = useState(false);
  const [moveError, setMoveError] = useState("");
  const arrange = !!editor.draft;
  const { snapshot, positions } = editor;
  const devices = snapshot
    ? bench.equipment.filter(d => snapshot.items.some(item =>
        item.equipment_id === d.id && item.assignment_id === d.bench_assignment?.id))
    : bench.equipment;
  const device = devices.find(d => d.id === id);
  const selectedItem = snapshot?.items.find(item => item.equipment_id === device?.id);
  const baseSurface = snapshot?.surfaces.find(s => s.level === 0);
  const stored = selectedItem && positions?.[selectedItem.equipment_id];
  const surface = snapshot?.surfaces.find(s => s.level === stored?.level) ?? baseSurface;
  const position = selectedItem && snapshot && baseSurface && surface
    ? clampPosition(stored ?? automaticPosition(snapshot.items.indexOf(selectedItem), snapshot.items.length, baseSurface),
        surface, selectedItem.footprint_mm)
    : undefined;
  const outside = snapshot?.items.filter(item => {
    const target = positions?.[item.equipment_id];
    if (!target) return false;
    const level = snapshot.surfaces.find(s => s.level === target.level);
    return !level || !fitsSurface(target, level, item.footprint_mm);
  });
  const scale = baseSurface ? Math.min(3 / baseSurface.width_mm, 1.7 / baseSurface.depth_mm) : 1;
  const frameWidth = baseSurface ? baseSurface.width_mm * scale : 3;
  const frameDepth = baseSurface ? baseSurface.depth_mm * scale : 1.7;
  const editable = arrange && editor.allowed && !editor.saving && !editor.stale;
  const moveDevice = (deviceId: number, target: BenchPosition) => {
    editor.change({ [deviceId]: target });
    setMoveError("");
  };
  function adjust(updates: Partial<BenchPosition>) {
    if (!editable || !selectedItem || !position) return;
    const next = { ...position, ...updates };
    const surface = snapshot?.surfaces.find(s => s.level === next.level);
    if (!surface) return;
    const clamped = clampPosition(next, surface, selectedItem.footprint_mm);
    if (!fitsSurface(clamped, surface, selectedItem.footprint_mm)) {
      setMoveError("This device does not fit on that surface at this angle.");
      return;
    }
    moveDevice(selectedItem.equipment_id, clamped);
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
  const arrangeProps = { layout: positions, surfaces: snapshot?.surfaces,
    footprints: snapshot && Object.fromEntries(snapshot.items.map(item => [item.equipment_id, item.footprint_mm])),
    editable, onMove: moveDevice };
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  const fallback = (
    <>
      <BenchAssembly
        bench={displayBench}
        width={3}
        depth={1.7}
        selected={id}
        showLabels={showLabels}
        onInspect={setId}
        {...arrangeProps}
      />
      {!custom && <group position={[0, -0.96, 0]}><BenchFrame width={frameWidth} height={0.96} depth={frameDepth}/></group>}
      {!custom &&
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
  const targetY = stationModel || custom ? 0.65 : 0;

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
          {editor.current?.updated_at && (
            <small>Last arranged {editor.current.updated_by && `by ${editor.current.updated_by.name} `}
              · {new Date(editor.current.updated_at).toLocaleString()}</small>
          )}
        </div>
        <div className="dcim-inspector-controls">
          {(["iso", "top", "front"] as const).map((v) => (
            <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>
              {v === "iso" ? "3D" : v === "top" ? "Top" : "Front"}
            </button>
          ))}
          <button aria-pressed={showLabels} onClick={() => setShowLabels(value => !value)}>Device labels</button>
          <button autoFocus onClick={close} disabled={editor.saving}>
            Back to room
          </button>
        </div>
      </header>
      <div className="dcim-bench-canvas" data-arranging={arrange || undefined}>
        {arrange && (
          <p className="dcim-bench-hint" role="status">
            Drag to align. Hold Alt for free movement. Arrow keys move 10 mm, Shift moves 1 mm, R rotates.
          </p>
        )}
        <Canvas camera={{ position: [2.8, 2.2, 3.6], fov: 42 }} shadows dpr={[1, 2]}>
          <color attach="background" args={["#0d1929"]} />
          <Environment resolution={256} frames={1}>
            <Lightformer form="rect" intensity={2.2} color="#dceeff" position={[0, 5, 2]} rotation-x={Math.PI / 2} scale={[8, 8, 1]} />
            <Lightformer form="rect" intensity={1.1} color="#7dd3fc" position={[-4, 2, 0]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
          </Environment>
          <ambientLight intensity={0.75} />
          <directionalLight position={[3, 6, 4]} intensity={1.8} castShadow />
          {stationModel && !custom ? (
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
                    onInspect={setId}
                    {...arrangeProps}
                  />
                </group>
              )}
            </ImportedModel>
          ) : (
            fallback
          )}
          <ContactShadows position={[0, stationModel || custom ? 0.002 : -0.96, 0]} scale={6} blur={2.2} opacity={0.55} color="#020617" />
          <BenchCamera view={view} targetY={targetY} />
        </Canvas>
      </div>
      <footer className="dcim-bench-footer">
        <label className="dcim-bench-picker">
          <span>Equipment ({devices.length})</span>
          <select
            value={id ?? ""}
            disabled={!devices.length}
            onChange={(e) => setId(e.target.value ? Number(e.target.value) : undefined)}
          >
            <option value="">
              {devices.length
                ? "Select a device"
                : "No equipment assigned"}
            </option>
            {devices.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name || item.sku}
              </option>
            ))}
          </select>
        </label>
        {device ? (
          <dl className="dcim-bench-details">
            <div>
              <dt>Category</dt>
              <dd>{device.category?.name || "Uncategorized"}</dd>
            </div>
            <div>
              <dt>SKU</dt>
              <dd>{device.sku}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>{device.bench_assignment?.role || "—"}</dd>
            </div>
          </dl>
        ) : (
          <p className="dcim-bench-empty">
            {devices.length
              ? "Click a device on the bench or pick one from the list."
              : "This bench has no equipment."}
          </p>
        )}
        {!arrange && editor.allowed && (
          <div className="dcim-bench-actions">
            <button type="button" disabled={!devices.length} onClick={() => {
              setMoveError("");
              editor.start();
              setView("top");
            }}>Arrange devices</button>
          </div>
        )}
        {editor.canImport && (
          <div className="dcim-layout-row">
            <span>This browser has a local layout for this bench.</span>
            <button onClick={() => { editor.start(true); setView("top"); }}>Import local layout</button>
            <button onClick={editor.forgetLegacy}>Dismiss</button>
          </div>
        )}
        {arrange && editor.allowed && (
          <div className="dcim-layout-editor">
            {device && position && (
              <div className="dcim-layout-row" aria-label="Selected device position">
                <label>Surface <select value={position.level} disabled={!editable}
                  onChange={e => adjust({ level: Number(e.target.value) })}>
                  {snapshot?.surfaces.map(s => <option key={s.level} value={s.level}>{s.name}</option>)}
                </select></label>
                <span>{position.x_mm}, {position.y_mm} mm · {position.rotation_deg}°</span>
                <button disabled={!editable} onClick={() => adjust({ rotation_deg: (position.rotation_deg + 90) % 360 })}>
                  Rotate 90°
                </button>
                <button disabled={!editable || !positions?.[device.id]}
                  onClick={() => editor.change({ [device.id]: null })}>Use automatic position</button>
              </div>
            )}
            <div className="dcim-layout-row">
              <button disabled={!editable || !editor.draft?.undo.length} onClick={editor.undo}>Undo</button>
              <button disabled={!editable || !editor.draft?.redo.length} onClick={editor.redo}>Redo</button>
              <button disabled={!editable || !Object.values(positions ?? {}).some(Boolean)}
                onClick={() => editor.change(Object.fromEntries(snapshot!.items.map(i => [i.equipment_id, null])))}>
                Reset layout
              </button>
              <button disabled={editor.saving} onClick={() => { setConfirmClose(false); editor.end(); }}>Discard</button>
              <button className="dcim-layout-save" disabled={!editable || !editor.dirty || !!outside?.length}
                onClick={() => { setConfirmClose(false); void editor.save(); }}>
                {editor.saving ? "Saving…" : "Save layout"}
              </button>
            </div>
            {moveError && <p role="status">{moveError}</p>}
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
