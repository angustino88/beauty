import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Cable, Pencil, Plus, Sparkles, Trash2, Zap } from "lucide-react";
import type {
  CreateDcimLinkPayload,
  CreateDcimNodePayload,
  DcimInfrastructureNode,
  DcimNodeKind,
  DcimTopologyLink,
  PowerFeedBus,
  RoomDcimTopology,
} from "../../api/dcimTopologyApi";
import type { CablePreview, FloorSpec, StationData } from "../../types";
import { displayedPue, isCoolingKind, type DcimSimulationResult } from "../../utils/dcimSimulation";
import { feedRedundancy } from "../../utils/feedRedundancy";
import { buildCableScheduleCsv } from "../../utils/cableScheduleCsv";
import {
  cableEnds,
  cableName,
  cableStatus,
  HIGH_LOAD_RATIO,
  isHighLoad,
  matchesCableFeed,
  searchCables,
  type CableFeedFilter,
} from "../../utils/cableList";
import { POWER_BUSES } from "../../utils/feedPair";
import { confirmAction } from "@/shared/notifications";
import { CableForm } from "./CableForm";
import { FeedPairForm } from "./FeedPairForm";
import { RoomEnergyCard } from "./RoomEnergyCard";

const NODE_KIND_OPTIONS: Array<{ value: DcimNodeKind; label: string }> = [
  { value: "ups", label: "UPS" },
  { value: "pdu", label: "Floor PDU" },
  { value: "busway", label: "Overhead busway" },
  { value: "crac", label: "CRAC cooling" },
  { value: "crah", label: "CRAH cooling" },
  { value: "patch_panel", label: "Core switch / patch" },
  { value: "cable_tray", label: "Overhead cable tray" },
  { value: "in_row_cooler", label: "In-row cooler" },
  { value: "rear_door_hx", label: "Rear-door heat exchanger" },
  { value: "fire_panel", label: "Fire alarm / suppression panel" },
  { value: "leak_sensor", label: "Leak detection sensor" },
];

