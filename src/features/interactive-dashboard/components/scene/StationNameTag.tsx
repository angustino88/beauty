import { SceneHtml } from "./SceneHtml";
import { StationLabel } from "../hud/StationLabel";
import { useSceneLabel } from "../../hooks/useSceneLabel";
import { LABEL_ALWAYS, LABEL_PRIORITY, labelSize } from "../../utils/labelLayout";
import type { StationStatus } from "../../config/stationThresholds";
import type { StationBoxProps, StationData } from "../../types";

interface Props {
  station: StationData;
  /** The label shows its values, not only its name. */
  open: boolean;
  hovered: boolean;
  status: StationStatus;
  failoverState: StationBoxProps["failoverState"];
  simulatedDeltaC: number;
  planRank: number | null;
  onTogglePin: (id: number) => void;
}

function priorityOf({ open, status, failoverState, planRank }: Props) {
  if (open) return LABEL_ALWAYS;
  if (failoverState === "blackout" || status === "critical") return LABEL_PRIORITY.critical;
  if (planRank) return LABEL_PRIORITY.match;
  return status === "warning" ? LABEL_PRIORITY.warning : LABEL_PRIORITY.plain;
}

/** The label above a station. In a crowded view it gives way to more important ones; pointing at the station shows it. */
export function StationNameTag(props: Props) {
  const { station, open, hovered, status, failoverState, simulatedDeltaC, planRank, onTogglePin } = props;
  const blackout = failoverState === "blackout";
  const height = station.dimensions[1] - 1.1;
  const [x, y, z] = station.position ?? [0, 0, 0];
  const name = planRank ? `#${planRank} fit  ${station.name}` : station.name;
  const lines = [name];
  if (blackout || failoverState === "failover" || simulatedDeltaC > 0.2) lines.push("2N FAILOVER");
  if (open) lines.push("42/42 U · 00.0 °C · 00 % · 00.0 kW");
  const shown = useSceneLabel(`station:${station.id}`, [x, y + height, z], labelSize(lines, { maxWidth: 192 }), priorityOf(props));
  if (!shown && !hovered) return null;
  return (
    <SceneHtml
      key={shown ? "placed" : "hover"}
      position={[0, height, 0]}
      center
      style={{ pointerEvents: "none" }}
      zIndexRange={shown ? [10, 0] : [20, 20]}
    >
      <StationLabel
        name={station.name}
        temperature={station.temperature != null ? station.temperature + simulatedDeltaC : null}
        humidity={station.humidity}
        powerUsage={blackout ? 0 : station.powerUsage}
        status={status}
        pinned={open}
        onTogglePin={() => onTogglePin(station.id)}
        failoverState={failoverState}
        simulatedDeltaC={simulatedDeltaC}
        rackUnits={
          station.capacity?.rack_units
            ? { used: station.capacity.rack_units_used ?? 0, total: station.capacity.rack_units }
            : null
        }
        planRank={planRank}
        passive={!shown}
      />
    </SceneHtml>
  );
}
