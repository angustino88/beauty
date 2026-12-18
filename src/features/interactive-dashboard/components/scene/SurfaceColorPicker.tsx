import { SURFACE_COLORS, type SurfaceColorKey } from "../../hooks/useSurfaceColor";

/** Swatches that recolour shelf and bench surfaces so they stand apart from the rack body. */
export function SurfaceColorPicker({ value, onChange }: { value: SurfaceColorKey; onChange: (key: SurfaceColorKey) => void }) {
  return (
    <div className="dcim-surface-colors" role="radiogroup" aria-label="Surface colour">
      <span aria-hidden="true">Surface</span>
      {SURFACE_COLORS.map((option) => (
        <button
          key={option.key}
          type="button"
          role="radio"
          aria-checked={value === option.key}
          aria-label={`${option.label} surface`}
          title={`${option.label} surface`}
          style={{ background: option.color }}
          onClick={() => onChange(option.key)}
        />
      ))}
    </div>
  );
}
