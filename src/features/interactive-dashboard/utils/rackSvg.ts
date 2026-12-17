import type { IDashboardRackItem } from "../../spaces/room/types.ts";

/** A rack elevation drawing (front and rear side by side) as an SVG document, for print or a change request. */

const U_PX = 16;
const BODY_W = 240; // 19-inch mounting width
const CHANNEL_W = 14; // 0U side channel
const GAP = 70;
const MARGIN = 40;
const LABEL_W = 34;

export interface RackSvgInput {
  name: string;
  units: number;
  items: readonly IDashboardRackItem[];
  shelves: readonly { unit: number; height: number; name: string }[];
  /** Shown in the title block, e.g. the room and slot. */
  location?: string;
}

export function escapeXml(text: string) {
  return text.replace(/[<>&"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}

function trim(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function elevation(input: RackSvgInput, face: "front" | "rear", x0: number, y0: number) {
  const height = input.units * U_PX;
  const bodyX = x0 + LABEL_W + CHANNEL_W;
  const parts: string[] = [];
  const yOf = (unit: number, units: number) => y0 + height - (unit - 1 + units) * U_PX;
  parts.push(
    `<text x="${bodyX + BODY_W / 2}" y="${y0 - 12}" class="h">${face === "front" ? "FRONT" : "REAR"}</text>`,
    `<rect x="${x0 + LABEL_W}" y="${y0}" width="${BODY_W + CHANNEL_W * 2}" height="${height}" class="frame"/>`,
  );
  for (let u = 1; u <= input.units; u++) {
    const y = yOf(u, 1);
    parts.push(`<line x1="${bodyX}" x2="${bodyX + BODY_W}" y1="${y + U_PX}" y2="${y + U_PX}" class="u"/>`);
    parts.push(`<text x="${x0 + LABEL_W - 6}" y="${y + U_PX - 4}" class="n">${u}</text>`);
  }
  for (const shelf of input.shelves) {
    const y = yOf(shelf.unit, shelf.height);
    parts.push(
      `<rect x="${bodyX}" y="${y}" width="${BODY_W}" height="${shelf.height * U_PX}" class="shelf"/>`,
      `<text x="${bodyX + 8}" y="${y + U_PX - 4}" class="t">Shelf · ${escapeXml(trim(shelf.name, 30))}</text>`,
    );
  }
  for (const item of input.items) {
    const itemFace = item.rack_face === "rear" ? "rear" : "front";
    const y = yOf(item.rack_unit, item.rack_unit_height);
    const h = item.rack_unit_height * U_PX;
    const name = escapeXml(trim(item.name || item.sku, 30));
    if (item.mount_type === "zero_u") {
      if (itemFace !== face) continue;
      // Seen from the rear, the left channel is on the right of the drawing.
      const left = (item.zero_u_side === "left") === (face === "front");
      const x = left ? x0 + LABEL_W : bodyX + BODY_W;
      parts.push(`<rect x="${x + 1}" y="${y}" width="${CHANNEL_W - 2}" height="${h}" class="zu"><title>${name} (0U)</title></rect>`);
      continue;
    }
    const seen = itemFace === face;
    parts.push(
      `<rect x="${bodyX}" y="${y}" width="${BODY_W}" height="${h}" class="${seen ? "dev" : "behind"}"/>`,
      `<text x="${bodyX + 8}" y="${y + Math.min(h, U_PX) - 4}" class="${seen ? "t" : "tb"}">` +
        `${name}${seen ? "" : ` (${itemFace})`}</text>`,
    );
  }
  return parts.join("\n");
}

export function rackElevationSvg(input: RackSvgInput) {
  const columnW = LABEL_W + BODY_W + CHANNEL_W * 2;
  const width = MARGIN * 2 + columnW * 2 + GAP;
  const top = MARGIN + 50;
  const height = top + input.units * U_PX + MARGIN + 30;
  const title = escapeXml(input.name);
  const subtitle = escapeXml([`${input.units}U`, input.location].filter(Boolean).join(" · "));
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Inter, Arial, sans-serif">
<title>${title} rack elevation</title>
<style>
.frame{fill:#f8fafc;stroke:#0f172a;stroke-width:2}.u{stroke:#cbd5e1;stroke-width:.5}
.n{font-size:9px;fill:#475569;text-anchor:end}.h{font-size:12px;font-weight:700;fill:#0f172a;text-anchor:middle}
.dev{fill:#1e3a5f;stroke:#0f172a}.behind{fill:none;stroke:#64748b;stroke-dasharray:4 3}
.shelf{fill:#e2e8f0;stroke:#64748b}.zu{fill:#f59e0b;stroke:#92400e}
.t{font-size:10px;fill:#f8fafc}.shelf+.t{fill:#0f172a}.tb{font-size:10px;fill:#475569;font-style:italic}
</style>
<text x="${MARGIN}" y="${MARGIN}" font-size="16" font-weight="700" fill="#0f172a">${title}</text>
<text x="${MARGIN}" y="${MARGIN + 18}" font-size="11" fill="#475569">${subtitle}</text>
${elevation(input, "front", MARGIN, top)}
${elevation(input, "rear", MARGIN + columnW + GAP, top)}
<text x="${MARGIN}" y="${height - MARGIN / 2}" font-size="9" fill="#475569">Solid: mounted on this face. Dashed: mounted on the other face. Amber: 0U side channel. Grey: rack shelf.</text>
</svg>
`;
}
