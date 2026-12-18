import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { IRoomDashboardSlot, IRoomGeometry } from "@/features/spaces/room/types";
import { usePlaceRoomSlotsMutation, useUpdateRoomGeometryMutation } from "@/features/spaces/room/api";
import { normalizeApiError } from "@/shared/notifications/apiError";
import {
  addOpening,
  changedPlaces,
  DEFAULT_THICKNESS_MM,
  distanceToWall,
  geometryPayload,
  geometryProblems,
  normalizeGeometry,
  OPENING_DEFAULTS,
  OPENING_LABELS,
  outlineWalls,
  placeFromGrid,
  pointAlong,
  pointInSlot,
  sizeAroundSlots,
  SLOT_SNAP_MM,
  slotPlaces,
  slotProblems,
  snapPoint,
  wallLength,
  type Column,
  type OpeningKind,
  type Point,
  type SlotPlace,
  type SlotPlaces,
  type Wall,
} from "../../utils/wallEditor";

type Tool = "select" | "wall" | "column";
type Selection = { kind: "wall"; index: number } | { kind: "column"; index: number } | { kind: "slot"; id: number } | null;
type Draft = { geometry: IRoomGeometry; places: SlotPlaces };
type Drag =
  | { kind: "wall"; wall: number; end: "from" | "to"; base: Draft }
  | { kind: "slot"; id: number; offset: Point; base: Draft };

const TOOLS: { key: Tool; label: string; help: string }[] = [
  { key: "select", label: "Select", help: "Click a wall, column or station slot to edit it. Drag a wall end or a slot to move it; arrow keys nudge a slot." },
  { key: "wall", label: "Draw wall", help: "Click to start, click again to end; walls chain until Esc. Hold Alt for any angle." },
  { key: "column", label: "Column", help: "Click to place a 600 × 600 mm column." },
];
const OPENING_COLORS: Record<OpeningKind, string> = { door: "#f59e0b", double_door: "#f97316", window: "#38bdf8" };

const mm = (value: number) => `${Math.round(value).toLocaleString()} mm`;
const metres = (value: number) => Math.round(value * 1000);
const snapSlot = (value: number) => Math.round(value / SLOT_SNAP_MM) * SLOT_SNAP_MM;
const NO_SLOTS: IRoomDashboardSlot[] = [];

/**
 * Plan editor for a room's walls, door and window openings and columns, saved to the room's `geometry`, and for
 * where its station slots stand, saved to the slots so the 3D room is drawn to scale.
 * Millimetres on the room floor: x along the width, y along the length, origin at the room's corner.
 */
