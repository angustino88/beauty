import { memo, Suspense, type ComponentProps } from "react";
import { StationBox } from "./StationBox";
import { normalise, overlayValue, type Overlay } from "../../utils/overlays";
import type { SimulatedStationState } from "../../utils/dcimSimulation";
import type { StationData } from "../../types";

type StationBoxInput = ComponentProps<typeof StationBox>;

interface Props
  extends Pick<
    StationBoxInput,
    | "slots" | "isEditMode" | "isDeleteMode" | "onMove" | "onDelete" | "onDragStateChange" | "onNearestSlotChange"
    | "onSelect" | "onTogglePin" | "showLabels" | "colorMode" | "xrayMode" | "showBeacon"
  > {
  stations: StationData[];
  /** The same stations with the values the overlay shows: live, or those of the replayed hour. */
  readings: StationData[];
  overlay: Overlay;
  domain: [number, number];
  simulated: Record<number, SimulatedStationState>;
  selectedId: number | null;
  pinnedIds: number[];
  tracedIds: ReadonlySet<number>;
  /** Fades every station that is not selected. */
  dimOthers: boolean;
  /** Fades every station outside this set. */
  spotlightIds: ReadonlySet<number> | null;
  matchedIds: ReadonlySet<number> | null;
  planRanks: ReadonlyMap<number, number> | null;
  /** Changes when a cancelled edit puts every station back where it was. */
  resetKey: number;
}

/**
 * The room's stations. Each one gets plain values only, so selecting or hovering a station draws that station again
 * and not the whole hall.
 */
export const StationLayer = memo(function StationLayer({
  stations, readings, overlay, domain, simulated, selectedId, pinnedIds, tracedIds, dimOthers, spotlightIds, matchedIds,
  planRanks, resetKey, ...shared
}: Props) {
  const readingById = new Map(readings.map((station) => [station.id, station]));
  const pinned = new Set(pinnedIds);
  return (
    <Suspense fallback={null}>
      {stations.map((station) => {
        const { id } = station;
        const state = simulated[id];
        // During a What-If cooling failure or 24h replay, show that value.
        const value = (overlay === "temperature" ? state?.simulatedTempC : null)
          ?? overlayValue(readingById.get(id) ?? station, overlay);
        const selected = selectedId === id;
        return (
          <StationBox
            key={`${id}-${resetKey}-${shared.isEditMode ? "edit" : "view"}`}
            {...shared}
            station={station}
            selected={selected}
            pinned={pinned.has(id)}
            overlayLevel={value == null || shared.isEditMode ? null : normalise(value, domain)}
            planRank={planRanks?.get(id) ?? null}
            planMatch={matchedIds ? (matchedIds.has(id) ? "match" : "excluded") : null}
            dimmed={(dimOthers && !selected) || (spotlightIds != null && !spotlightIds.has(id))}
            failoverState={state?.failoverState}
            simulatedDeltaC={state?.deltaTempC}
            traced={tracedIds.has(id)}
          />
        );
      })}
    </Suspense>
  );
});
