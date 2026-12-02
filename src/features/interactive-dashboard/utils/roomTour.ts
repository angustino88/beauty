import type { StationData } from "../types";

export type TourStation = StationData & { position: NonNullable<StationData["position"]> };

/** Visit placed stations from the front of the room to the back, left to right in each row. */
export function roomTourStops(stations: StationData[]): TourStation[] {
  return stations
    .filter((station): station is TourStation => station.position !== null)
    .sort((a, b) => b.position[2] - a.position[2] || a.position[0] - b.position[0] || a.id - b.id);
}

/** Frame the station from its front quarter, using the smaller field of view on narrow displays. */
export function tourStationDistance(dimensions: StationData["dimensions"], aspect: number) {
  const verticalHalfFov = 21 * Math.PI / 180;
  const horizontalHalfFov = Math.atan(Math.tan(verticalHalfFov) * Math.max(0.1, aspect));
  const halfFov = Math.min(verticalHalfFov, horizontalHalfFov);
  const radius = Math.hypot(...dimensions) / 2;
  return Math.max(2.3, radius * 1.28 / Math.sin(halfFov));
}
