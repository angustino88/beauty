import { useState } from "react";
import { AlertTriangle, Cable, Plus, Sparkles, Trash2, Zap } from "lucide-react";
import type {
  CablePathway,
  CreateDcimLinkPayload,
  CreateDcimNodePayload,
  DcimLinkType,
  DcimNodeKind,
  PowerFeedBus,
  RoomDcimTopology,
} from "../../api/dcimTopologyApi";
import type { FloorSpec, StationData } from "../../types";
import { displayedPue, isCoolingKind, type DcimSimulationResult } from "../../utils/dcimSimulation";
import { feedRedundancy } from "../../utils/feedRedundancy";
import { buildCableScheduleCsv } from "../../utils/cableScheduleCsv";
import { RoomEnergyCard } from "./RoomEnergyCard";

const NODE_KIND_OPTIONS: Array<{ value: DcimNodeKind; label: string }> = [
  { value: "ups", label: "UPS" },
  { value: "pdu", label: "Floor PDU" },
  { value: "busway", label: "Overhead Busway" },
  { value: "crac", label: "CRAC Cooling" },
  { value: "crah", label: "CRAH Cooling" },
  { value: "patch_panel", label: "Core Switch / Patch" },
  { value: "cable_tray", label: "Overhead Cable Tray" },
  { value: "in_row_cooler", label: "In-row Cooler" },
  { value: "rear_door_hx", label: "Rear-door Heat Exchanger" },
  { value: "fire_panel", label: "Fire Alarm / Suppression Panel" },
  { value: "leak_sensor", label: "Leak Detection Sensor" },
];

