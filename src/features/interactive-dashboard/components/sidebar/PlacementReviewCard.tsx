import { skipToken } from "@reduxjs/toolkit/query";
import { Ruler } from "lucide-react";
import { useGetRoomPlacementReviewQuery } from "../../api/placementReviewApi";
import {
  SEVERITY_COLOR,
  formatClearance,
  sortFindings,
  stationsNeedingAttention,
  worstSeverity,
} from "../../utils/placementReview";

const SEVERITY_LABEL = { error: "Error", warning: "Warning", info: "Note", ok: "OK" } as const;

/**
 * Where each station stands on the floor, checked against data-centre practice: hot/cold aisle orientation
 * (TIA-942), service and electrical working clearance (36 in / NEC 110.26), overlaps and walls. Advisory: the
 * server never blocks a placement on these. Each row shows the station's TIA-606 floor-grid location.
 */
export function PlacementReviewCard({ roomId, onSelect }: { roomId?: number; onSelect: (id: number) => void }) {
  const { data, isError, isFetching } = useGetRoomPlacementReviewQuery(roomId != null ? { roomId } : skipToken);
  if (roomId == null) return null;
  const stations = stationsNeedingAttention(data);
  const summary = data?.summary;

  return (
    <div className="dcim-energy-card dcim-placement-card" aria-label="Floor placement review" aria-busy={isFetching}>
      <div className="dcim-energy-head">
        <Ruler size={13} />
        <span>FLOOR PLACEMENT · TIA-942</span>
        {summary && (
          <em>
            {summary.error_count + summary.warning_count === 0
              ? "All clear"
              : `${summary.error_count} error${summary.error_count === 1 ? "" : "s"} · ${summary.warning_count} warning${summary.warning_count === 1 ? "" : "s"}`}
          </em>
        )}
      </div>
      {isError ? (
        <p className="dcim-energy-empty">The placement review is unavailable right now.</p>
      ) : data && stations.length === 0 ? (
        <p className="dcim-energy-empty">No stations are placed in this room yet.</p>
      ) : data && !data.is_room_measured ? (
        <p className="dcim-energy-empty">Add the room's width and length to check walls and aisles.</p>
      ) : null}
      {stations.length > 0 && (
        <ul className="dcim-placement-list">
          {stations.map((station) => {
            const worst = worstSeverity(station.findings);
            const findings = sortFindings(station.findings);
            return (
              <li key={station.station_id}>
                <button type="button" onClick={() => onSelect(station.station_id)} title={`Select ${station.name}`}>
                  <i style={{ background: SEVERITY_COLOR[worst] }} aria-label={SEVERITY_LABEL[worst]} />
                  <strong>{station.name}</strong>
                  <code>{station.grid_location ?? station.slot_code}</code>
                  <span className="dcim-placement-clear">
                    front {formatClearance(station.front_clearance_mm)}
                    {station.is_rack && <> · rear {formatClearance(station.rear_clearance_mm)}</>}
                  </span>
                </button>
                {findings.length > 0 && (
                  <ul>
                    {findings.map((finding, index) => (
                      <li key={`${finding.code}-${index}`} style={{ color: SEVERITY_COLOR[finding.severity.value] }}>
                        {finding.message}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
