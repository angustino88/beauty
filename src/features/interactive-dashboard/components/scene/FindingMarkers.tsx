import { SceneHtml } from "./SceneHtml";
import { memo } from "react";
import type { PlacementSeverity, RoomPlacementReview } from "../../api/placementReviewApi";
import type { StationData } from "../../types";
import { SCENE_FLOOR_Y } from "../../utils/dcimSimulation";
import { useSceneLabel } from "../../hooks/useSceneLabel";
import { LABEL_PRIORITY, labelSize } from "../../utils/labelLayout";
import { SEVERITY_COLOR, findingLabel, sortFindings, worstSeverity } from "../../utils/placementReview";

/**
 * Placement-review findings drawn above the station they concern (errors and warnings only). The marker is a
 * button: it selects the station, whose sidebar shows the full placement review.
 */
export const FindingMarkers = memo(function FindingMarkers({
  review,
  stations,
  onSelect,
}: {
  review: RoomPlacementReview | undefined;
  stations: readonly StationData[];
  onSelect: (stationId: number) => void;
}) {
  // A review without station entries (an older API or an error body) draws no markers rather than breaking the scene.
  if (!review?.stations?.length) return null;
  const byId = new Map(stations.map((station) => [station.id, station]));
  return (
    <group name="dcim-finding-markers">
      {review.stations.map((entry) => {
        const station = byId.get(entry.station_id);
        const worst = worstSeverity(entry.findings);
        if (!station?.position || worst === "ok") return null;
        const findings = sortFindings(entry.findings).filter((finding) => finding.severity.value !== "info");
        const height = station.dimensions[1];
        return (
          <FindingMarker
            key={entry.station_id}
            id={entry.station_id}
            name={entry.name}
            position={[station.position[0], SCENE_FLOOR_Y + height + 0.55, station.position[2]]}
            findings={findings}
            worst={worst}
            onSelect={onSelect}
          />
        );
      })}
    </group>
  );
});

type Finding = RoomPlacementReview["stations"][number]["findings"][number];

function FindingMarker({
  id,
  name,
  position,
  findings,
  worst,
  onSelect,
}: {
  id: number;
  name: string;
  position: [number, number, number];
  findings: Finding[];
  worst: PlacementSeverity;
  onSelect: (stationId: number) => void;
}) {
  const [first] = findings;
  const text = `${findingLabel(first.code)}${findings.length > 1 ? ` +${findings.length - 1}` : ""}`;
  const shown = useSceneLabel(
    `finding:${id}`,
    position,
    labelSize([`▲ ${text}`], { padX: 26 }),
    worst === "error" ? LABEL_PRIORITY.critical : LABEL_PRIORITY.finding,
  );
  if (!shown) return null;
  return (
    <SceneHtml position={position} center zIndexRange={[12, 0]}>
      <button
        type="button"
        className={`dcim-finding-marker is-${worst}`}
        style={{ borderColor: SEVERITY_COLOR[worst] }}
        onClick={() => onSelect(id)}
        title={findings.map((finding) => finding.message).join("\n")}
        aria-label={`${name}: ${findings.length} placement ${findings.length === 1 ? "finding" : "findings"}, ${first.message}`}
      >
        <span aria-hidden="true">{worst === "error" ? "✕" : "▲"}</span>
        {text}
      </button>
    </SceneHtml>
  );
}
