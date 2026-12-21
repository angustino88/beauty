import type { DcimInfrastructureNode, DcimTopologyLink } from "../api/dcimTopologyApi.ts";
import type { StationData } from "../types.ts";

/** Escapes a cell for RFC 4180 CSV and prefixes formula-like strings to prevent spreadsheet injection. */
function csvCell(value: unknown): string {
  const raw = value == null ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Exports all DCIM power, fiber, copper, and cooling topology links as a structured CSV schedule
 * suitable for engineering handoff, cable labeling, and circuit audits.
 */
export function buildCableScheduleCsv(
  roomName: string,
  links: readonly DcimTopologyLink[],
  nodes: readonly DcimInfrastructureNode[],
  stations: readonly StationData[],
): string {
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const stationById = new Map(stations.map((s) => [s.id, s]));

  const header = [
    "Room",
    "Link ID",
    "Label",
    "Type",
    "Power Feed",
    "Pathway",
    "Source Type",
    "Source",
    "Source Port",
    "Target Type",
    "Target",
    "Target Port",
    "Rated Capacity (W)",
    "Bandwidth (Gbps)",
  ];

  const resolveEnd = (nodeId: number | null, stationId: number | null) => {
    if (nodeId != null) {
      const n = nodeById.get(nodeId);
      return { type: n?.kind.label ?? "Node", name: n ? `${n.code || n.name} (${n.name})` : `Node #${nodeId}` };
    }
    if (stationId != null) {
      const s = stationById.get(stationId);
      return { type: "Station", name: s ? `${s.slotCode ? `[${s.slotCode}] ` : ""}${s.name}` : `Station #${stationId}` };
    }
    return { type: "Unbound", name: "" };
  };

  const rows = links.map((link) => {
    const src = resolveEnd(link.source_node_id, link.source_station_id);
    const dst = resolveEnd(link.target_node_id, link.target_station_id);
    return [
      roomName,
      link.id,
      link.label,
      link.link_type.label,
      link.power_feed.label,
      link.pathway.label,
      src.type,
      src.name,
      link.source_port ?? "",
      dst.type,
      dst.name,
      link.target_port ?? "",
      link.rated_capacity_w ?? "",
      link.bandwidth_gbps ?? "",
    ].map(csvCell).join(",");
  });

  return [header.map(csvCell).join(","), ...rows].join("\r\n") + "\r\n";
}
