import type { SimulatedStationState } from './dcimSimulation';

export interface FeedRedundancy {
  /** Stations wired to both the A and the B bus (2N). */
  dual: number[];
  /** Stations wired to one bus only: a single point of failure. */
  single: number[];
  /** Stations with no power circuit in the topology. */
  unfed: number[];
}

/**
 * How each placed station is wired, by its configured feeds (not the live What-If state, so a simulated
 * failure does not change the classification). Station ids keep the order of `stationIds`.
 */
export function feedRedundancy(
  stationIds: number[],
  stationsById: Record<number, Pick<SimulatedStationState, 'configuredFeeds'>> | undefined,
): FeedRedundancy {
  const result: FeedRedundancy = { dual: [], single: [], unfed: [] };
  for (const id of stationIds) {
    const feeds = stationsById?.[id]?.configuredFeeds ?? [];
    if (feeds.length >= 2) result.dual.push(id);
    else if (feeds.length === 1) result.single.push(id);
    else result.unfed.push(id);
  }
  return result;
}
