import { useId, useState, type FormEvent } from "react";
import { usePermission } from "@/features/auth/hooks/useCan";
import { useUpdateEquipmentSizeMutation } from "@/features/lab-equipment/api/equipmentApi";
import { parseFormApiError } from "@/features/lab-equipment/shared/utils/formApiError";
import {
  dimensionsFromSize, equipmentSizeProblem, MAX_SIZE_MM, MIN_SIZE_MM, sameSize, sizeFromDimensions, sizeRangeProblem, type SizeMm,
} from "@/features/lab-equipment/shared/utils/dimensions";
import { useUpdateStationMutation } from "@/features/spaces/station/api";
import { useLabsEquipmentRetrieveByIdQuery } from "@/shared/api/generated/api";
import type { StationSizeMm } from "../../utils/rackGeometry";

const SIDES = [
  { key: "width", label: "Width" },
  { key: "depth", label: "Depth" },
  { key: "height", label: "Height" },
] as const;

/** Width, depth and height in millimetres. An empty field means "not recorded". */
function SizeForm({ title, size, hints, problemOf, onSave, onClose }: {
  title: string;
  size: SizeMm;
  /** Shown in an empty field: the size drawn until a real one is recorded. */
  hints?: SizeMm;
  problemOf: (size: SizeMm) => string | null;
  onSave: (size: SizeMm) => Promise<unknown>;
  onClose: () => void;
}) {
  const formId = useId();
  const [text, setText] = useState(() => ({
    width: size.width?.toString() ?? "", depth: size.depth?.toString() ?? "", height: size.height?.toString() ?? "",
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const next: SizeMm = {
    width: text.width === "" ? null : Number(text.width),
    depth: text.depth === "" ? null : Number(text.depth),
    height: text.height === "" ? null : Number(text.height),
  };
  const problem = problemOf(next);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (problem || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(next);
      onClose();
    } catch (cause) {
      const parsed = parseFormApiError(cause);
      const reasons = [...(parsed?.nonFieldErrors ?? []), ...Object.values(parsed?.fieldErrors ?? {}).flat()];
      setError(reasons.join(" ") || parsed?.message || "The size could not be saved. Try again.");
      setSaving(false);
    }
  };

  return (
    <form className="dcim-size-form" aria-label={title} onSubmit={(event) => void submit(event)} noValidate>
      <div className="dcim-size-fields">
        {SIDES.map(({ key, label }) => (
          <label key={key} htmlFor={`${formId}-${key}`}>
            {label} (mm)
            <input
              id={`${formId}-${key}`}
              type="number"
              inputMode="decimal"
              step="any"
              min={MIN_SIZE_MM}
              max={MAX_SIZE_MM}
              value={text[key]}
              placeholder={hints?.[key] != null ? `≈ ${Math.round(hints[key])}` : ""}
              onChange={(event) => setText((current) => ({ ...current, [key]: event.target.value }))}
            />
          </label>
        ))}
      </div>
      {(problem ?? error) && <p className="dcim-size-problem" role="alert">{problem ?? error}</p>}
      <div className="dcim-size-actions">
        <button type="submit" disabled={saving || Boolean(problem) || sameSize(next, size)}>
          {saving ? "Saving…" : "Save size"}
        </button>
        <button type="button" disabled={saving} onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}

/** Records the real size of a unit, so it is drawn and placed at that size. Shown to lab operators only. */
export function EquipmentSizeEditor({ equipmentId, name, drawn, disabled = false }: {
  equipmentId: number;
  name: string;
  /** The size it is drawn at now, offered as a hint when none is recorded. */
  drawn?: SizeMm;
  /** Unsaved layout edits would be lost when the layout reloads at the new size. */
  disabled?: boolean;
}) {
  const allowed = usePermission("lab_operations.manage");
  const [open, setOpen] = useState(false);
  const { currentData, isError } = useLabsEquipmentRetrieveByIdQuery({ id: equipmentId }, { skip: !open || !allowed });
  const [updateSize] = useUpdateEquipmentSizeMutation();
  if (!allowed) return null;
  if (!open || disabled) {
    return (
      <button type="button" className="dcim-size-edit" disabled={disabled} onClick={() => setOpen(true)}
        title={disabled ? "Save or discard the layout edits before changing a size" : undefined}>
        Edit real size
      </button>
    );
  }
  if (isError) return <p className="dcim-size-problem" role="alert">The recorded size could not be loaded.</p>;
  if (!currentData) return <p className="dcim-muted" role="status">Loading the recorded size…</p>;
  return (
    <SizeForm
      title={`Real size of ${name}`}
      size={sizeFromDimensions(currentData.data.dimensions)}
      hints={drawn}
      problemOf={equipmentSizeProblem}
      onSave={(size) => updateSize({ id: equipmentId, dimensions: dimensionsFromSize(size) }).unwrap()}
      onClose={() => setOpen(false)}
    />
  );
}

/** Records the real size of a rack, cabinet or table. The server refuses one that hits a wall or another station. */
export function StationSizeEditor({ stationId, name, size }: { stationId: number; name: string; size?: StationSizeMm }) {
  const allowed = usePermission("lab_operations.manage");
  const [open, setOpen] = useState(false);
  const [updateStation] = useUpdateStationMutation();
  if (!allowed) return null;
  if (!open) return <button type="button" className="dcim-size-edit" onClick={() => setOpen(true)}>Edit real size</button>;
  return (
    <SizeForm
      title={`Real size of ${name}`}
      size={{ width: size?.width_mm ?? null, depth: size?.depth_mm ?? null, height: size?.height_mm ?? null }}
      problemOf={(next) => sizeRangeProblem(next)
        ?? (Object.values(next).some((value) => value != null && !Number.isInteger(value)) ? "Use whole millimetres." : null)}
      onSave={(next) => updateStation({
        id: stationId, body: { width_mm: next.width, depth_mm: next.depth, height_mm: next.height },
      }).unwrap()}
      onClose={() => setOpen(false)}
    />
  );
}