export function RoomWallEditor({
  roomId,
  roomName,
  widthM,
  lengthM,
  geometry,
  slots = NO_SLOTS,
  onClose,
}: {
  roomId: number;
  roomName: string | null | undefined;
  widthM: number | null | undefined;
  lengthM: number | null | undefined;
  geometry: IRoomGeometry | null | undefined;
  slots?: IRoomDashboardSlot[];
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [history, setHistory] = useState<{ past: Draft[]; present: Draft; future: Draft[] }>(() => ({
    past: [],
    present: { geometry: normalizeGeometry(geometry), places: slotPlaces(slots) },
    future: [],
  }));
  const draft = history.present.geometry;
  const places = history.present.places;
  const [width, setWidth] = useState<number>(widthM ? metres(widthM) : 0);
  const [length, setLength] = useState<number>(lengthM ? metres(lengthM) : 0);
  const [tool, setTool] = useState<Tool>(draft.walls.length ? "select" : "wall");
  const [selection, setSelection] = useState<Selection>(null);
  const [start, setStart] = useState<Point | null>(null);
  const [hover, setHover] = useState<Point | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [saveGeometry, savingGeometry] = useUpdateRoomGeometryMutation();
  const [placeSlots, placingSlots] = usePlaceRoomSlotsMutation();
  const saving = { isLoading: savingGeometry.isLoading || placingSlots.isLoading };
  const [serverError, setServerError] = useState("");

  const sized = width >= 1000 && length >= 1000;
  const originalPlaces = useMemo(() => slotPlaces(slots), [slots]);
  const codes = useMemo(() => Object.fromEntries(slots.map((slot) => [slot.id, slot.slot_code])), [slots]);
  const moved = useMemo(() => changedPlaces(originalPlaces, places), [originalPlaces, places]);
  const slotIssues = useMemo(() => slotProblems(places, codes, draft.walls, width, length), [places, codes, draft.walls, width, length]);
  const problems = useMemo(
    () => [
      ...geometryProblems(draft),
      ...slotIssues.filter((issue) => issue.blocking).map((issue) => ({ target: `slot:${issue.slotId}`, message: issue.message })),
    ],
    [draft, slotIssues],
  );
  const warnings = slotIssues.filter((issue) => !issue.blocking);
  const flaggedSlots = new Set(slotIssues.map((issue) => issue.slotId));
  const unplaced = slots.filter((slot) => !places[slot.id]);
  const fit = sizeAroundSlots(places);
  const original = useMemo(() => JSON.stringify(geometryPayload(normalizeGeometry(geometry))), [geometry]);
  const sizeChanged = width !== (widthM ? metres(widthM) : 0) || length !== (lengthM ? metres(lengthM) : 0);
  const geometryDirty = JSON.stringify(geometryPayload(draft)) !== original || sizeChanged;
  const dirty = geometryDirty || moved.length > 0;

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function push(change: (present: Draft) => Draft) {
    setHistory(({ past, present }) => ({ past: [...past, present].slice(-100), present: change(present), future: [] }));
    setServerError("");
  }
  function commit(next: IRoomGeometry) {
    push((present) => ({ ...present, geometry: next }));
  }
  function commitPlaces(next: SlotPlaces) {
    push((present) => ({ ...present, places: next }));
  }
  function updatePlace(id: number, place: SlotPlace) {
    commitPlaces({ ...places, [id]: place });
  }
  function step(direction: "undo" | "redo") {
    setHistory(({ past, present, future }) =>
      direction === "undo"
        ? past.length ? { past: past.slice(0, -1), present: past[past.length - 1], future: [present, ...future] } : { past, present, future }
        : future.length ? { past: [...past, present], present: future[0], future: future.slice(1) } : { past, present, future });
    setSelection(null);
  }
  function updateWall(index: number, wall: Wall) {
    commit({ ...draft, walls: draft.walls.map((item, at) => (at === index ? wall : item)) });
  }
  function updateColumn(index: number, column: Column) {
    commit({ ...draft, columns: (draft.columns ?? []).map((item, at) => (at === index ? column : item)) });
  }
  function removeSelection() {
    if (!selection || selection.kind === "slot") return;
    if (selection.kind === "wall") commit({ ...draft, walls: draft.walls.filter((_, at) => at !== selection.index) });
    else commit({ ...draft, columns: (draft.columns ?? []).filter((_, at) => at !== selection.index) });
    setSelection(null);
  }

  // Pointer position in room millimetres.
  function toRoom(event: PointerEvent<SVGElement>): Point | null {
    const matrix = svg.current?.getScreenCTM();
    if (!matrix) return null;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return [point.x, point.y];
  }
  function snapped(event: PointerEvent<SVGElement>, anchor?: Point, walls = draft.walls): Point | null {
    const point = toRoom(event);
    return point && snapPoint(point, walls, { anchor, straight: !!anchor && !event.altKey });
  }

  function onPointerDown(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0 || !sized) return;
    if (tool === "wall") {
      const point = snapped(event, start ?? undefined);
      if (!point) return;
      if (!start) {
        setStart(point);
        return;
      }
      if (Math.hypot(point[0] - start[0], point[1] - start[1]) >= 100) {
        commit({ ...draft, walls: [...draft.walls, { from: start, to: point, thickness_mm: DEFAULT_THICKNESS_MM, openings: [] }] });
        setStart(point);
      }
      return;
    }
    if (tool === "column") {
      const point = snapped(event);
      if (!point) return;
      const columns = [...(draft.columns ?? []), { x_mm: Math.round(point[0]), y_mm: Math.round(point[1]), width_mm: 600, depth_mm: 600 }];
      commit({ ...draft, columns });
      setSelection({ kind: "column", index: columns.length - 1 });
      setTool("select");
      return;
    }
    const point = toRoom(event);
    if (!point) return;
    const column = (draft.columns ?? []).findIndex((c) =>
      Math.abs(point[0] - c.x_mm) <= c.width_mm / 2 && Math.abs(point[1] - c.y_mm) <= c.depth_mm / 2);
    if (column >= 0) {
      setSelection({ kind: "column", index: column });
      return;
    }
    const reach = Math.max(width, length) / 60;
    const slotHit = [...slots].reverse().find((slot) => places[slot.id] && pointInSlot(point, places[slot.id]));
    let best = -1;
    let bestDistance = Infinity;
    draft.walls.forEach((wall, index) => {
      const distance = distanceToWall(point, wall) - (wall.thickness_mm ?? DEFAULT_THICKNESS_MM) / 2;
      if (distance < bestDistance) {
        best = index;
        bestDistance = distance;
      }
    });
    if (best >= 0 && bestDistance <= reach) {
      setSelection({ kind: "wall", index: best });
    } else if (slotHit) {
      const place = places[slotHit.id];
      setSelection({ kind: "slot", id: slotHit.id });
      event.currentTarget.setPointerCapture(event.pointerId);
      setDrag({ kind: "slot", id: slotHit.id, offset: [point[0] - place.x_mm, point[1] - place.y_mm], base: history.present });
    } else {
      setSelection(null);
    }
  }
  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    if (drag?.kind === "slot") {
      const point = toRoom(event);
      const place = drag.base.places[drag.id];
      if (!point || !place) return;
      const x_mm = snapSlot(point[0] - drag.offset[0]);
      const y_mm = snapSlot(point[1] - drag.offset[1]);
      if (x_mm === place.x_mm && y_mm === place.y_mm) return;
      setHistory((state) => ({ ...state, present: { ...drag.base, places: { ...drag.base.places, [drag.id]: { ...place, x_mm, y_mm } } } }));
      return;
    }
    if (drag) {
      const walls = drag.base.geometry.walls;
      const others = walls.filter((_, at) => at !== drag.wall);
      const wall = walls[drag.wall];
      const fixed = drag.end === "from" ? wall.to : wall.from;
      const point = snapped(event, fixed, others);
      if (!point) return;
      setHistory((state) => ({
        ...state,
        present: { ...drag.base, geometry: { ...drag.base.geometry, walls: walls.map((item, at) => (at === drag.wall ? { ...item, [drag.end]: point } : item)) } },
      }));
      return;
    }
    setHover(tool === "select" ? null : snapped(event, start ?? undefined));
  }
  function onPointerUp() {
    if (!drag) return;
    const after = history.present;
    setDrag(null);
    if (after === drag.base) return;
    setHistory(({ past }) => ({ past: [...past, drag.base].slice(-100), present: after, future: [] }));
  }
  function grab(event: PointerEvent<SVGCircleElement>, wall: number, end: "from" | "to") {
    event.stopPropagation();
    if (event.button !== 0) return;
    event.currentTarget.ownerSVGElement?.setPointerCapture(event.pointerId);
    setDrag({ kind: "wall", wall, end, base: history.present });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.target instanceof HTMLElement && event.target.closest("input, select, textarea")) return;
    const key = event.key.toLowerCase();
    if (key === "escape" && start) {
      event.preventDefault();
      setStart(null);
    } else if ((key === "delete" || key === "backspace") && selection) {
      event.preventDefault();
      removeSelection();
    } else if (selection?.kind === "slot" && places[selection.id] && key.startsWith("arrow")) {
      event.preventDefault();
      const place = places[selection.id];
      const by = event.shiftKey ? 10 : SLOT_SNAP_MM;
      const [dx, dy] = { arrowleft: [-by, 0], arrowright: [by, 0], arrowup: [0, -by], arrowdown: [0, by] }[key] ?? [0, 0];
      updatePlace(selection.id, { ...place, x_mm: place.x_mm + dx, y_mm: place.y_mm + dy });
    } else if ((event.ctrlKey || event.metaKey) && key === "z") {
      event.preventDefault();
      step(event.shiftKey ? "redo" : "undo");
    }
  }
  function chooseTool(next: Tool) {
    setTool(next);
    setStart(null);
    setHover(null);
  }
  function close() {
    if (saving.isLoading) return;
    if (dirty) setConfirmClose(true);
    else onClose();
  }
  async function submit() {
    if (problems.length || !sized) return;
    setServerError("");
    try {
      // The room's size first: the server checks slots against it.
      if (geometryDirty) {
        await saveGeometry({
          id: roomId,
          geometry: geometryPayload(draft),
          ...(sizeChanged ? { widthM: width / 1000, lengthM: length / 1000 } : {}),
        }).unwrap();
      }
      if (moved.length) await placeSlots({ id: roomId, slots: moved }).unwrap();
      onClose();
    } catch (error) {
      setServerError(normalizeApiError(error).message);
    }
  }

  const margin = Math.max(width, length, 1000) * 0.06;
  const viewBox = `${-margin} ${-margin} ${Math.max(width, 1000) + margin * 2} ${Math.max(length, 1000) + margin * 2}`;
  const stroke = Math.max(width, length, 1000) / 400;
  const selectedWall = selection?.kind === "wall" ? draft.walls[selection.index] : undefined;
  const selectedColumn = selection?.kind === "column" ? draft.columns?.[selection.index] : undefined;
  const selectedSlot = selection?.kind === "slot" ? slots.find((slot) => slot.id === selection.id) : undefined;
  const selectedPlace = selectedSlot ? places[selectedSlot.id] : undefined;
  const problemTargets = new Set(problems.map((problem) => problem.target.split(":opening:")[0]));
  const help = TOOLS.find((item) => item.key === tool)?.help;

  return (
    <dialog
      ref={dialog}
      className="dcim-bench-dialog dcim-wall-editor"
      aria-label={`Walls and doors of ${roomName ?? "this room"}`}
      onKeyDown={onKeyDown}
      onCancel={(event) => {
        event.preventDefault();
        if (start) setStart(null);
        else close();
      }}
    >
      <header>
        <div>
          <small>ROOM PLAN · WALLS, DOORS, WINDOWS, COLUMNS AND STATIONS</small>
          <h2>{roomName ?? "Room"}</h2>
        </div>
        <div className="dcim-inspector-controls" role="toolbar" aria-label="Wall tools">
          {TOOLS.map((item) => (
            <button key={item.key} type="button" aria-pressed={tool === item.key} disabled={!sized} onClick={() => chooseTool(item.key)}>
              {item.label}
            </button>
          ))}
          <button type="button" disabled={!history.past.length} onClick={() => step("undo")}>Undo</button>
          <button type="button" disabled={!history.future.length} onClick={() => step("redo")}>Redo</button>
        </div>
      </header>

      <div className="dcim-bench-workspace">
        <section className="dcim-bench-stage dcim-wall-stage" aria-label="Room plan">
          {sized ? (
            <svg
              ref={svg}
              viewBox={viewBox}
              role="img"
              aria-label={`Plan of ${roomName ?? "the room"}, ${mm(width)} wide and ${mm(length)} long`}
              data-tool={tool}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerLeave={() => setHover(null)}
            >
              <defs>
                <pattern id="wall-grid" width={1000} height={1000} patternUnits="userSpaceOnUse">
                  <path d="M 1000 0 L 0 0 0 1000" fill="none" stroke="#1d3349" strokeWidth={stroke * 0.6} />
                </pattern>
              </defs>
              <rect x={0} y={0} width={width} height={length} fill="url(#wall-grid)" stroke="#3b5875" strokeDasharray={`${stroke * 4} ${stroke * 3}`} strokeWidth={stroke} />
              <text x={0} y={-margin * 0.3} className="dcim-wall-axis" fontSize={margin * 0.32}>0, 0 · x → width {mm(width)}</text>
              <text x={-margin * 0.3} y={0} className="dcim-wall-axis" fontSize={margin * 0.32} transform={`rotate(90 ${-margin * 0.3} 0)`}>y ↓ length {mm(length)}</text>

              {slots.map((slot) => {
                const place = places[slot.id];
                if (!place) return null;
                const selected = selection?.kind === "slot" && selection.id === slot.id;
                const label = Math.min(place.width_mm, place.depth_mm, margin * 1.4) * 0.3;
                return (
                  <g key={slot.id} data-slot={slot.slot_code} className="dcim-wall-slot"
                    transform={`translate(${place.x_mm} ${place.y_mm}) rotate(${place.orientation_degrees})`}>
                    <title>{`Slot ${slot.slot_code} · ${slot.rack ? slot.rack.name : "free"}`}</title>
                    <rect x={-place.width_mm / 2} y={-place.depth_mm / 2} width={place.width_mm} height={place.depth_mm}
                      fill={slot.rack ? (selected ? "#1d4f73" : "#17324d") : "rgba(23, 50, 77, 0.25)"}
                      stroke={flaggedSlots.has(slot.id) ? "#f59e0b" : selected ? "#7dd3fc" : "#4b6b8a"} strokeWidth={stroke}
                      strokeDasharray={slot.rack ? undefined : `${stroke * 3} ${stroke * 2}`} />
                    <text x={0} y={label * 0.35} textAnchor="middle" fontSize={label} className="dcim-wall-slot-label">{slot.slot_code}</text>
                  </g>
                );
              })}
              {draft.walls.map((wall, index) => {
                const selected = selection?.kind === "wall" && selection.index === index;
                const thickness = wall.thickness_mm ?? DEFAULT_THICKNESS_MM;
                return (
                  <g key={index} data-wall={index}>
                    <line x1={wall.from[0]} y1={wall.from[1]} x2={wall.to[0]} y2={wall.to[1]} strokeWidth={thickness} strokeLinecap="square"
                      stroke={problemTargets.has(`wall:${index}`) ? "#b45353" : selected ? "#7dd3fc" : "#9fb3c8"} />
                    {(wall.openings ?? []).map((opening, at) => {
                      const a = pointAlong(wall, opening.offset_mm);
                      const b = pointAlong(wall, opening.offset_mm + opening.width_mm);
                      return <line key={at} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} strokeWidth={thickness * 1.15} stroke={OPENING_COLORS[opening.kind]} />;
                    })}
                    {selected && (["from", "to"] as const).map((end) => (
                      <circle key={end} cx={wall[end][0]} cy={wall[end][1]} r={stroke * 5} className="dcim-wall-handle"
                        aria-label={`Drag the ${end === "from" ? "start" : "end"} of wall ${index + 1}`} onPointerDown={(event) => grab(event, index, end)} />
                    ))}
                  </g>
                );
              })}
              {(draft.columns ?? []).map((column, index) => (
                <rect key={index} data-column={index} x={column.x_mm - column.width_mm / 2} y={column.y_mm - column.depth_mm / 2}
                  width={column.width_mm} height={column.depth_mm}
                  fill={selection?.kind === "column" && selection.index === index ? "#7dd3fc" : "#64748b"}
                  stroke={problemTargets.has(`column:${index}`) ? "#ef4444" : "#0f172a"} strokeWidth={stroke} />
              ))}
              {tool === "wall" && start && hover && (
                <>
                  <line x1={start[0]} y1={start[1]} x2={hover[0]} y2={hover[1]} stroke="#66ffe3" strokeWidth={DEFAULT_THICKNESS_MM} strokeOpacity={0.55} />
                  <text x={(start[0] + hover[0]) / 2} y={(start[1] + hover[1]) / 2 - margin * 0.25} className="dcim-wall-measure" fontSize={margin * 0.34}>
                    {mm(Math.hypot(hover[0] - start[0], hover[1] - start[1]))}
                  </text>
                </>
              )}
              {tool !== "select" && hover && <circle cx={hover[0]} cy={hover[1]} r={stroke * 3} fill="#66ffe3" />}
            </svg>
          ) : (
            <p className="dcim-wall-empty">Set the room width and length to draw its walls.</p>
          )}
          <p className="dcim-bench-view-help">{sized ? help : "Walls are placed in millimetres from the room corner."}</p>
        </section>

        <aside className="dcim-bench-panel dcim-wall-panel" aria-label="Room size and selected item">
          <section>
            <h3>Room size</h3>
            <div className="dcim-wall-fields">
              <label>Width (x), mm<input type="number" min={0} step={100} value={width || ""} onChange={(e) => setWidth(Math.max(0, Math.round(Number(e.target.value))))} /></label>
              <label>Length (y), mm<input type="number" min={0} step={100} value={length || ""} onChange={(e) => setLength(Math.max(0, Math.round(Number(e.target.value))))} /></label>
            </div>
            <div className="dcim-wall-actions">
              <button type="button" disabled={!sized || draft.walls.length > 0} title={draft.walls.length ? "Clear the walls first" : undefined}
                onClick={() => { commit({ ...draft, walls: outlineWalls(width, length) }); chooseTool("select"); }}>Outline room</button>
              {fit && (
                <button type="button" title={`Make the room ${mm(fit[0])} × ${mm(fit[1])}: every placed slot with a metre to spare`}
                  disabled={width === fit[0] && length === fit[1]} onClick={() => { setWidth(fit[0]); setLength(fit[1]); }}>Fit to stations</button>
              )}
              <button type="button" disabled={!draft.walls.length && !(draft.columns ?? []).length}
                onClick={() => { commit({ schema_version: 1, walls: [], columns: [] }); setSelection(null); }}>Clear all</button>
            </div>
            <p className="dcim-muted">{draft.walls.length} walls · {draft.walls.reduce((n, w) => n + (w.openings?.length ?? 0), 0)} openings · {(draft.columns ?? []).length} columns</p>
          </section>

          {slots.length > 0 && (
            <section aria-label="Station slots">
              <h3>Station slots <span>{slots.length - unplaced.length} of {slots.length} on the plan</span></h3>
              {unplaced.length > 0 ? (
                <>
                  <p className="dcim-muted">
                    {unplaced.length === 1 ? "1 slot has" : `${unplaced.length} slots have`} no position yet, so the 3D room is drawn as a grid and
                    its walls stay hidden there. Place them, then drag each one where it stands.
                  </p>
                  <button type="button" disabled={!sized} title={sized ? undefined : "Set the room size first"}
                    onClick={() => commitPlaces(placeFromGrid(slots, places, width, length))}>Place from grid</button>
                </>
              ) : (
                <p className="dcim-muted">Drag a slot to move it; select one to size or turn it.</p>
              )}
            </section>
          )}

          {selectedSlot && selectedPlace && (
            <section aria-label={`Slot ${selectedSlot.slot_code}`}>
              <h3>Slot {selectedSlot.slot_code} <span>{selectedSlot.rack ? selectedSlot.rack.name : "Free"}</span></h3>
              <div className="dcim-wall-fields">
                {(["x_mm", "y_mm", "width_mm", "depth_mm"] as const).map((key) => (
                  <label key={key}>{{ x_mm: "Centre x", y_mm: "Centre y", width_mm: "Width", depth_mm: "Depth" }[key]}, mm
                    <input type="number" step={key.startsWith("x") || key.startsWith("y") ? SLOT_SNAP_MM : 10} value={selectedPlace[key]}
                      onChange={(e) => updatePlace(selectedSlot.id, { ...selectedPlace, [key]: Math.round(Number(e.target.value)) })} />
                  </label>
                ))}
                <label>Turn, degrees
                  <input type="number" min={0} max={359} step={90} value={selectedPlace.orientation_degrees}
                    onChange={(e) => updatePlace(selectedSlot.id, { ...selectedPlace, orientation_degrees: ((Math.round(Number(e.target.value)) % 360) + 360) % 360 })} />
                </label>
              </div>
              <button type="button" onClick={() => updatePlace(selectedSlot.id, { ...selectedPlace, orientation_degrees: (selectedPlace.orientation_degrees + 90) % 360 })}>
                Turn 90°
              </button>
            </section>
          )}

          {selectedWall && selection?.kind === "wall" && (
            <section aria-label={`Wall ${selection.index + 1}`}>
              <h3>Wall {selection.index + 1} <span>{mm(wallLength(selectedWall))}</span></h3>
              <div className="dcim-wall-fields">
                {(["from", "to"] as const).flatMap((end) => [0, 1].map((axis) => (
                  <label key={`${end}${axis}`}>{end === "from" ? "Start" : "End"} {axis ? "y" : "x"}, mm
                    <input type="number" step={100} value={selectedWall[end][axis]}
                      onChange={(e) => {
                        const point = [...selectedWall[end]] as Point;
                        point[axis] = Math.round(Number(e.target.value));
                        updateWall(selection.index, { ...selectedWall, [end]: point });
                      }} />
                  </label>
                )))}
                <label>Thickness, mm<input type="number" step={10} value={selectedWall.thickness_mm ?? DEFAULT_THICKNESS_MM}
                  onChange={(e) => updateWall(selection.index, { ...selectedWall, thickness_mm: Math.round(Number(e.target.value)) })} /></label>
              </div>
              <h4>Openings</h4>
              <div className="dcim-wall-actions">
                {(Object.keys(OPENING_DEFAULTS) as OpeningKind[]).map((kind) => {
                  const next = addOpening(selectedWall, kind);
                  return <button key={kind} type="button" disabled={!next} title={next ? undefined : "No free stretch is wide enough"}
                    onClick={() => next && updateWall(selection.index, next)}>+ {OPENING_LABELS[kind]}</button>;
                })}
              </div>
              <ul className="dcim-wall-openings">
                {(selectedWall.openings ?? []).map((opening, at) => {
                  const change = (patch: Partial<typeof opening>) => updateWall(selection.index, {
                    ...selectedWall, openings: (selectedWall.openings ?? []).map((item, i) => (i === at ? { ...item, ...patch } : item)),
                  });
                  return (
                    <li key={at} style={{ borderColor: OPENING_COLORS[opening.kind] }}>
                      <div className="dcim-wall-fields">
                        <label>Kind
                          <select value={opening.kind} onChange={(e) => change({ kind: e.target.value as OpeningKind })}>
                            {(Object.keys(OPENING_LABELS) as OpeningKind[]).map((kind) => <option key={kind} value={kind}>{OPENING_LABELS[kind]}</option>)}
                          </select>
                        </label>
                        <label>From start, mm<input type="number" step={50} value={opening.offset_mm} onChange={(e) => change({ offset_mm: Math.round(Number(e.target.value)) })} /></label>
                        <label>Width, mm<input type="number" step={50} value={opening.width_mm} onChange={(e) => change({ width_mm: Math.round(Number(e.target.value)) })} /></label>
                        <label>Sill, mm<input type="number" step={50} value={opening.sill_mm ?? 0} onChange={(e) => change({ sill_mm: Math.round(Number(e.target.value)) })} /></label>
                        <label>Height, mm<input type="number" step={50} value={opening.height_mm ?? 0} onChange={(e) => change({ height_mm: Math.round(Number(e.target.value)) })} /></label>
                      </div>
                      <button type="button" onClick={() => updateWall(selection.index, {
                        ...selectedWall, openings: (selectedWall.openings ?? []).filter((_, i) => i !== at),
                      })}>Remove {OPENING_LABELS[opening.kind].toLowerCase()}</button>
                    </li>
                  );
                })}
              </ul>
              <button type="button" className="dcim-wall-remove" onClick={removeSelection}>Delete wall</button>
            </section>
          )}

          {selectedColumn && selection?.kind === "column" && (
            <section aria-label={`Column ${selection.index + 1}`}>
              <h3>Column {selection.index + 1}</h3>
              <div className="dcim-wall-fields">
                {(["x_mm", "y_mm", "width_mm", "depth_mm"] as const).map((key) => (
                  <label key={key}>{{ x_mm: "Centre x", y_mm: "Centre y", width_mm: "Width", depth_mm: "Depth" }[key]}, mm
                    <input type="number" step={50} value={selectedColumn[key]}
                      onChange={(e) => updateColumn(selection.index, { ...selectedColumn, [key]: Math.round(Number(e.target.value)) })} />
                  </label>
                ))}
              </div>
              <button type="button" className="dcim-wall-remove" onClick={removeSelection}>Delete column</button>
            </section>
          )}

          {!selection && sized && <p className="dcim-muted">Select a wall to add doors and windows, a column to size it, or a slot to move it.</p>}

          {problems.length > 0 && (
            <section className="dcim-wall-problems" role="status" aria-label="Problems to fix before saving">
              <h3>To fix before saving <span>{problems.length}</span></h3>
              <ul>{problems.slice(0, 8).map((problem, i) => <li key={i}>{problem.message}</li>)}</ul>
            </section>
          )}
          {warnings.length > 0 && (
            <section className="dcim-wall-warnings" aria-label="Placement warnings">
              <h3>Check <span>{warnings.length}</span></h3>
              <ul>{warnings.slice(0, 8).map((warning, i) => <li key={i}>{warning.message}</li>)}</ul>
            </section>
          )}
        </aside>
      </div>

      <footer className="dcim-bench-footer">
        <div className="dcim-bench-footer-actions">
          <span role="status">{saving.isLoading ? "Saving…" : dirty ? "Unsaved changes" : "No changes"}</span>
          <div className="dcim-layout-row">
            <button type="button" disabled={saving.isLoading} onClick={close}>Cancel</button>
            <button type="button" className="dcim-layout-save" disabled={!dirty || !sized || problems.length > 0 || saving.isLoading} onClick={submit}>
              {saving.isLoading ? "Saving…" : "Save plan"}
            </button>
          </div>
        </div>
        {serverError && <p className="dcim-layout-row" role="alert">{serverError}</p>}
        {confirmClose && (
          <div className="dcim-layout-row" role="alert">
            <span>Discard the unsaved plan changes?</span>
            <button type="button" onClick={() => setConfirmClose(false)}>Keep editing</button>
            <button type="button" onClick={onClose}>Discard</button>
          </div>
        )}
      </footer>
    </dialog>
  );
}
