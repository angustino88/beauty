import type { DcimInfrastructureNode, DcimTopologyLink, PowerFeedBus } from '../api/dcimTopologyApi.ts';
import type { StationData } from '../types.ts';
import type { SimulatedLinkState } from './dcimSimulation.ts';

/** From this share of its rating a cable is shown as close to its limit; equipment uses the same share. */
export const HIGH_LOAD_RATIO = 0.8;

/** "PDU-A → Rack A01", for telling cables apart in the list. */
export function cableEnds(
  link: DcimTopologyLink,
  nodes: readonly DcimInfrastructureNode[],
  stations: readonly StationData[],
): string {
  const name = (nodeId: number | null, stationId: number | null) =>
    nodeId != null
      ? (nodes.find((node) => node.id === nodeId)?.code ?? `Node #${nodeId}`)
      : (stations.find((station) => station.id === stationId)?.name ?? `Station #${stationId}`);
  return `${name(link.source_node_id, link.source_station_id)} → ${name(link.target_node_id, link.target_station_id)}`;
}

export const cableName = (link: DcimTopologyLink) => link.label || `${link.link_type.label} #${link.id}`;

/**
 * The ids of the cables a search finds in the name, ends, ports, type and feed. Cables with the exact phrase win, so
 * "rack b" does not list rack A for the "b" in a port name; without any, every word has to occur somewhere.
 */
export function searchCables(
  links: readonly DcimTopologyLink[],
  nodes: readonly DcimInfrastructureNode[],
  stations: readonly StationData[],
  query: string,
): ReadonlySet<number> {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = links.map((link) => ({
    id: link.id,
    text: [
      cableName(link),
      cableEnds(link, nodes, stations),
      link.source_port,
      link.target_port,
      link.link_type.label,
      link.power_feed.label,
    ]
      .join(' | ')
      .toLowerCase(),
  }));
  const phrase = rows.filter((row) => row.text.includes(words.join(' ')));
  const found = phrase.length ? phrase : rows.filter((row) => words.every((word) => row.text.includes(word)));
  return new Set(found.map((row) => row.id));
}

export const isHighLoad = (sim: Pick<SimulatedLinkState, 'utilization'> | undefined) =>
  (sim?.utilization ?? 0) > HIGH_LOAD_RATIO;

/** What the list shows for a cable: a power cable's load against its rating, or a network cable's speed. */
export function cableStatus(
  link: DcimTopologyLink,
  sim: SimulatedLinkState | undefined,
): { text: string; tone: SimulatedLinkState['state'] | 'warning' } {
  const tone = sim?.state === 'active' && isHighLoad(sim) ? 'warning' : (sim?.state ?? 'active');
  if (link.link_type.value !== 'power') {
    return { text: link.bandwidth_gbps ? `${Number(link.bandwidth_gbps)}G` : link.link_type.label, tone };
  }
  const load = ((sim?.loadW ?? 0) / 1000).toFixed(1);
  if (!link.rated_capacity_w) return { text: `${load} kW · no rating`, tone };
  const rating = Number((link.rated_capacity_w / 1000).toFixed(1));
  return { text: `${load} / ${rating} kW · ${Math.round((sim?.utilization ?? 0) * 100)}%`, tone };
}

/** "all" also keeps cables without a feed, such as fiber; "none" is a power cable whose feed is not assigned. */
export type CableFeedFilter = 'all' | PowerFeedBus;

export const matchesCableFeed = (link: DcimTopologyLink, feed: CableFeedFilter) =>
  feed === 'all' || (link.link_type.value === 'power' && link.power_feed.value === feed);
