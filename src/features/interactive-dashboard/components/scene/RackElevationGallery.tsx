import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Search, Server, X } from "lucide-react";
import type { StationData } from "../../types";
import { categoryColor } from "../../utils/categoryColor";
import { rackElevationSvg } from "../../utils/rackSvg";
import { rackShelves, shelfOccupancy } from "../../utils/rackShelves";
import { feedLoad } from "../../utils/rackPlacement";

/**
 * Side-by-side Front & Rear Multi-Rack Elevation Gallery ("Elevations" view).
 * Displays every rack in the room with U-occupancy, power/load headroom, A/B feed balance,
 * blanking-gap warnings, search filtering, one-click jump to RackInspector, and batch SVG export.
 */
export function RackElevationGallery({
  roomName,
  stations,
  onOpenRack,
  onClose,
}: {
  roomName: string;
  stations: readonly StationData[];
  onOpenRack: (stationId: number, equipmentId?: number | null) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [filter, setFilter] = useState("");
  const [face, setFace] = useState<"both" | "front" | "rear">("both");

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const racks = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return stations
      .filter((s) => Boolean(s.capacity?.rack_units))
      .filter((s) => {
        if (!q) return true;
        if (`${s.name} ${s.slotCode ?? ""}`.toLowerCase().includes(q)) return true;
        return (s.rackItems ?? []).some((i) => `${i.name} ${i.sku} ${i.category ?? ""}`.toLowerCase().includes(q));
      });
  }, [stations, filter]);

  const exportAllSvgs = () => {
    const combined = racks.map((rack) => {
      const units = rack.capacity?.rack_units ?? 42;
      const items = rack.rackItems ?? [];
      const shelves = rackShelves(units, rack.slots, items);
      return rackElevationSvg({
        name: rack.name,
        units,
        items,
        shelves: shelves.map((s) => ({ unit: s.unit, height: s.height, name: s.bench.name })),
        location: rack.slotCode ? `${roomName} · Slot ${rack.slotCode}` : roomName,
      });
    });
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${roomName} Rack Elevations</title><style>body{background:#07101c;color:#e2e8f0;font-family:system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:24px;padding:24px;margin:0}svg{background:#0b1523;border:1px solid #1e3a54;border-radius:8px}</style></head><body>${combined.join("\n")}</body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${roomName.replace(/[^\w.-]+/g, "_")}-rack-elevations.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <dialog ref={ref} className="dcim-gallery-dialog" aria-label={`${roomName} Rack Elevation Gallery`} onCancel={onClose}>
      <header className="dcim-gallery-header">
        <div>
          <small>Multi-rack elevation wall · {racks.length} {racks.length === 1 ? "rack" : "racks"}</small>
          <h2>{roomName} — Elevations</h2>
        </div>
        <div className="dcim-inspector-controls">
          <label className="dcim-gallery-search">
            <Search size={13} />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter rack, slot, or SKU…"
              aria-label="Filter rack elevations"
            />
          </label>
          {(["both", "front", "rear"] as const).map((mode) => (
            <button key={mode} type="button" aria-pressed={face === mode} onClick={() => setFace(mode)}>
              {mode === "both" ? "Front + rear" : mode === "front" ? "Front" : "Rear"}
            </button>
          ))}
          {racks.length > 0 && (
            <button type="button" onClick={exportAllSvgs}>
              <Download size={13} />
              Export all
            </button>
          )}
          <button type="button" autoFocus onClick={onClose}>
            <X size={13} />
            Close
          </button>
        </div>
      </header>

      <div className="dcim-gallery-grid">
        {racks.length === 0 ? (
          <div className="dcim-gallery-empty">
            <Server size={28} />
            <p>No racks match this filter in {roomName}.</p>
          </div>
        ) : (
          racks.map((rack) => {
            const units = rack.capacity?.rack_units ?? 42;
            const items = rack.rackItems ?? [];
            const shelves = rackShelves(units, rack.slots, items);
            const occupied = new Set<number>();
            for (const it of items) {
              if (it.mount_type === "zero_u") continue;
              for (let u = it.rack_unit; u < it.rack_unit + it.rack_unit_height; u++) occupied.add(u);
            }
            for (const sh of shelves) {
              for (let u = sh.unit; u < sh.unit + sh.height; u++) occupied.add(u);
            }
            const usedU = occupied.size;
            const pctU = units > 0 ? Math.round((usedU / units) * 100) : 0;
            const feeds = feedLoad(items, rack.capacity?.power_capacity_w ?? null);
            const shelfOcc = shelfOccupancy(shelves);
            const visibleFaces: Array<"front" | "rear"> = face === "both" ? ["front", "rear"] : [face];
            const blankGapCount = Math.max(0, units - usedU);

            return (
              <article key={rack.id} className="dcim-gallery-card">
                <div className="dcim-gallery-card-head">
                  <div>
                    <strong>{rack.name}</strong>
                    <small>
                      {rack.slotCode ? `Slot ${rack.slotCode} · ` : ""}
                      {units}U · {usedU}U used ({pctU}%)
                    </small>
                  </div>
                  <button type="button" onClick={() => onOpenRack(rack.id)}>
                    3D Rack
                  </button>
                </div>

                <div className="dcim-gallery-metrics">
                  <span>Power: <strong>{Math.round(feeds.perFeedW * 2)} W</strong>{rack.capacity?.power_capacity_w ? ` / ${rack.capacity.power_capacity_w} W` : ""}</span>
                  <span>Load: <strong>{rack.capacity?.load_installed_kg == null ? "—" : `${Math.round(rack.capacity.load_installed_kg)} kg`}</strong></span>
                  {blankGapCount > 0 && <span className="dcim-gallery-gap">{blankGapCount}U unblanked</span>}
                </div>

                <div className="dcim-gallery-faces">
                  {visibleFaces.map((f) => (
                    <div key={f} className="dcim-gallery-face">
                      <small>{f === "front" ? "FRONT" : "REAR"}</small>
                      <div className="dcim-rack-grid" style={{ gridTemplateRows: `repeat(${units}, 1fr)` }}>
                        {Array.from({ length: units }, (_, i) => units - i).map((u) => (
                          <span key={u} className="dcim-rack-u" style={{ gridRow: units - u + 1 }}>
                            {u % 6 === 0 || u === 1 ? u : ""}
                          </span>
                        ))}
                        {shelfOcc
                          .filter((s) => s.rack_face === f)
                          .map((sh) => {
                            const rowStart = units - (sh.rack_unit + sh.rack_unit_height - 1) + 1;
                            return (
                              <div
                                key={`sh-${sh.equipment_id}-${f}`}
                                className="dcim-rack-unit is-shelf"
                                style={{ gridRow: `${rowStart} / span ${sh.rack_unit_height}` }}
                                title={`Shelf: ${sh.name}`}
                              >
                                {sh.name}
                              </div>
                            );
                          })}
                        {items
                          .filter((it) => it.mount_type !== "zero_u" && (it.rack_face || "front").toLowerCase() === f)
                          .map((it) => {
                            const rowStart = units - (it.rack_unit + it.rack_unit_height - 1) + 1;
                            return (
                              <button
                                key={it.equipment_id}
                                type="button"
                                className="dcim-rack-unit"
                                style={{
                                  gridRow: `${rowStart} / span ${it.rack_unit_height}`,
                                  borderLeftColor: categoryColor(it.category),
                                }}
                                title={`U${it.rack_unit} · ${it.name || it.sku}${it.power_draw_w != null ? ` · ${it.power_draw_w} W` : ""}`}
                                onClick={() => onOpenRack(rack.id, it.equipment_id)}
                              >
                                <span>{it.name || it.sku}</span>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            );
          })
        )}
      </div>
    </dialog>
  );
}
