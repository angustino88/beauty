import type { StationLabelProps } from "../../types";
import { STATUS_COLORS } from "../../utils/stationVisual";

export function StationLabel({
  name,
  temperature,
  humidity,
  powerUsage,
  status,
  pinned,
  onTogglePin,
  failoverState,
  simulatedDeltaC = 0,
  rackUnits,
  planRank,
  passive = false,
}: StationLabelProps) {
  const showSimTag = failoverState === "blackout" || failoverState === "failover" || simulatedDeltaC > 0.2;
  return (
    <button
      className="dcim-station-label"
      onClick={(event) => {
        event.stopPropagation();
        onTogglePin();
      }}
      aria-pressed={pinned}
      title={`${name}: ${status === "unknown" ? "Telemetry incomplete" : status}. Click to pin details.`}
      style={{ borderLeftColor: STATUS_COLORS[status], pointerEvents: passive ? "none" : undefined }}
    >
      <strong>
        {planRank ? <span className="dcim-label-rank">#{planRank} fit</span> : null}
        {name}
      </strong>
      {showSimTag && (
        <span className={`dcim-label-sim is-${failoverState === "blackout" ? "critical" : "warning"}`}>
          {failoverState === "blackout"
            ? "BLACKOUT"
            : failoverState === "failover"
              ? "2N FAILOVER"
              : `+${simulatedDeltaC.toFixed(1)} °C SIM`}
        </span>
      )}
      {pinned && (
        <span>
          {rackUnits ? `${rackUnits.used}/${rackUnits.total} U · ` : ""}
          {temperature == null ? "—" : `${temperature.toFixed(1)} °C`} ·{" "}
          {humidity == null ? "—" : `${humidity.toFixed(0)} %`} ·{" "}
          {powerUsage == null ? "—" : `${powerUsage.toFixed(1)} kW`}
        </span>
      )}
    </button>
  );
}
