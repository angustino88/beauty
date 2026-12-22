import { useMemo, useState, type DragEvent } from "react";
import { useLabsEquipmentRetrieveByIdQuery } from "@/shared/api/generated/api";
import { sizeFromDimensions } from "@/features/lab-equipment/shared/utils/dimensions";
import type { IDashboardRackItem, RackMountType } from "../../../spaces/room/types";
import type { EquipmentOptionItem } from "../../api/dcimTopologyApi";
import { checkPlacement, itemPlacement, type PlacementCheck, type RackPlacement, type RackState } from "../../utils/rackPlacement";
import { describeEdit, type RackEdit } from "../../utils/rackEdits";

const MOUNT_TYPES: { value: RackMountType; label: string }[] = [
  { value: "rails", label: "Slide rails" },
  { value: "ears", label: "Ears only" },
  { value: "shelf", label: "On a shelf" },
  { value: "zero_u", label: "0U side channel" },
];

/** What is being placed: a mounted unit (a move) or a candidate (a new mount). */
type Subject = { kind: "item"; item: IDashboardRackItem } | { kind: "candidate"; option: EquipmentOptionItem };

interface Hover {
  unit: number;
  face: "front" | "rear";
  check: PlacementCheck;
}

function numberOrNull(value: string) {
  const parsed = Number(value);
  return value.trim() && Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
}

function subjectId(subject: Subject) {
  return subject.kind === "item" ? subject.item.equipment_id : subject.option.id;
}

function subjectName(subject: Subject) {
  return subject.kind === "item" ? subject.item.name || subject.item.sku : subject.option.name;
}

/**
 * Editing a rack: a form for the unit, mount type, face and units, with the placement checked as you type, and a
 * U-by-U ladder to drag mounted units and candidates onto. The server is asked only for placements that pass.
 */