export function PowerCablesPanel({
  roomId,
  topology,
  simulation,
  stations,
  floor,
  selectedNodeId,
  canEdit,
  cableFilter,
  onCableFilterChange,
  onSelectNode,
  onSelectStation,
  onBootstrap,
  onCreateNode,
  onDeleteNode,
  onCreateLink,
  onDeleteLink,
}: {
  roomId?: number;
  topology?: RoomDcimTopology | null;
  simulation?: DcimSimulationResult;
  stations: StationData[];
  floor: FloorSpec;
  selectedNodeId?: number | null;
  canEdit: boolean;
  cableFilter: "all" | "power" | "network" | "cooling";
  onCableFilterChange: (next: "all" | "power" | "network" | "cooling") => void;
  onSelectNode: (nodeId: number | null) => void;
  onSelectStation: (stationId: number) => void;
  onBootstrap?: (replace?: boolean) => Promise<void>;
  onCreateNode?: (body: CreateDcimNodePayload) => Promise<void>;
  onDeleteNode?: (nodeId: number) => Promise<void>;
  onCreateLink?: (body: CreateDcimLinkPayload) => Promise<void>;
  onDeleteLink?: (linkId: number) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [showAddNode, setShowAddNode] = useState(false);
  const [showAddLink, setShowAddLink] = useState(false);

  // Add node form
  const [code, setCode] = useState("PDU-C1");
  const [name, setName] = useState("Aux Floor PDU");
  const [kind, setKind] = useState<DcimNodeKind>("pdu");
  const [feed, setFeed] = useState<PowerFeedBus>("feed_a");
  const [ratedKw, setRatedKw] = useState("30");

  // Add link form
  const [linkLabel, setLinkLabel] = useState("");
  const [linkType, setLinkType] = useState<DcimLinkType>("power");
  const [linkFeed, setLinkFeed] = useState<PowerFeedBus>("feed_a");
  const [pathway, setPathway] = useState<CablePathway>("overhead");
  const [srcNodeId, setSrcNodeId] = useState<string>("");
  const [dstTarget, setDstTarget] = useState<string>("");

  const nodes = topology?.nodes ?? [];
  const feeds = feedRedundancy(
    stations.map((station) => station.id),
    simulation?.stationsById,
  );
  const stationName = (id: number) => stations.find((station) => station.id === id)?.name ?? `#${id}`;
  const links = topology?.links ?? [];
  const feedA = simulation?.feedALoadW ?? topology?.power_summary.feed_a_load_w ?? 0;
  const feedB = simulation?.feedBLoadW ?? topology?.power_summary.feed_b_load_w ?? 0;
  const totalBus = feedA + feedB;
  const shareA = totalBus > 0 ? Math.round((feedA / totalBus) * 100) : 50;
  const pue = displayedPue(topology?.power_summary, simulation);
  const estimatedLoads = simulation?.estimatedLoadStationIds.length ?? 0;
  const spofIds = simulation?.spofStationIds ?? topology?.power_summary.spof_station_ids ?? [];

  const runBootstrap = async (replace = false) => {
    if (!onBootstrap) return;
    setBusy(true);
    try {
      await onBootstrap(replace);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateNode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateNode || !code.trim() || !name.trim()) return;
    setBusy(true);
    try {
      const isOverhead = kind === "busway" || kind === "cable_tray";
      const isCooling = isCoolingKind(kind);
      await onCreateNode({
        code: code.trim(),
        name: name.trim(),
        kind,
        power_feed: feed,
        position_x_mm: Math.round(floor.floorWidth * 500),
        position_y_mm: Math.round(floor.floorDepth * 200),
        elevation_mm: isOverhead ? 2600 : 0,
        width_mm: isOverhead ? Math.max(2400, Math.round(floor.floorWidth * 600)) : 900,
        depth_mm: isOverhead ? 300 : 850,
        height_mm: isOverhead ? 150 : 2050,
        rated_power_w: !isCooling && Number(ratedKw) > 0 ? Math.round(Number(ratedKw) * 1000) : null,
        rated_cooling_w: isCooling && Number(ratedKw) > 0 ? Math.round(Number(ratedKw) * 1000) : null,
        is_redundant: true,
      });
      setShowAddNode(false);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateLink || !srcNodeId || !dstTarget) return;
    const isStationTarget = dstTarget.startsWith("station:");
    const targetId = Number(dstTarget.split(":")[1]);
    setBusy(true);
    try {
      await onCreateLink({
        label: linkLabel.trim() || `${linkType.toUpperCase()} circuit`,
        link_type: linkType,
        power_feed: linkType === "power" ? linkFeed : "none",
        pathway,
        source_node_id: Number(srcNodeId),
        target_station_id: isStationTarget ? targetId : null,
        target_node_id: isStationTarget ? null : targetId,
        rated_capacity_w: linkType === "power" ? 12000 : null,
        bandwidth_gbps: linkType === "fiber" ? "100.00" : linkType === "copper" ? "10.00" : null,
      });
      setLinkLabel("");
      setShowAddLink(false);
    } finally {
      setBusy(false);
    }
  };

  const filteredLinks = links.filter((l) => {
    if (cableFilter === "power") return l.link_type.value === "power";
    if (cableFilter === "network") return l.link_type.value === "fiber" || l.link_type.value === "copper";
    if (cableFilter === "cooling") return l.link_type.value === "cooling";
    return true;
  });

  return (
    <div className="dcim-planner">
      {/* Power Chain Rollup & A/B Bus Balance */}
      <div className="dcim-rollup-card">
        <div className="dcim-rollup-grid">
          <div>
            <span>PUE</span>
            <strong>
              {pue != null ? pue.value.toFixed(2) : "—"}
              {pue && (
                <em className="dcim-pue-basis" data-basis={pue.basis}>
                  {pue.basis}
                </em>
              )}
            </strong>
          </div>
          <div>
            <span>IT LOAD</span>
            <strong>{((simulation?.totalItLoadW ?? 0) / 1000).toFixed(1)} kW</strong>
          </div>
          <div>
            <span>FEED A (CYAN)</span>
            <strong style={{ color: "#38bdf8" }}>{(feedA / 1000).toFixed(1)} kW</strong>
          </div>
          <div>
            <span>FEED B (AMBER)</span>
            <strong style={{ color: "#f59e0b" }}>{(feedB / 1000).toFixed(1)} kW</strong>
          </div>
        </div>
        <div className="dcim-rollup-bar">
          <span>
            2N Bus Split <b>A {shareA}% / B {100 - shareA}%</b>
          </span>
          <span className="dcim-bus-bar" aria-hidden="true">
            <i style={{ width: `${shareA}%`, background: "#38bdf8" }} />
            <i style={{ width: `${100 - shareA}%`, background: "#f59e0b" }} />
          </span>
        </div>
        {estimatedLoads > 0 && (
          <p className="dcim-estimate-note">
            <AlertTriangle size={11} />
            <span>
              {estimatedLoads} of {stations.length} station{stations.length === 1 ? "" : "s"}{" "}
              {estimatedLoads === 1 ? "has" : "have"} no live power reading. Allocated capacity or a default stands
              in, so loads and What-If results are estimates.
            </span>
          </p>
        )}
      </div>

      {nodes.length > 0 && stations.length > 0 && (
        <div className="dcim-energy-card dcim-feed-card" aria-label="Power feed redundancy">
          <div className="dcim-energy-head">
            <Zap size={13} />
            <span>FEED REDUNDANCY · 2N</span>
            <em>
              {feeds.single.length + feeds.unfed.length === 0 ? "All dual-corded" : `${feeds.dual.length} of ${stations.length} dual-corded`}
            </em>
          </div>
          <div className="dcim-feed-counts">
            <span data-tone="ok"><b>{feeds.dual.length}</b> A+B</span>
            <span data-tone={feeds.single.length ? "warn" : "ok"}><b>{feeds.single.length}</b> single feed</span>
            <span data-tone={feeds.unfed.length ? "crit" : "ok"}><b>{feeds.unfed.length}</b> no feed</span>
          </div>
          {feeds.unfed.length > 0 && (
            <p className="dcim-feed-note" data-tone="crit">
              No power circuit in the topology: add an A and a B link from a PDU or busway.
            </p>
          )}
          {feeds.single.length > 0 && (
            <p className="dcim-feed-note" data-tone="warn">
              One bus only: a single point of failure. Add the second feed for 2N.
            </p>
          )}
          {feeds.single.length + feeds.unfed.length > 0 && (
            <div className="dcim-feed-chips">
              {[...feeds.unfed.map((id) => [id, "crit"] as const), ...feeds.single.map((id) => [id, "warn"] as const)].map(
                ([id, tone]) => (
                  <button key={id} type="button" data-tone={tone} onClick={() => onSelectStation(id)}>
                    {stationName(id)}
                  </button>
                ),
              )}
            </div>
          )}
        </div>
      )}

      <RoomEnergyCard roomId={roomId} />

      {/* Empty-room one-click 2N topology bootstrap */}
      {nodes.length === 0 ? (
        <div className="dcim-topo-empty">
          <Zap size={20} />
          <strong>No facility power/cable topology yet</strong>
          <p>Scaffold a 2N UPS → PDU → Overhead Busway power chain, CRAC cooling units, fiber trunks, and containment.</p>
          {canEdit && (
            <button type="button" className="dcim-btn-primary" disabled={busy} onClick={() => void runBootstrap(false)}>
              <Sparkles size={13} />
              {busy ? "Scaffolding…" : "Bootstrap 2N Topology"}
            </button>
          )}
        </div>
      ) : (
        <>
          {/* SPOF Warning Banner */}
          {spofIds.length > 0 && (
            <div className="dcim-spof-card">
              <div className="dcim-spof-head">
                <AlertTriangle size={13} />
                <span>{spofIds.length} Single-Point-of-Failure Station{spofIds.length > 1 ? "s" : ""}</span>
              </div>
              <div className="dcim-spof-chips">
                {spofIds.map((sid) => {
                  const st = stations.find((s) => s.id === sid);
                  return (
                    <button key={sid} type="button" onClick={() => onSelectStation(sid)}>
                      {st?.name ?? `Station #${sid}`}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Cable Type Filter */}
          <div className="dcim-planner-face">
            <span>3D Cable Layer</span>
            <div>
              {(["all", "power", "network", "cooling"] as const).map((f) => (
                <button key={f} aria-pressed={cableFilter === f} onClick={() => onCableFilterChange(f)}>
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Infrastructure Nodes */}
          <div className="dcim-subhead">
            <span>FACILITY NODES ({nodes.length})</span>
            {canEdit && (
              <div className="dcim-subhead-actions">
                <button type="button" onClick={() => setShowAddNode((v) => !v)}>
                  <Plus size={12} /> Node
                </button>
                <button type="button" disabled={busy} onClick={() => void runBootstrap(true)} title="Rebuild baseline 2N topology">
                  <Sparkles size={12} /> Rebuild
                </button>
              </div>
            )}
          </div>

          {showAddNode && (
            <form className="dcim-mini-form" onSubmit={handleCreateNode}>
              <div className="dcim-mini-grid">
                <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code (e.g. PDU-A2)" required />
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" required />
                <select value={kind} onChange={(e) => setKind(e.target.value as DcimNodeKind)}>
                  {NODE_KIND_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                <select value={feed} onChange={(e) => setFeed(e.target.value as PowerFeedBus)}>
                  <option value="feed_a">Feed A</option>
                  <option value="feed_b">Feed B</option>
                  <option value="dual">Dual A+B</option>
                  <option value="none">Unassigned</option>
                </select>
                <input type="number" min={1} value={ratedKw} onChange={(e) => setRatedKw(e.target.value)} placeholder="Rated kW" />
                <button type="submit" disabled={busy} className="dcim-btn-primary">Add</button>
              </div>
            </form>
          )}

          <div className="dcim-topo-list">
            {nodes.map((node) => {
              const sim = simulation?.nodesById[node.id];
              const isSelected = selectedNodeId === node.id;
              return (
                <div key={node.id} className={`dcim-topo-row${isSelected ? " is-active" : ""}`}>
                  <button
                    type="button"
                    className="dcim-topo-row-main"
                    onClick={() => onSelectNode(isSelected ? null : node.id)}
                  >
                    <div>
                      <strong>{node.code}</strong>
                      <small>{node.name} · {node.power_feed.label}</small>
                    </div>
                    <span className={`dcim-state-chip is-${sim?.state ?? "healthy"}`}>
                      {sim?.state === "failed"
                        ? "TRIPPED"
                        : sim?.state === "overloaded"
                          ? `${Math.round((sim.utilization ?? 0) * 100)}%`
                          : sim?.ratedW
                            ? `${(sim.loadW / 1000).toFixed(1)} / ${(sim.ratedW / 1000).toFixed(0)} kW`
                            : node.kind.value.toUpperCase()}
                    </span>
                  </button>
                  {canEdit && onDeleteNode && (
                    <button
                      type="button"
                      className="dcim-row-del"
                      title={`Remove ${node.code}`}
                      onClick={() => void onDeleteNode(node.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Structured Cable & Circuit Schedule */}
          <div className="dcim-subhead">
            <span>
              <Cable size={12} /> CIRCUITS & CABLES ({filteredLinks.length})
            </span>
            <div style={{ display: "flex", gap: 4 }}>
              {links.length > 0 && (
                <button
                  type="button"
                  title="Export full Cable & Power Schedule as CSV"
                  onClick={() => {
                    const csv = buildCableScheduleCsv(
                      roomId ? `Room ${roomId}` : "Room",
                      links,
                      nodes,
                      stations,
                    );
                    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `room-${roomId ?? "dcim"}-cable-schedule.csv`;
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  }}
                >
                  CSV
                </button>
              )}
              {canEdit && nodes.length > 0 && (
                <button type="button" onClick={() => setShowAddLink((v) => !v)}>
                  <Plus size={12} /> Link
                </button>
              )}
            </div>
          </div>

          {showAddLink && (
            <form className="dcim-mini-form" onSubmit={handleCreateLink}>
              <div className="dcim-mini-grid">
                <input value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} placeholder="Circuit / cable label" />
                <select value={linkType} onChange={(e) => setLinkType(e.target.value as DcimLinkType)}>
                  <option value="power">Power</option>
                  <option value="fiber">Fiber</option>
                  <option value="copper">Copper</option>
                  <option value="cooling">Cooling</option>
                </select>
                <select value={srcNodeId} onChange={(e) => setSrcNodeId(e.target.value)} required>
                  <option value="">Source node…</option>
                  {nodes.map((n) => (
                    <option key={n.id} value={n.id}>{n.code} ({n.kind.label})</option>
                  ))}
                </select>
                <select value={dstTarget} onChange={(e) => setDstTarget(e.target.value)} required>
                  <option value="">Target…</option>
                  {stations.map((s) => (
                    <option key={`station:${s.id}`} value={`station:${s.id}`}>Station: {s.name}</option>
                  ))}
                  {nodes.map((n) => (
                    <option key={`node:${n.id}`} value={`node:${n.id}`}>Node: {n.code}</option>
                  ))}
                </select>
                <select value={pathway} onChange={(e) => setPathway(e.target.value as CablePathway)}>
                  <option value="overhead">Overhead tray</option>
                  <option value="underfloor">Underfloor plenum</option>
                  <option value="direct">Direct</option>
                </select>
                {linkType === "power" ? (
                  <select value={linkFeed} onChange={(e) => setLinkFeed(e.target.value as PowerFeedBus)}>
                    <option value="feed_a">Feed A</option>
                    <option value="feed_b">Feed B</option>
                    <option value="dual">Dual</option>
                  </select>
                ) : (
                  <span />
                )}
              </div>
              <button type="submit" disabled={busy} className="dcim-btn-primary" style={{ marginTop: 6, width: "100%" }}>
                Connect Circuit
              </button>
            </form>
          )}

          <div className="dcim-topo-list">
            {filteredLinks.slice(0, 30).map((link) => {
              const sim = simulation?.linksById[link.id];
              return (
                <div key={link.id} className="dcim-topo-row">
                  <div className="dcim-topo-row-main">
                    <div>
                      <strong>{link.label || `${link.link_type.label} #${link.id}`}</strong>
                      <small>
                        {link.pathway.value} · {sim ? `${sim.lengthM.toFixed(1)} m` : "—"}
                        {link.source_port || link.target_port ? ` · ${link.source_port}→${link.target_port}` : ""}
                      </small>
                    </div>
                    <span className={`dcim-state-chip is-${sim?.state ?? "active"}`}>
                      {link.link_type.value === "power" && sim?.loadW
                        ? `${(sim.loadW / 1000).toFixed(1)} kW`
                        : link.bandwidth_gbps
                          ? `${Number(link.bandwidth_gbps)}G`
                          : link.link_type.value}
                    </span>
                  </div>
                  {canEdit && onDeleteLink && (
                    <button
                      type="button"
                      className="dcim-row-del"
                      title="Delete link"
                      onClick={() => void onDeleteLink(link.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
