import { AlertTriangle, Thermometer, Zap, LayoutGrid } from "lucide-react";
import type { StationData } from "../../types";
import { rackSizeMissing } from "../../utils/rackShelves";
import { STATUS_COLORS, TYPE_COLORS, TYPE_LABELS } from "../../utils/stationVisual";

const STATUS_TEXT = { ok: "Healthy", warning: "Warning", critical: "Critical", unknown: "No data" } as const;

export function StationCard({
  station,
  selected,
  onSelect,
}: {
  station: StationData;
  selected?: boolean;
  onSelect?: () => void;
}) {
  const benches = station.slots?.reduce((total, slot) => total + slot.benches.length, 0) ?? station.benchCount;
  return (
    <button
      className={`dcim-station-card is-${station.status} ${selected ? "is-selected" : ""}`}
      onClick={onSelect}
      aria-pressed={selected}
      style={{ "--status": STATUS_COLORS[station.status] } as React.CSSProperties}
    >
      <span className="dcim-station-card-heading">
        <strong>{station.name}</strong>
        <span className={`dcim-status-pill is-${station.status}`}>
          <i style={{ background: STATUS_COLORS[station.status] }} />
          {STATUS_TEXT[station.status]}
        </span>
      </span>
      <span className="dcim-station-card-sub">
        <span className="dcim-type-dot" style={{ background: TYPE_COLORS[station.modelKind] }} />
        {station.stationType ?? TYPE_LABELS[station.modelKind]}
        <span className="dcim-sep">·</span>
        {station.slotCode ?? "Unplaced"}
      </span>
      {rackSizeMissing(station) ? (
        <span className="dcim-station-card-warning">
          <AlertTriangle size={12} aria-hidden="true" />
          Rack size not set
        </span>
      ) : null}
      <span className="dcim-station-metrics">
        <span title="Temperature">
          <Thermometer size={12} />
          {station.temperature == null ? "—" : `${station.temperature.toFixed(1)} °C`}
        </span>
        <span title="Power draw">
          <Zap size={12} />
          {station.powerUsage == null ? "—" : `${station.powerUsage.toFixed(1)} kW`}
        </span>
        <span title="Benches">
          <LayoutGrid size={12} />
          {benches ?? "—"}
          {station.benchCapacity ? ` / ${station.benchCapacity}` : ""}
        </span>
      </span>
    </button>
  );
}
