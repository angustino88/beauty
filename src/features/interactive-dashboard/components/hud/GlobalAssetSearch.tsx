import { useEffect, useMemo, useRef, useState } from "react";
import { Box, Cpu, Search, Server, X, Zap } from "lucide-react";
import type { DcimInfrastructureNode } from "../../api/dcimTopologyApi";
import type { StationData } from "../../types";

export interface AssetSearchResult {
  key: string;
  kind: "station" | "rack_item" | "bench_device" | "stored_item" | "node";
  title: string;
  subtitle: string;
  stationId?: number;
  nodeId?: number;
  equipmentId?: number;
  benchId?: number;
}

function buildAssetSearchIndex(
  stations: readonly StationData[],
  nodes: readonly DcimInfrastructureNode[],
): Array<AssetSearchResult & { haystack: string }> {
  const entries: Array<AssetSearchResult & { haystack: string }> = [];
  for (const s of stations) {
    entries.push({
      key: `st-${s.id}`,
      kind: "station",
      title: s.name,
      subtitle: `${s.slotCode ? `Slot ${s.slotCode} · ` : ""}${s.stationType ?? "Station"}${s.capacity?.rack_units ? ` · ${s.capacity.rack_units}U` : ""}`,
      stationId: s.id,
      haystack: `${s.name} ${s.slotCode ?? ""} ${s.stationType ?? ""} ${s.modelKind ?? ""}`.toLowerCase(),
    });
    for (const item of s.rackItems ?? []) {
      entries.push({
        key: `ri-${s.id}-${item.equipment_id}`,
        kind: "rack_item",
        title: item.name || item.sku,
        subtitle: `${item.sku} · ${s.name} U${item.rack_unit}${item.rack_unit_height > 1 ? `–${item.rack_unit + item.rack_unit_height - 1}` : ""} (${item.rack_face || "front"})`,
        stationId: s.id,
        equipmentId: item.equipment_id,
        haystack: `${item.name} ${item.sku} ${item.category ?? ""} ${s.name} ${s.slotCode ?? ""} u${item.rack_unit}`.toLowerCase(),
      });
    }
    for (const eq of s.storedItems ?? []) {
      entries.push({
        key: `si-${s.id}-${eq.id}`,
        kind: "stored_item",
        title: eq.name || eq.sku,
        subtitle: `${eq.sku} · in ${s.name}`,
        stationId: s.id,
        equipmentId: eq.id,
        haystack: `${eq.name} ${eq.sku} ${eq.category?.name ?? ""} ${s.name} ${s.slotCode ?? ""}`.toLowerCase(),
      });
    }
    for (const slot of s.slots ?? []) {
      for (const bench of slot.benches) {
        for (const eq of bench.equipment) {
          entries.push({
            key: `bd-${s.id}-${bench.id}-${eq.id}`,
            kind: "bench_device",
            title: eq.name || eq.sku,
            subtitle: `${eq.sku} · ${bench.name} (${s.name})`,
            stationId: s.id,
            benchId: bench.id,
            equipmentId: eq.id,
            haystack: `${eq.name} ${eq.sku} ${eq.category?.name ?? ""} ${bench.name} ${s.name} ${s.slotCode ?? ""}`.toLowerCase(),
          });
        }
      }
    }
  }
  for (const n of nodes) {
    entries.push({
      key: `nd-${n.id}`,
      kind: "node",
      title: n.name,
      subtitle: `${n.code ? `${n.code} · ` : ""}${n.kind.label} · ${n.power_feed.label}`,
      nodeId: n.id,
      haystack: `${n.name} ${n.code} ${n.kind.label} ${n.kind.value} ${n.power_feed.label}`.toLowerCase(),
    });
  }
  return entries;
}

export function GlobalAssetSearch({
  open,
  onClose,
  stations,
  nodes,
  onPick,
  onHighlightStations,
}: {
  open: boolean;
  onClose: () => void;
  stations: readonly StationData[];
  nodes: readonly DcimInfrastructureNode[];
  onPick: (result: AssetSearchResult) => void;
  onHighlightStations: (ids: ReadonlySet<number> | null) => void;
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const index = useMemo(() => buildAssetSearchIndex(stations, nodes), [stations, nodes]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0);
    } else {
      onHighlightStations(null);
    }
  }, [open, onHighlightStations]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return index.slice(0, 12);
    const terms = q.split(/\s+/);
    return index.filter((entry) => terms.every((t) => entry.haystack.includes(t))).slice(0, 20);
  }, [index, query]);

  useEffect(() => {
    if (!open) return;
    if (!query.trim()) {
      onHighlightStations(null);
      return;
    }
    const ids = new Set<number>();
    for (const m of matches) {
      if (m.stationId != null) ids.add(m.stationId);
    }
    onHighlightStations(ids);
  }, [open, query, matches, onHighlightStations]);

  if (!open) return null;

  return (
    <div
      className="dcim-global-search-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Global asset and device search"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dcim-global-search">
        <div className="dcim-global-search-head">
          <Search size={15} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "Enter" && matches[0]) {
                onPick(matches[0]);
                onClose();
              }
            }}
            placeholder="Search racks, slots, devices, SKUs, categories, UPS, PDU, CRAC…"
            aria-label="Search room assets"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear search">
              <X size={14} />
            </button>
          )}
          <button type="button" onClick={onClose} aria-label="Close search">
            Esc
          </button>
        </div>
        <ul className="dcim-global-search-list" role="listbox">
          {matches.length === 0 ? (
            <li className="dcim-global-search-empty">No matching stations, devices, or facility nodes.</li>
          ) : (
            matches.map((m) => (
              <li key={m.key}>
                <button
                  type="button"
                  onClick={() => {
                    onPick(m);
                    onClose();
                  }}
                >
                  {m.kind === "station" ? (
                    <Server size={14} />
                  ) : m.kind === "rack_item" ? (
                    <Cpu size={14} />
                  ) : m.kind === "bench_device" || m.kind === "stored_item" ? (
                    <Box size={14} />
                  ) : (
                    <Zap size={14} />
                  )}
                  <span>
                    <strong>{m.title}</strong>
                    <small>{m.subtitle}</small>
                  </span>
                  <em>{m.kind === "rack_item" ? "Open rack" : m.kind === "bench_device" ? "Open bench" : "Focus"}</em>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
