import type { DcimContainmentZone, DcimInfrastructureNode } from "../api/dcimTopologyApi.ts";
import type { FloorSpec, StationData } from "../types.ts";
import { computeRoomRollup } from "./dcimMetrics.ts";
import { roomMmToScene } from "./dcimSimulation.ts";
import { TILE_MM, tileColumnLabel, tileCounts, tileLabelStep, tileRowLabel } from "./floorTiles.ts";

function esc(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export interface FloorplanSvgOptions {
  roomName: string;
  floor: FloorSpec;
  stations: StationData[];
  zones?: DcimContainmentZone[];
  nodes?: DcimInfrastructureNode[];
  tileMm?: number;
  generatedAt?: string;
}

/**
 * Generates a print-ready, to-scale engineering SVG floorplan with TIA-606 tile grid,
 * containment zones, oriented station footprints, facility nodes, north arrow, scale bar,
 * and KPI title block.
 */
export function roomFloorplanSvg({
  roomName,
  floor,
  stations,
  zones = [],
  nodes = [],
  tileMm = TILE_MM,
  generatedAt = new Date().toISOString().slice(0, 10),
}: FloorplanSvgOptions): string {
  const ppm = 64; // 64 px per metre (~1:50 drafting scale feel)
  const pad = 76;
  const titleBlockH = 92;
  const mapW = Math.max(240, Math.round(floor.floorWidth * ppm));
  const mapD = Math.max(200, Math.round(floor.floorDepth * ppm));
  const svgW = mapW + pad * 2;
  const svgH = mapD + pad * 2 + titleBlockH;

  const toX = (sx: number) => pad + (sx + floor.floorWidth / 2) * ppm;
  const toY = (sz: number) => pad + (sz - 0.5 + floor.floorDepth / 2) * ppm;

  const tileSizeMm = tileMm > 0 && Number.isFinite(tileMm) ? tileMm : TILE_MM;
  const tileM = tileSizeMm / 1000;
  const { columns: cols, rows } = tileCounts(floor, tileSizeMm);
  const columnStep = tileLabelStep(cols);
  const rowStep = tileLabelStep(rows);
  const rollup = computeRoomRollup(stations);

  const gridLines: string[] = [];
  for (let c = 0; c <= cols; c++) {
    const x = pad + Math.min(floor.floorWidth, c * tileM) * ppm;
    gridLines.push(`<line x1="${x.toFixed(1)}" y1="${pad}" x2="${x.toFixed(1)}" y2="${pad + mapD}" stroke="#1e293b" stroke-width="0.7" />`);
    if (c < cols && c % columnStep === 0) {
      gridLines.push(`<text x="${(x + tileM * ppm * 0.5).toFixed(1)}" y="${pad - 8}" fill="#64748b" font-size="9" text-anchor="middle">${tileColumnLabel(c)}</text>`);
    }
  }
  for (let r = 0; r <= rows; r++) {
    const y = pad + Math.min(floor.floorDepth, r * tileM) * ppm;
    gridLines.push(`<line x1="${pad}" y1="${y.toFixed(1)}" x2="${pad + mapW}" y2="${y.toFixed(1)}" stroke="#1e293b" stroke-width="0.7" />`);
    if (r < rows && r % rowStep === 0) {
      gridLines.push(`<text x="${pad - 10}" y="${(y + tileM * ppm * 0.5 + 3).toFixed(1)}" fill="#64748b" font-size="9" text-anchor="end">${tileRowLabel(r)}</text>`);
    }
  }

  const zoneEls = zones.map((z) => {
    const pos = roomMmToScene(z.x_mm, z.y_mm, 0, floor);
    const w = (z.width_mm / 1000) * ppm;
    const d = (z.depth_mm / 1000) * ppm;
    const cx = toX(pos[0]);
    const cy = toY(pos[2]);
    const isCold = z.zone_type.value === "cold_aisle";
    const stroke = isCold ? "#38bdf8" : "#fb923c";
    const fill = isCold ? "rgba(14,165,233,0.14)" : "rgba(249,115,22,0.14)";
    return `<g>
      <rect x="${(cx - w / 2).toFixed(1)}" y="${(cy - d / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${d.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-dasharray="${z.is_enclosed ? "" : "5 3"}" stroke-width="1.3" />
      <text x="${cx.toFixed(1)}" y="${(cy + 3).toFixed(1)}" fill="${stroke}" font-size="9" font-weight="600" text-anchor="middle">${esc(z.code)}</text>
    </g>`;
  });

  const nodeEls = nodes.map((n) => {
    const pos = roomMmToScene(n.position_x_mm, n.position_y_mm, n.elevation_mm, floor);
    const w = Math.max(0.2, n.width_mm / 1000) * ppm;
    const d = Math.max(0.2, n.depth_mm / 1000) * ppm;
    const cx = toX(pos[0]);
    const cy = toY(pos[2]);
    const rotDeg = n.orientation_degrees || 0;
    const color = /crac|crah|cool|chiller|cdu/i.test(n.kind.value) ? "#22d3ee" : "#f59e0b";
    return `<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${rotDeg})">
      <rect x="${(-w / 2).toFixed(1)}" y="${(-d / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${d.toFixed(1)}" rx="2" fill="#0f2336" stroke="${color}" stroke-width="1.4" />
      <text x="0" y="3" fill="${color}" font-size="7.5" font-weight="700" text-anchor="middle">${esc(n.code || n.name.slice(0, 8))}</text>
    </g>`;
  });

  const stationEls = stations
    .filter((s) => s.position)
    .map((s) => {
      const cx = toX(s.position![0]);
      const cy = toY(s.position![2]);
      const w = Math.max(0.35, s.dimensions[0]) * ppm;
      const d = Math.max(0.35, s.dimensions[2]) * ppm;
      const rotDeg = -((s.rotation ?? 0) * 180) / Math.PI;
      const isRack = Boolean(s.capacity?.rack_units);
      const fill = isRack ? "#1e3a5f" : "#1f3246";
      const stroke = isRack ? "#7dd3fc" : "#94a3b8";
      return `<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${rotDeg.toFixed(1)})">
        <rect x="${(-w / 2).toFixed(1)}" y="${(-d / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${d.toFixed(1)}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.2" />
        <line x1="${(-w / 2).toFixed(1)}" y1="${(d / 2 - 2).toFixed(1)}" x2="${(w / 2).toFixed(1)}" y2="${(d / 2 - 2).toFixed(1)}" stroke="#38bdf8" stroke-width="2" />
        <text x="0" y="-1" fill="#e2f1fa" font-size="8" font-weight="600" text-anchor="middle">${esc(s.slotCode || s.name.slice(0, 10))}</text>
        <text x="0" y="9" fill="#94a3b8" font-size="6.5" text-anchor="middle">${isRack ? `${s.capacity!.rack_units}U` : esc(s.stationType || "").slice(0, 10)}</text>
      </g>`;
    });

  const scaleM = floor.floorWidth >= 8 ? 2 : 1;
  const tbY = pad + mapD + 22;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif">
  <rect width="${svgW}" height="${svgH}" fill="#07101c" />
  <rect x="${pad}" y="${pad}" width="${mapW}" height="${mapD}" fill="#0b1523" stroke="#38bdf8" stroke-width="2" />
  ${gridLines.join("\n  ")}
  ${zoneEls.join("\n  ")}
  ${nodeEls.join("\n  ")}
  ${stationEls.join("\n  ")}
  <!-- North arrow -->
  <g transform="translate(${svgW - 42}, ${pad + 18})">
    <circle r="15" fill="#0f1d2e" stroke="#475569" stroke-width="1" />
    <path d="M0,-10 L5,7 L0,3 L-5,7 Z" fill="#38bdf8" />
    <text x="0" y="25" fill="#94a3b8" font-size="9" font-weight="700" text-anchor="middle">N</text>
  </g>
  <!-- Title block & KPIs -->
  <rect x="${pad}" y="${tbY}" width="${mapW}" height="62" rx="4" fill="#0d1b2d" stroke="#1e3a54" stroke-width="1.2" />
  <text x="${pad + 16}" y="${tbY + 24}" fill="#f0f9ff" font-size="14" font-weight="700">${esc(roomName)} — Scaled Floorplan</text>
  <text x="${pad + 16}" y="${tbY + 44}" fill="#94a3b8" font-size="10">${floor.floorWidth.toFixed(1)} × ${floor.floorDepth.toFixed(1)} m · Grid ${tileSizeMm} mm · ${rollup.stationCount} stations · ${rollup.rackCount} racks (${rollup.usedRackUnits}/${rollup.totalRackUnits}U) · ${(rollup.totalPowerAllocatedW / 1000).toFixed(1)}/${(rollup.totalPowerCapacityW / 1000).toFixed(1)} kW · ${generatedAt}</text>
  <!-- Scale bar -->
  <g transform="translate(${pad + mapW - scaleM * ppm - 18}, ${tbY + 38})">
    <line x1="0" y1="0" x2="${scaleM * ppm}" y2="0" stroke="#e2f1fa" stroke-width="2" />
    <line x1="0" y1="-5" x2="0" y2="5" stroke="#e2f1fa" stroke-width="1.5" />
    <line x1="${scaleM * ppm}" y1="-5" x2="${scaleM * ppm}" y2="5" stroke="#e2f1fa" stroke-width="1.5" />
    <text x="${(scaleM * ppm) / 2}" y="-7" fill="#cbd5e1" font-size="9" text-anchor="middle">${scaleM} m</text>
  </g>
</svg>`;
}
