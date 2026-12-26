import type {
  CablePathway,
  CreateDcimLinkPayload,
  DcimInfrastructureNode,
  DcimNodeKind,
  DcimTopologyLink,
} from '../api/dcimTopologyApi.ts';

export type PowerBus = 'feed_a' | 'feed_b';
export const POWER_BUSES: readonly PowerBus[] = ['feed_a', 'feed_b'];
export const BUS_LETTER: Record<PowerBus, string> = { feed_a: 'A', feed_b: 'B' };

/** Nearest to the rack first: a rack is normally fed from a busway, else a PDU, and rarely straight from a UPS. */
const SOURCE_KINDS: readonly DcimNodeKind[] = ['busway', 'pdu', 'ups'];

/**
 * The equipment that can feed a rack on this bus. What already feeds most racks comes first, so the first one is
 * the likely choice. Equipment of the other bus is left out: both cords would fail together.
 */
export function feedSources(
  bus: PowerBus,
  nodes: readonly DcimInfrastructureNode[],
  links: readonly DcimTopologyLink[],
): DcimInfrastructureNode[] {
  const racksFed = (node: DcimInfrastructureNode) =>
    links.filter((l) => l.link_type.value === 'power' && l.source_node_id === node.id && l.target_station_id != null).length;
  const rank = (node: DcimInfrastructureNode) => SOURCE_KINDS.indexOf(node.kind.value);
  return nodes
    .filter((node) => rank(node) >= 0 && [bus, 'dual', 'none'].includes(node.power_feed.value))
    .map((node) => ({ node, count: racksFed(node) }))
    .sort((a, b) => b.count - a.count || rank(a.node) - rank(b.node) || a.node.code.localeCompare(b.node.code))
    .map(({ node }) => node);
}

export function feedCablePayload(options: {
  bus: PowerBus;
  sourceNodeId: number;
  station: { id: number; name: string };
  pathway: CablePathway;
  ratedW: number | null;
  sourcePort: string;
}): CreateDcimLinkPayload {
  return {
    label: `${BUS_LETTER[options.bus]} → ${options.station.name}`.slice(0, 64),
    link_type: 'power',
    power_feed: options.bus,
    pathway: options.pathway,
    source_node_id: options.sourceNodeId,
    source_station_id: null,
    target_node_id: null,
    target_station_id: options.station.id,
    rated_capacity_w: options.ratedW,
    bandwidth_gbps: null,
    source_port: options.sourcePort.trim(),
    target_port: '',
    waypoints_mm: [],
  };
}
