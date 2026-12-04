import { ImportedModel } from "../../models/ImportedModel";
import { useVisualModel } from "../../models/useVisualModel";
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { getApiErrorMessage, notify } from "@/shared/notifications";
import type { BenchEquipmentLayout } from "@/features/spaces/room/stationContents";
import {
  useGetBenchLayoutQuery,
  useSaveBenchLayoutMutation,
} from "../../api/dcimTopologyApi";
import { BenchAssembly, type Bench, type BenchLayoutMap } from "./BenchAssembly";
import { BenchFrame } from "./BenchFrame";
import { Part } from "./Part";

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
  roomId,
  onClose,
  stationModelId,
}: {
  bench: Bench;
  location: string;
  roomId?: number;
  onClose: () => void;
  /** The station's model, reused as the work surface when the bench has none of its own. */
  stationModelId?: number | null;
}) {
  const custom = useVisualModel(bench.visual_model_id);
  const stationModel = useVisualModel(stationModelId);
  const { data: serverLayout, isFetching: layoutLoading, refetch: refetchLayout } = useGetBenchLayoutQuery(bench.id);
  const [saveBenchLayout, { isLoading: saving }] = useSaveBenchLayoutMutation();

  const ref = useRef<HTMLDialogElement>(null);
  const [showLabels, setShowLabels] = useState(false);
  const [id, setId] = useState<number>();
  const [view, setView] = useState<BenchView>("iso");
  const [arrange, setArrange] = useState(false);
  const [snapMm, setSnapMm] = useState<number>(25);
  const [draft, setDraft] = useState<BenchLayoutMap | null>(null);
  const [conflictBanner, setConflictBanner] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const serverLayoutMap = useMemo<BenchLayoutMap>(() => {
    const map: BenchLayoutMap = {};
    if (serverLayout) {
      for (const item of serverLayout.items) {
        map[item.equipment_id] = item.position;
      }
    } else {
      for (const eq of bench.equipment) {
        if (eq.bench_assignment?.layout) {
          map[eq.id] = eq.bench_assignment.layout;
        }
      }
    }
    return map;
  }, [serverLayout, bench.equipment]);

  const effectiveLayout: BenchLayoutMap = draft ?? serverLayoutMap;
  const surfaces = serverLayout?.surfaces ?? bench.surfaces ?? [];
  const worktop = surfaces.find((s) => s.level === 0) ?? {
    level: 0,
    name: "Worktop",
    width_mm: 1600,
    depth_mm: 800,
    height_mm: 900,
    origin_x_mm: 0,
    origin_y_mm: 0,
    source: "default",
  };
  const benchW = Math.max(1.4, Math.min(3.6, worktop.width_mm / 600));
  const benchD = Math.max(0.9, Math.min(2.2, worktop.depth_mm / 600));

  const canEdit = Boolean(serverLayout?.can_edit);
  const isDirty = draft !== null;
  const device = bench.equipment.find((item) => item.id === id);
  const selectedPos = id != null ? effectiveLayout[id] ?? null : null;

  const warningIds = useMemo(() => {
    const ids = new Set<number>();
    if (serverLayout) {
      for (const item of serverLayout.items) {
        if (item.is_out_of_bounds) ids.add(item.equipment_id);
      }
      for (const warn of serverLayout.warnings) {
        for (const eqId of warn.equipment_ids) ids.add(eqId);
      }
    }
    return ids;
  }, [serverLayout]);

  const updateDeviceLayout = (equipmentId: number, nextPos: BenchEquipmentLayout | null) => {
    setConflictBanner(false);
    setDraft((prev) => ({ ...(prev ?? serverLayoutMap), [equipmentId]: nextPos }));
  };

  const rotateSelected = (deltaDeg: number) => {
    if (id == null) return;
    const base: BenchEquipmentLayout = selectedPos ?? {
      x_mm: Math.round(worktop.width_mm / 2),
      y_mm: Math.round(worktop.depth_mm / 2),
      level: 0,
      rotation_deg: 0,
    };
    const nextDeg = ((base.rotation_deg + deltaDeg) % 360 + 360) % 360;
    updateDeviceLayout(id, { ...base, rotation_deg: nextDeg });
  };

  const moveSelectedLevel = (nextLevel: number) => {
    if (id == null) return;
    const targetSurface = surfaces.find((s) => s.level === nextLevel) ?? worktop;
    const base = selectedPos;
    updateDeviceLayout(id, {
      x_mm: Math.min(targetSurface.width_mm, base?.x_mm ?? Math.round(targetSurface.width_mm / 2)),
      y_mm: Math.min(targetSurface.depth_mm, base?.y_mm ?? Math.round(targetSurface.depth_mm / 2)),
      level: nextLevel,
      rotation_deg: base?.rotation_deg ?? 0,
    });
  };

  const handleSave = async () => {
    if (!serverLayout) return;
    const items = serverLayout.items.map((item) => ({
      equipment_id: item.equipment_id,
      assignment_id: item.assignment_id,
      position:
        draft && Object.prototype.hasOwnProperty.call(draft, item.equipment_id)
          ? draft[item.equipment_id]
          : item.position,
    }));
    try {
      await saveBenchLayout({
        benchId: bench.id,
        roomId,
        body: { version: serverLayout.version, revision: serverLayout.revision, items },
      }).unwrap();
      setDraft(null);
      setConflictBanner(false);
      setArrange(false);
      notify.success("Shared bench layout saved");
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 409) {
        setConflictBanner(true);
        notify.warning("Bench layout changed by another operator", {
          description: "Reload the latest layout before saving your arrangement.",
        });
      } else {
        notify.error("Unable to save bench layout", {
          description: getApiErrorMessage(err, "Check that every device stays inside its surface bounds."),
        });
      }
    }
  };

  const handleResetAll = async () => {
    if (!serverLayout) return;
    try {
      await saveBenchLayout({
        benchId: bench.id,
        roomId,
        body: { version: serverLayout.version, revision: serverLayout.revision, items: [] },
      }).unwrap();
      setDraft(null);
      setConflictBanner(false);
      notify.success("Bench layout reset to automatic grid");
    } catch (err: unknown) {
      notify.error("Unable to reset bench layout", {
        description: getApiErrorMessage(err, "Please try again."),
      });
    }
  };

  const arrangeProps = {
    surfaces,
    layout: effectiveLayout,
    warningIds,
    editable: arrange && canEdit,
    snapMm,
    onMoveLayout: updateDeviceLayout,
  };

  const fallback = (
    <>
      <BenchAssembly
        bench={bench}
        width={benchW}
        depth={benchD}
        selected={id}
        showLabels={showLabels}
        onInspect={setId}
        {...arrangeProps}
      />
      {!custom && (
        <group position={[0, -0.96, 0]}>
          <BenchFrame width={benchW} height={0.96} depth={benchD} />
        </group>
      )}
      {!custom &&
        [-benchW * 0.46, benchW * 0.46].flatMap((x) =>
          [-benchD * 0.44, benchD * 0.44].map((z) => (
            <Part key={x + "," + z} position={[x, -0.48, z]} size={[0.09, 0.96, 0.09]} color="#708596" />
          )),
        )}
    </>
  );
  const targetY = stationModel || custom ? 0.65 : 0.15;

  return (
    <dialog ref={ref} className="dcim-bench-dialog" aria-label={bench.name} onCancel={onClose}>
      <header>
        <div>
          <small>
            {location} · {worktop.width_mm} × {worktop.depth_mm} mm
            {surfaces.length > 1 ? ` · ${surfaces.length - 1} upper shelf${surfaces.length > 2 ? "s" : ""}` : ""}
            {serverLayout?.updated_by ? ` · Saved by ${serverLayout.updated_by.name}` : ""}
          </small>
          <h2>{bench.name}</h2>
        </div>
        <div className="dcim-inspector-controls">
          {(["iso", "top", "front"] as const).map((v) => (
            <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>
              {v === "iso" ? "3D" : v === "top" ? "Top" : "Front"}
            </button>
          ))}
          <button aria-pressed={showLabels} onClick={() => setShowLabels((value) => !value)}>
            Device labels
          </button>
          <button autoFocus onClick={onClose}>
            Back to room
          </button>
        </div>
      </header>

      <div className="dcim-bench-canvas" data-arranging={arrange || undefined}>
        {conflictBanner && (
          <div className="dcim-bench-conflict" role="alert">
            Layout updated elsewhere (version conflict).
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setConflictBanner(false);
                void refetchLayout();
              }}
            >
              Reload server layout
            </button>
          </div>
        )}
        {arrange && !conflictBanner && (
          <p className="dcim-bench-hint" role="status">
            Drag devices on their surface ({snapMm > 1 ? `${snapMm} mm snap` : "free mm"}) · Shared across all operators when saved.
          </p>
        )}
        {warningIds.size > 0 && (
          <div className="dcim-bench-warn-pill">
            {warningIds.size} device{warningIds.size === 1 ? "" : "s"} overlapping or out of bounds
          </div>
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
            <ImportedModel model={stationModel} dimensions={[benchW, 1.5, benchD]} fallback={fallback}>
              {(height, footprint) => (
                <group position={[0, height + 0.01, 0]}>
                  <BenchAssembly
                    bench={bench}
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
          <ContactShadows
            position={[0, stationModel || custom ? 0.002 : -0.96, 0]}
            scale={6}
            blur={2.2}
            opacity={0.55}
            color="#020617"
          />
          <BenchCamera view={view} targetY={targetY} />
        </Canvas>
      </div>

      {arrange && canEdit && (
        <div className="dcim-bench-editbar">
          <label>
            Snap
            <select value={snapMm} onChange={(e) => setSnapMm(Number(e.target.value))}>
              <option value={1}>Free (1 mm)</option>
              <option value={10}>10 mm</option>
              <option value={25}>25 mm</option>
              <option value={50}>50 mm</option>
            </select>
          </label>
          {device && (
            <>
              {surfaces.length > 1 && (
                <label>
                  Surface
                  <select
                    value={selectedPos?.level ?? 0}
                    onChange={(e) => moveSelectedLevel(Number(e.target.value))}
                  >
                    {surfaces.map((s) => (
                      <option key={s.level} value={s.level}>
                        {s.name} ({s.width_mm}×{s.depth_mm} mm)
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button type="button" onClick={() => rotateSelected(-90)}>
                ↺ -90°
              </button>
              <button type="button" onClick={() => rotateSelected(90)}>
                ↻ +90°
              </button>
              <button type="button" onClick={() => rotateSelected(15)}>
                +15°
              </button>
              <button type="button" onClick={() => updateDeviceLayout(device.id, null)}>
                Auto-grid
              </button>
              {selectedPos && (
                <small className="dcim-bench-coords">
                  X {selectedPos.x_mm} · Y {selectedPos.y_mm} mm · {selectedPos.rotation_deg}°
                </small>
              )}
            </>
          )}
        </div>
      )}

      <footer className="dcim-bench-footer">
        <label className="dcim-bench-picker">
          <span>Equipment ({bench.equipment.length})</span>
          <select
            value={id ?? ""}
            disabled={!bench.equipment.length}
            onChange={(e) => setId(e.target.value ? Number(e.target.value) : undefined)}
          >
            <option value="">{bench.equipment.length ? "Select a device" : "No equipment assigned"}</option>
            {bench.equipment.map((item) => (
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
            {layoutLoading
              ? "Loading shared server layout…"
              : bench.equipment.length
                ? "Click a device on the bench or pick one from the list."
                : "This bench has no equipment."}
          </p>
        )}
        <div className="dcim-bench-actions">
          {canEdit && (
            <>
              <button
                type="button"
                aria-pressed={arrange}
                disabled={!bench.equipment.length}
                onClick={() => setArrange((value) => !value)}
              >
                {arrange ? "Editing" : "Arrange"}
              </button>
              {isDirty && (
                <>
                  <button
                    type="button"
                    className="is-primary"
                    disabled={saving}
                    onClick={() => void handleSave()}
                  >
                    {saving ? "Saving…" : "Save"}
                  </button>
                  <button type="button" disabled={saving} onClick={() => setDraft(null)}>
                    Discard
                  </button>
                </>
              )}
              {!isDirty && Object.values(effectiveLayout).some((v) => v != null) && (
                <button type="button" disabled={saving} onClick={() => void handleResetAll()}>
                  Reset
                </button>
              )}
            </>
          )}
        </div>
      </footer>
    </dialog>
  );
}