export function RackEditorPanel({
  rack,
  candidates,
  selectedItem,
  onSelectItem,
  busy,
  lastEdit,
  onPlace,
  onUnmount,
  onUndo,
}: {
  rack: RackState;
  candidates: readonly EquipmentOptionItem[];
  selectedItem: IDashboardRackItem | null;
  onSelectItem: (equipmentId: number | null) => void;
  busy: boolean;
  lastEdit: RackEdit | null;
  onPlace: (subject: { equipmentId: number; name: string; item: IDashboardRackItem | null }, placement: RackPlacement) => void;
  onUnmount: (item: IDashboardRackItem) => void;
  onUndo: () => void;
}) {
  const [candidateId, setCandidateId] = useState<number | null>(null);
  const candidate = candidates.find((option) => option.id === candidateId) ?? null;
  // A chosen candidate wins over the selected mounted unit, so "mount a new unit" is always one step.
  const subject: Subject | null = candidate
    ? { kind: "candidate", option: candidate }
    : selectedItem
      ? { kind: "item", item: selectedItem }
      : null;
  const [form, setForm] = useState<{
    unit: number;
    height: number;
    face: "front" | "rear";
    mountType: RackMountType;
    zeroUSide: "left" | "right" | null;
    depth: string;
    shelfOffset: string;
  }>(() => ({ unit: 1, height: 1, face: "front", mountType: "rails", zeroUSide: null, depth: "", shelfOffset: "" }));
  const [formFor, setFormFor] = useState<string | null>(null);
  const [depthFor, setDepthFor] = useState<number | null>(null);
  // Start from a mounted unit's own placement when it is chosen; a new unit never inherits another unit's depth.
  const subjectKey = subject ? `${subject.kind}:${subjectId(subject)}` : null;
  if (subject?.kind === "candidate" && formFor !== subjectKey) {
    setFormFor(subjectKey);
    setDepthFor(null);
    setForm((current) => ({ ...current, depth: "" }));
  }
  if (subject?.kind === "item" && formFor !== subjectKey) {
    const placed = itemPlacement(subject.item);
    setFormFor(subjectKey);
    setForm({
      unit: placed.unit,
      height: placed.height,
      face: placed.face,
      mountType: placed.mountType,
      zeroUSide: placed.zeroUSide ?? null,
      depth: placed.depthMm ? String(placed.depthMm) : "",
      shelfOffset: placed.shelfOffsetMm != null ? String(placed.shelfOffsetMm) : "",
    });
  }

  // Power and weight of a candidate come from its record; a mounted unit's power is in the rack payload.
  const { data: detail } = useLabsEquipmentRetrieveByIdQuery(
    { id: candidate?.id ?? 0 },
    { skip: !candidate },
  );
  const candidatePower = detail?.data.power_draw_w ?? null;
  const candidateWeight = detail?.data.weight_kg != null ? Number(detail.data.weight_kg) : null;
  // Start a new unit's depth from its recorded size; it can still be changed for this mount.
  const loadedCandidate = candidate && detail?.data.id === candidate.id ? candidate.id : null;
  if (loadedCandidate != null && formFor === subjectKey && depthFor !== loadedCandidate) {
    const recorded = sizeFromDimensions(detail?.data.dimensions).depth;
    setDepthFor(loadedCandidate);
    // A depth typed while the record was loading wins.
    if (recorded != null) setForm((current) => (current.depth ? current : { ...current, depth: String(Math.ceil(recorded)) }));
  }

  const placement: RackPlacement = {
    unit: form.unit,
    height: form.height,
    face: form.face,
    mountType: form.mountType,
    zeroUSide: form.mountType === "zero_u" ? form.zeroUSide : null,
    depthMm: numberOrNull(form.depth),
    shelfOffsetMm: form.mountType === "shelf" ? numberOrNull(form.shelfOffset) : null,
  };
  const unitFor = (thing: Subject) =>
    thing.kind === "item"
      ? { equipmentId: thing.item.equipment_id, name: subjectName(thing), powerW: thing.item.power_draw_w }
      : { equipmentId: null, name: subjectName(thing), powerW: candidatePower, weightKg: candidateWeight };
  const check = subject ? checkPlacement(rack, placement, unitFor(subject)) : null;

  // Drag and drop onto the ladder.
  const [dragged, setDragged] = useState<Subject | null>(null);
  const [hover, setHover] = useState<Hover | null>(null);
  // Why the last drop was refused; it stays after the drag ends until the next drag.
  const [refusal, setRefusal] = useState("");
  const dropPlacement = (thing: Subject, unit: number, face: "front" | "rear"): RackPlacement => {
    const own = thing.kind === "item" ? itemPlacement(thing.item) : null;
    // The row dropped on is the unit's bottom U, as in the form. The ladder holds rack units only, so a 0U choice
    // in the form becomes rails here.
    const mountType = own?.mountType ?? (form.mountType === "zero_u" ? "rails" : form.mountType);
    // The depth in the form belongs to the unit chosen there; a chip dragged past it has not had its own loaded.
    const depthMm = subject && subjectId(subject) === subjectId(thing) ? placement.depthMm : null;
    return { ...(own ?? { ...placement, depthMm }), unit, height: own?.height ?? form.height, face, mountType, zeroUSide: null };
  };
  const onDragOver = (event: DragEvent, unit: number, face: "front" | "rear") => {
    if (!dragged) return;
    event.preventDefault();
    if (hover?.unit === unit && hover.face === face) return;
    setHover({ unit, face, check: checkPlacement(rack, dropPlacement(dragged, unit, face), unitFor(dragged)) });
  };
  const onDrop = (event: DragEvent, unit: number, face: "front" | "rear") => {
    event.preventDefault();
    const thing = dragged;
    setDragged(null);
    if (!thing) return;
    const dropAt = dropPlacement(thing, unit, face);
    const result = checkPlacement(rack, dropAt, unitFor(thing));
    setHover(null);
    if (!result.ok) {
      setRefusal(`U${unit} ${face}: ${result.errors[0]}`);
      return;
    }
    setRefusal("");
    onPlace(
      { equipmentId: subjectId(thing), name: subjectName(thing), item: thing.kind === "item" ? thing.item : null },
      dropAt,
    );
  };

  const occupant = useMemo(() => {
    const map = new Map<string, { label: string; top: boolean; id: number | null }>();
    for (const item of rack.items) {
      if (item.mount_type === "zero_u") continue;
      const face = item.rack_face === "rear" ? "rear" : "front";
      for (let u = item.rack_unit; u < item.rack_unit + item.rack_unit_height; u++) {
        map.set(`${face}:${u}`, {
          label: item.name || item.sku,
          top: u === item.rack_unit + item.rack_unit_height - 1,
          id: item.equipment_id,
        });
      }
    }
    for (const shelf of rack.shelves) {
      for (let u = shelf.unit; u < shelf.unit + shelf.height; u++) {
        for (const face of ["front", "rear"] as const) {
          map.set(`${face}:${u}`, { label: `Shelf · ${shelf.name}`, top: u === shelf.unit + shelf.height - 1, id: null });
        }
      }
    }
    return map;
  }, [rack.items, rack.shelves]);
  const hoverSpan = hover && dragged ? dropPlacement(dragged, hover.unit, hover.face) : null;
  const inHover = (unit: number, face: "front" | "rear") =>
    hoverSpan !== null && hoverSpan.face === face && unit >= hoverSpan.unit && unit < hoverSpan.unit + hoverSpan.height;
  const rows = Array.from({ length: rack.units }, (_, index) => rack.units - index);
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  return (
    <section className="dcim-rack-editor" aria-label="Edit rack">
      <div className="dcim-rack-editor-form">
        <label>
          Unit
          <select
            aria-label="Unit to place"
            value={subjectKey ?? ""}
            onChange={(event) => {
              const [kind, id] = event.target.value.split(":");
              if (kind === "candidate") {
                setCandidateId(Number(id));
              } else {
                setCandidateId(null);
                onSelectItem(kind === "item" ? Number(id) : null);
              }
            }}
          >
            <option value="">Choose a unit…</option>
            <optgroup label="Mounted here (move)">
              {rack.items.map((item) => (
                <option key={item.equipment_id} value={`item:${item.equipment_id}`}>
                  {item.name || item.sku}
                </option>
              ))}
            </optgroup>
            <optgroup label="Not mounted (mount)">
              {candidates.map((option) => (
                <option key={option.id} value={`candidate:${option.id}`}>
                  {option.name}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <label>
          Mount
          <select
            aria-label="Mount type"
            value={form.mountType}
            onChange={(event) => {
              const mountType = event.target.value as RackMountType;
              set({ mountType, zeroUSide: mountType === "zero_u" ? (form.zeroUSide ?? "left") : null });
            }}
          >
            {MOUNT_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        </label>
        {form.mountType === "zero_u" && (
          <label>
            Side
            <select
              aria-label="Side channel"
              value={form.zeroUSide ?? "left"}
              onChange={(event) => set({ zeroUSide: event.target.value as "left" | "right" })}
            >
              <option value="left">Left</option>
              <option value="right">Right</option>
            </select>
          </label>
        )}
        <label>
          Face
          <select aria-label="Face" value={form.face} onChange={(event) => set({ face: event.target.value as "front" | "rear" })}>
            <option value="front">Front</option>
            <option value="rear">Rear</option>
          </select>
        </label>
        <label>
          Bottom U
          <input
            aria-label="Bottom unit"
            type="number"
            min={1}
            max={rack.units}
            value={form.unit}
            onChange={(event) => set({ unit: Math.max(1, Math.min(rack.units, Number(event.target.value) || 1)) })}
          />
        </label>
        <label>
          Height (U)
          <input
            aria-label="Height in units"
            type="number"
            min={1}
            max={rack.units}
            value={form.height}
            onChange={(event) => set({ height: Math.max(1, Math.min(rack.units, Number(event.target.value) || 1)) })}
          />
        </label>
        <label>
          Depth (mm)
          <input
            aria-label="Depth in millimetres"
            type="number"
            min={1}
            max={1500}
            placeholder="unknown"
            value={form.depth}
            onChange={(event) => set({ depth: event.target.value })}
          />
        </label>
        {form.mountType === "shelf" && (
          <label>
            Shelf offset (mm)
            <input
              aria-label="Shelf offset in millimetres"
              type="number"
              min={0}
              max={1500}
              value={form.shelfOffset}
              onChange={(event) => set({ shelfOffset: event.target.value })}
            />
          </label>
        )}
        <div className="dcim-rack-editor-actions">
          <button
            type="button"
            className="is-primary"
            disabled={!subject || !check?.ok || busy}
            onClick={() =>
              subject &&
              onPlace(
                {
                  equipmentId: subjectId(subject),
                  name: subjectName(subject),
                  item: subject.kind === "item" ? subject.item : null,
                },
                placement,
              )
            }
          >
            {subject?.kind === "item" ? `Move to U${form.unit}` : `Mount at U${form.unit}`}
          </button>
          {subject?.kind === "item" && (
            <button type="button" className="is-danger" disabled={busy} onClick={() => onUnmount(subject.item)}>
              Unmount
            </button>
          )}
          <button type="button" disabled={!lastEdit || busy} onClick={onUndo} title={lastEdit ? describeEdit(lastEdit) : undefined}>
            {lastEdit ? `Undo: ${describeEdit(lastEdit)}` : "Undo"}
          </button>
        </div>
        <ul className="dcim-rack-editor-check" role="status" aria-label="Placement check">
          {check?.errors.map((text) => (
            <li key={text} className="is-error">
              {text}
            </li>
          ))}
          {check?.warnings.map((text) => (
            <li key={text} className="is-warning">
              {text}
            </li>
          ))}
          {check?.ok && !check.warnings.length && <li className="is-ok">Fits.</li>}
        </ul>
      </div>

      <div className="dcim-rack-editor-ladder">
        {candidates.length > 0 && (
          <div className="dcim-rack-editor-candidates" aria-label="Units to mount">
            <span>Drag onto a unit:</span>
            {candidates.slice(0, 12).map((option) => (
              <span
                key={option.id}
                className="dcim-rack-chip"
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData("text/plain", option.name);
                  setDragged({ kind: "candidate", option });
                  setRefusal("");
                }}
                onDragEnd={() => {
                  setDragged(null);
                  setHover(null);
                }}
              >
                {option.name}
              </span>
            ))}
          </div>
        )}
        <p className="dcim-rack-editor-drop" role="status" aria-live="polite" data-testid="rack-drop-status">
          {hover
            ? hover.check.ok
              ? `U${hover.unit} ${hover.face}: fits${hover.check.warnings.length ? ` (${hover.check.warnings.join(" ")})` : ""}`
              : `U${hover.unit} ${hover.face}: ${hover.check.errors[0]}`
            : refusal}
        </p>
        <table className="dcim-rack-ladder">
          <thead>
            <tr>
              <th scope="col">U</th>
              <th scope="col">Front</th>
              <th scope="col">Rear</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((unit) => (
              <tr key={unit}>
                <th scope="row">{unit}</th>
                {(["front", "rear"] as const).map((face) => {
                  const taken = occupant.get(`${face}:${unit}`);
                  const hovered = inHover(unit, face);
                  const item = taken?.id != null ? rack.items.find((entry) => entry.equipment_id === taken.id) : undefined;
                  return (
                    <td
                      key={face}
                      className={[
                        taken ? "is-taken" : "",
                        hovered ? (hover?.check.ok ? "is-valid" : "is-invalid") : "",
                        item && item.equipment_id === selectedItem?.equipment_id ? "is-selected" : "",
                      ].join(" ")}
                      data-u={unit}
                      data-face={face}
                      onDragOver={(event) => onDragOver(event, unit, face)}
                      onDragLeave={() => setHover((current) => (current?.unit === unit && current.face === face ? null : current))}
                      onDrop={(event) => onDrop(event, unit, face)}
                    >
                      {item && taken?.top ? (
                        <span
                          className="dcim-rack-chip is-mounted"
                          draggable
                          onDragStart={(event) => {
                            event.dataTransfer.setData("text/plain", item.name || item.sku);
                            setCandidateId(null);
                            onSelectItem(item.equipment_id);
                            setDragged({ kind: "item", item });
                            setRefusal("");
                          }}
                          onDragEnd={() => {
                            setDragged(null);
                            setHover(null);
                          }}
                          onClick={() => {
                            setCandidateId(null);
                            onSelectItem(item.equipment_id);
                          }}
                        >
                          {taken.label}
                        </span>
                      ) : taken?.top ? (
                        <span className="dcim-rack-chip is-shelf">{taken.label}</span>
                      ) : !taken ? (
                        <button
                          type="button"
                          className="dcim-rack-cell"
                          aria-label={`Use U${unit} ${face}`}
                          onClick={() => set({ unit, face })}
                        />
                      ) : null}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
