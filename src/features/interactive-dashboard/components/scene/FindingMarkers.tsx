import { SceneHtml } from "./SceneHtml";
import { memo } from "react";
import type { RoomPlacementReview } from "../../api/placementReviewApi";
import type { StationData } from "../../types";
import { SCENE_FLOOR_Y } from "../../utils/dcimSimulation";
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
        const [first] = findings;
        const height = station.dimensions[1];
        return (
          <SceneHtml
            key={entry.station_id}
            position={[station.position[0], SCENE_FLOOR_Y + height + 0.55, station.position[2]]}
            center
            zIndexRange={[12, 0]}
          >
            <button
              type="button"
              className={`dcim-finding-marker is-${worst}`}
              style={{ borderColor: SEVERITY_COLOR[worst] }}
              onClick={() => onSelect(entry.station_id)}
              title={findings.map((finding) => finding.message).join("\n")}
              aria-label={`${entry.name}: ${findings.length} placement ${findings.length === 1 ? "finding" : "findings"}, ${first.message}`}
            >
              <span aria-hidden="true">{worst === "error" ? "✕" : "▲"}</span>
              {findingLabel(first.code)}
              {findings.length > 1 ? ` +${findings.length - 1}` : ""}
            </button>
          </SceneHtml>
        );
      })}
    </group>
  );
});