const NO_NODES: DcimInfrastructureNode[] = [];
const NO_LINKS: DcimTopologyLink[] = [];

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
  onUpdateLink,
  onDeleteLink,
  selectedLinkId = null,
  onSelectLink,
  onCablePreview,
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
  /** Resolves to whether the cable was saved. */
  onCreateLink?: (body: CreateDcimLinkPayload) => Promise<boolean>;
  onUpdateLink?: (linkId: number, body: Partial<CreateDcimLinkPayload>) => Promise<boolean>;
  onDeleteLink?: (linkId: number) => Promise<void>;
  selectedLinkId?: number | null;
  onSelectLink?: (linkId: number | null) => void;
  onCablePreview?: (preview: CablePreview | null) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [showAddNode, setShowAddNode] = useState(false);
  // One cable form at a time: the 3D view previews the route of the open one.
  const [openForm, setOpenForm] = useState<"add" | "feeds" | { editId: number } | null>(null);
  const [search, setSearch] = useState("");
  const [feedFilter, setFeedFilter] = useState<CableFeedFilter>("all");
  const [onlyHighLoad, setOnlyHighLoad] = useState(false);
  const selectedRow = useRef<HTMLDivElement>(null);

  // Add node form
  const [code, setCode] = useState("PDU-C1");
  const [name, setName] = useState("Aux Floor PDU");
  const [kind, setKind] = useState<DcimNodeKind>("pdu");
  const [feed, setFeed] = useState<PowerFeedBus>("feed_a");
  const [ratedKw, setRatedKw] = useState("30");

  const nodes = topology?.nodes ?? NO_NODES;
  const feeds = useMemo(
    () =>
      feedRedundancy(
        stations.map((station) => station.id),
        simulation?.stationsById,
      ),
    [stations, simulation?.stationsById],
  );
  const stationName = (id: number) => stations.find((station) => station.id === id)?.name ?? `#${id}`;
  const links = topology?.links ?? NO_LINKS;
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

  const confirmRebuild = () =>
    confirmAction({
      title: "Rebuild the 2N topology?",
      description: `This deletes everything in this room's topology (facility nodes: ${nodes.length}, cables: ${links.length}, containment zones: ${topology?.containment_zones.length ?? 0}), then creates the standard setup again. Your own changes are lost.`,
      confirmText: "Delete and rebuild",
      variant: "danger",
      onConfirm: () => runBootstrap(true),
    });

  const confirmDeleteNode = (node: DcimInfrastructureNode) => {
    const cables = links.filter((l) => l.source_node_id === node.id || l.target_node_id === node.id).length;
    confirmAction({
      title: `Delete ${node.code}?`,
      description: cables
        ? `${cables} cable${cables === 1 ? "" : "s"} connected to it will be deleted too.`
        : "No cables are connected to it.",
      confirmText: "Delete",
      variant: "danger",
      onConfirm: () => onDeleteNode?.(node.id),
    });
  };

  const confirmDeleteLink = (link: DcimTopologyLink) =>
    confirmAction({
      title: `Delete ${link.label || "this cable"}?`,
      description: `${link.link_type.label} cable, ${cableEnds(link, nodes, stations)}.`,
      confirmText: "Delete",
      variant: "danger",
      onConfirm: () => onDeleteLink?.(link.id),
    });

  // A cable picked in the 3D view may be far down the list.
  useEffect(() => {
    if (selectedLinkId != null) selectedRow.current?.scrollIntoView({ block: "nearest" });
  }, [selectedLinkId]);

  const missingFeeds = useMemo(
    () =>
      new Map(
        [...feeds.unfed, ...feeds.single].map((id) => {
          const wired = simulation?.stationsById[id]?.configuredFeeds ?? [];
          return [id, POWER_BUSES.filter((bus) => !wired.includes(bus))] as const;
        }),
      ),
    [feeds, simulation?.stationsById],
  );

  const highLoadCount = links.filter((l) => isHighLoad(simulation?.linksById[l.id])).length;
  const found = useMemo(() => searchCables(links, nodes, stations, search), [links, nodes, stations, search]);
  const isListFiltered = onlyHighLoad && highLoadCount > 0;
  const filteredLinks = links.filter((l) => {
    // The picked cable stays in the list, whatever is searched for.
    if (l.id === selectedLinkId) return true;
    if (isListFiltered && !isHighLoad(simulation?.linksById[l.id])) return false;
    if (!matchesCableFeed(l, feedFilter) || !found.has(l.id)) return false;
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
            <span>IT load</span>
            <strong>{((simulation?.totalItLoadW ?? 0) / 1000).toFixed(1)} kW</strong>
          </div>
          <div>
            <span>Feed A (cyan)</span>
            <strong style={{ color: "#38bdf8" }}>{(feedA / 1000).toFixed(1)} kW</strong>
          </div>
          <div>
            <span>Feed B (amber)</span>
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
            <span>Feed redundancy · 2N</span>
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
          {missingFeeds.size > 0 && canEdit && onCreateLink && openForm !== "feeds" && (
            <button type="button" className="dcim-btn-quiet" onClick={() => setOpenForm("feeds")}>
              <Plus size={12} /> Add missing feeds
            </button>
          )}
        </div>
      )}
      {openForm === "feeds" && canEdit && onCreateLink && (
        <FeedPairForm
          nodes={nodes}
          stations={stations}
          links={links}
          floor={floor}
          missingFeeds={missingFeeds}
          onCreate={onCreateLink}
          onPreview={onCablePreview}
          onClose={() => setOpenForm(null)}
        />
      )}

      <RoomEnergyCard roomId={roomId} />

      {/* Empty-room one-click 2N topology bootstrap */}
      {nodes.length === 0 ? (
        <div className="dcim-topo-empty">
          <Zap size={20} />
          <strong>No facility power/cable topology yet</strong>
          <p>Scaffold a 2N UPS → PDU → overhead busway power chain, CRAC cooling units, fiber trunks, and containment.</p>
          {canEdit && (
            <button type="button" className="dcim-btn-primary" disabled={busy} onClick={() => void runBootstrap(false)}>
              <Sparkles size={13} />
              {busy ? "Scaffolding…" : "Bootstrap 2N topology"}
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
                <span>{spofIds.length} Single-point-of-failure station{spofIds.length > 1 ? "s" : ""}</span>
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
            <span>Facility nodes ({nodes.length})</span>
            {canEdit && (
              <div className="dcim-subhead-actions">
                <button type="button" onClick={() => setShowAddNode((v) => !v)}>
                  <Plus size={12} /> Node
                </button>
                <button type="button" disabled={busy} onClick={confirmRebuild} title="Rebuild baseline 2N topology">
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
                      title={`Delete ${node.code}`}
                      onClick={() => confirmDeleteNode(node)}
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
              <Cable size={12} /> CIRCUITS & CABLES (
              {filteredLinks.length === links.length ? links.length : `${filteredLinks.length} of ${links.length}`})
            </span>
            <div style={{ display: "flex", gap: 4 }}>
              {links.length > 0 && (
                <button
                  type="button"
                  title="Export full cable & power schedule as CSV"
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
                <button type="button" onClick={() => setOpenForm((v) => (v === "add" ? null : "add"))}>
                  <Plus size={12} /> Link
                </button>
              )}
            </div>
          </div>

          {openForm === "add" && onCreateLink && (
            <CableForm
              nodes={nodes}
              stations={stations}
              floor={floor}
              onSave={(body) => onCreateLink(body as CreateDcimLinkPayload)}
              onPreview={onCablePreview}
              onClose={() => setOpenForm(null)}
            />
          )}

          {links.length > 0 && (
            <div className="dcim-cable-filter">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Label, rack, port…"
                aria-label="Search cables"
              />
              <select
                value={feedFilter}
                onChange={(e) => setFeedFilter(e.target.value as CableFeedFilter)}
                aria-label="Filter cables by feed"
              >
                <option value="all">All feeds</option>
                <option value="feed_a">Feed A</option>
                <option value="feed_b">Feed B</option>
                <option value="dual">Dual A+B</option>
                <option value="none">Unassigned</option>
              </select>
              {highLoadCount > 0 && (
                <button
                  type="button"
                  className="dcim-cable-high"
                  aria-pressed={onlyHighLoad}
                  onClick={() => setOnlyHighLoad((v) => !v)}
                >
                  <AlertTriangle size={12} />
                  {highLoadCount} above {HIGH_LOAD_RATIO * 100}% of rating
                </button>
              )}
            </div>
          )}

          <div className="dcim-topo-list">
            {links.length > 0 && filteredLinks.length === 0 && (
              <p className="dcim-panel-hint">No cable matches these filters.</p>
            )}
            {filteredLinks.map((link) => {
              const sim = simulation?.linksById[link.id];
              const name = cableName(link);
              const status = cableStatus(link, sim);
              const isSelected = link.id === selectedLinkId;
              if (canEdit && onUpdateLink && typeof openForm === "object" && openForm?.editId === link.id) {
                return (
                  <CableForm
                    key={link.id}
                    link={link}
                    nodes={nodes}
                    stations={stations}
                    floor={floor}
                    onSave={(body) => onUpdateLink(link.id, body)}
                    onPreview={onCablePreview}
                    onClose={() => setOpenForm(null)}
                  />
                );
              }
              return (
                <div
                  key={link.id}
                  ref={isSelected ? selectedRow : undefined}
                  className={`dcim-topo-row dcim-cable-row${isSelected ? " is-active" : ""}`}
                >
                  <button
                    type="button"
                    className="dcim-topo-row-main"
                    aria-pressed={isSelected}
                    title={`Show ${name} in the 3D view`}
                    onClick={() => onSelectLink?.(isSelected ? null : link.id)}
                  >
                    <div>
                      <strong>{name}</strong>
                      <small>{cableEnds(link, nodes, stations)}</small>
                      <small>
                        {link.pathway.value} · {sim ? `${sim.lengthM.toFixed(1)} m` : "—"}
                        {link.source_port || link.target_port ? ` · ${link.source_port || "–"} → ${link.target_port || "–"}` : ""}
                      </small>
                    </div>
                    <span className={`dcim-state-chip is-${status.tone}`}>{status.text}</span>
                  </button>
                  {canEdit && onUpdateLink && (
                    <button
                      type="button"
                      className="dcim-row-edit"
                      title={`Edit ${name}`}
                      onClick={() => setOpenForm({ editId: link.id })}
                    >
                      <Pencil size={12} />
                    </button>
                  )}
                  {canEdit && onDeleteLink && (
                    <button
                      type="button"
                      className="dcim-row-del"
                      title={`Delete ${name}`}
                      onClick={() => confirmDeleteLink(link)}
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
