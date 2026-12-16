import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  mergeGeometries,
  mergeVertices,
} from "three/addons/utils/BufferGeometryUtils.js";
import {
  CABINET_BASE_MM,
  RACK_OPENING_WIDTH_MM,
  RACK_U_M,
  mm,
} from "./dimensions.ts";
import {
  depthOf,
  heightOf,
  unitCount,
  widthOf,
  type Cabinet,
} from "./catalog.ts";
import { panelHardware } from "./hardware.ts";
import { panelMap } from "./panels.ts";
import { printWidth } from "./printSurface.ts";
import {
  NODE_DOOR_FRONT,
  NODE_DOOR_REAR,
  NODE_PANEL_LEFT,
  NODE_PANEL_RIGHT,
  buildCabinetStorageSpec,
} from "./storageSpec.ts";

const steel = "#8595a6";
const rubber = "#121922";
const trim = "#303c49";

export function hardwareKit(high: boolean, accent: string) {
  const parts: T.BufferGeometry[] = [];
  function add(
    shape: T.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
  ) {
    // Weld repeated bevel vertices before assigning colors. Keep normal seams.
    shape.deleteAttribute("uv");
    const geo = shape.index ? shape : mergeVertices(shape, 1e-6);
    geo.translate(x, y, z);
    const rgb = new T.Color(color);
    const colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(geo);
  }
  function box(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    height: number,
    d: number,
    radius = 0,
  ) {
    add(
      radius && high
        ? new RoundedBoxGeometry(w, height, d, 2, radius)
        : new T.BoxGeometry(w, height, d),
      c,
      x,
      y,
      z,
    );
  }
  function cable(color: string, r: number, points: number[][]) {
    const path = new T.CatmullRomCurve3(
      points.map(([x, y, z]) => new T.Vector3(x, y, z)),
    );
    add(
      new T.TubeGeometry(path, high ? 36 : 12, r, high ? 10 : 5),
      color,
      0,
      0,
      0,
    );
  }
  function disc(
    color: string,
    x: number,
    y: number,
    z: number,
    r: number,
    d: number,
  ) {
    add(
      new T.CylinderGeometry(r, r, d, high ? 48 : 16).rotateX(Math.PI / 2),
      color,
      x,
      y,
      z,
    );
  }
  function ring(
    color: string,
    x: number,
    y: number,
    z: number,
    radius: number,
    thickness: number,
  ) {
    add(
      new T.TorusGeometry(radius, thickness, high ? 8 : 5, high ? 48 : 20),
      color,
      x,
      y,
      z,
    );
  }
  function fan(x: number, y: number, r: number, front: number) {
    disc(steel, x, y, front, r, mm(12));
    disc(rubber, x, y, front + mm(8), r * 0.94, mm(9));
    for (let i = 0; i < 9; i++) {
      const blade = new T.CircleGeometry(1, high ? 24 : 8)
        .scale(0.44 * r, 0.15 * r, 1)
        .rotateZ(0.42)
        .translate(0.5 * r, 0, 0)
        .rotateZ((i * Math.PI * 2) / 9);
      add(blade, "#46586a", x, y, front + mm(14));
    }
    disc(trim, x, y, front + mm(14), r * 0.26, mm(15));
    disc(accent, x, y, front + mm(22), r * 0.13, mm(6));
    const rings = high ? (r < 0.06 ? 3 : 6) : 2;
    for (let i = 1; i <= rings; i++) {
      add(
        new T.TorusGeometry(
          r * (0.23 + (0.7 * i) / rings),
          Math.min(mm(2.5), r * 0.024),
          5,
          high ? 48 : 16,
        ),
        steel,
        x,
        y,
        front + mm(26),
      );
    }
    for (const angle of [-0.78, 0.78]) {
      add(
        new T.BoxGeometry(Math.min(mm(8), r * 0.07), r * 2, mm(8)).rotateZ(
          angle,
        ),
        trim,
        x,
        y,
        front + mm(29),
      );
    }
  }

  function mesh() {
    return new T.Mesh(
      mergeGeometries(parts),
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.55,
        metalness: 0.2,
      }),
    );
  }
  return { add, box, disc, cable, fan, ring, mesh };
}

/**
 * Adapt normalized 0.868-wide panel hardware coordinates onto the actual meter-scaled
 * 19-inch faceplate width and front Z plane so decorative hardware stays within cabinet posts.
 */
export function scaledFaceDraw(
  draw: ReturnType<typeof hardwareKit>,
  faceWidthM: number,
  frontZ: number,
) {
  const sx = faceWidthM / 0.868;
  const sz = sx;
  const mapZ = (z: number) => frontZ + (z - frontZ) * sz;
  return {
    box: (
      color: string,
      x: number,
      y: number,
      z: number,
      w: number,
      height: number,
      d: number,
      radius = 0,
    ) =>
      draw.box(color, x * sx, y, mapZ(z), w * sx, height, d * sz, radius * sx),
    disc: (
      color: string,
      x: number,
      y: number,
      z: number,
      r: number,
      d: number,
    ) => draw.disc(color, x * sx, y, mapZ(z), r * sx, d * sz),
    cable: (color: string, r: number, points: number[][]) =>
      draw.cable(
        color,
        r * sx,
        points.map(([px, py, pz]) => [px * sx, py, mapZ(pz)]),
      ),
    fan: (x: number, y: number, r: number, z: number) =>
      draw.fan(x * sx, y, r * sx, mapZ(z)),
    ring: (
      color: string,
      x: number,
      y: number,
      z: number,
      radius: number,
      thickness: number,
    ) => draw.ring(color, x * sx, y, mapZ(z), radius * sx, thickness * sx),
  };
}

/** Build a hinged glazed front service door anchored on the cabinet's left front upright. */
export function buildFrontDoor(model: Cabinet): T.Group {
  const w = widthOf(model);
  const h = heightOf(model);
  const d = depthOf(model);
  const doorW = w - mm(44);
  const doorH = h - mm(100);
  const stileW = mm(32);
  const railH = mm(36);
  const frameD = mm(22);

  const door = new T.Group();
  door.name = NODE_DOOR_FRONT;
  door.position.set(-w / 2 + mm(22), h / 2, d / 2 + mm(14));

  const kit = hardwareKit(false, model.accent);
  const { box, mesh } = kit;
  const midX = doorW / 2;

  box(trim, stileW / 2, 0, 0, stileW, doorH, frameD);
  box(trim, doorW - stileW / 2, 0, 0, stileW, doorH, frameD);
  box(trim, midX, doorH / 2 - railH / 2, 0, doorW - stileW * 2, railH, frameD);
  box(trim, midX, -doorH / 2 + railH / 2, 0, doorW - stileW * 2, railH, frameD);
  for (const x of [stileW, doorW - stileW]) {
    box(steel, x, 0, 0, mm(4), doorH - railH * 2, mm(14));
  }
  for (const y of [-doorH * 0.38, 0, doorH * 0.38]) {
    box(steel, 0, y, 0, mm(22), mm(70), mm(28));
  }
  box(rubber, doorW - mm(16), 0, mm(18), mm(20), mm(180), mm(26));
  box(steel, doorW - mm(16), 0, mm(34), mm(12), mm(120), mm(12));
  box(
    model.accent,
    midX,
    doorH / 2 - railH / 2,
    mm(12),
    Math.min(mm(180), doorW * 0.35),
    mm(8),
    mm(4),
  );

  const pane = new T.Mesh(
    new T.BoxGeometry(doorW - stileW * 2, doorH - railH * 2, mm(5)),
    new T.MeshStandardMaterial({
      color: "#6597bc",
      roughness: 0.24,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    }),
  );
  pane.position.x = midX;
  door.add(mesh(), pane);
  return door;
}

function buildRearDoor(model: Cabinet): T.Group {
  const w = widthOf(model);
  const h = heightOf(model);
  const d = depthOf(model);
  const doorW = w - mm(44);
  const doorH = h - mm(100);
  const stileW = mm(34);
  const frameD = mm(20);

  const door = new T.Group();
  door.name = NODE_DOOR_REAR;
  door.position.set(-w / 2 + mm(22), h / 2, -d / 2 - mm(12));

  const kit = hardwareKit(false, model.accent);
  const { box, mesh } = kit;
  const midX = doorW / 2;

  box(trim, midX, 0, 0, doorW, doorH, frameD);
  box(rubber, midX, 0, -mm(4), doorW - stileW * 2, doorH - mm(90), mm(14));
  for (const y of [-doorH * 0.36, 0, doorH * 0.36]) {
    box(steel, 0, y, 0, mm(20), mm(68), mm(26));
  }
  box(steel, doorW - mm(22), 0, -mm(16), mm(16), mm(150), mm(16));
  door.add(mesh());
  return door;
}

function buildSidePanel(model: Cabinet, side: -1 | 1, high: boolean): T.Group {
  const w = widthOf(model);
  const h = heightOf(model);
  const d = depthOf(model);
  const panel = new T.Group();
  panel.name = side < 0 ? NODE_PANEL_LEFT : NODE_PANEL_RIGHT;
  panel.position.set(side * (w / 2), 0, 0);

  const kit = hardwareKit(high, model.accent);
  const { box, mesh } = kit;
  const sections = h > 1.5 ? 2 : 1;
  const bodyH = h - mm(180);
  const sy = bodyH / sections;
  const panelD = d - mm(120);

  for (let i = 0; i < sections; i++) {
    const y = mm(CABINET_BASE_MM - 10) + sy * (i + 0.5);
    box(model.finish, -side * mm(7), y, 0, mm(14), sy - mm(8), panelD, mm(4));
    for (const end of [-1, 1]) {
      const lip = end * (panelD / 2 - mm(12));
      box(trim, side * mm(2), y, lip, mm(4), sy - mm(26), mm(6));
      if (high) {
        for (const sign of [-1, 1]) {
          const cy = y + sign * (sy / 2 - mm(32));
          const cz = lip - end * mm(12);
          kit.add(
            new T.CylinderGeometry(mm(7), mm(7), mm(5), 20).rotateZ(
              Math.PI / 2,
            ),
            steel,
            side * mm(3),
            cy,
            cz,
          );
        }
      }
    }
    box(
      rubber,
      side * mm(2),
      y + sy / 2 - mm(68),
      0,
      mm(7),
      mm(40),
      mm(110),
      mm(3),
    );
    box(steel, side * mm(5), y + sy / 2 - mm(74), 0, mm(5), mm(8), mm(85));
    for (let j = 0; j < 6; j++) {
      box(
        trim,
        side * mm(2),
        y - sy / 2 + mm(54) + j * mm(16),
        0,
        mm(4),
        mm(8),
        panelD * 0.62,
      );
    }
  }
  box(model.accent, side * mm(3), h - mm(120), 0, mm(4), mm(14), panelD * 0.52);

  panel.add(mesh());
  return panel;
}

// Coordinates are in meters, with feet resting on y = 0 and front facing +Z.
export function buildCabinet(
  model: Cabinet,
  high: boolean,
  hollow = false,
): T.Group {
  const w = widthOf(model);
  const d = depthOf(model);
  const h = heightOf(model);
  const hx = w / 2;
  const hz = d / 2;
  const faceW = mm(RACK_OPENING_WIDTH_MM);
  const { accent, finish } = model;

  const draw = hardwareKit(high, accent);
  const { box, disc, cable } = draw;
  const faceDraw = scaledFaceDraw(draw, faceW, hz);

  // Inner core / backplane
  if (hollow) {
    box(rubber, 0, h / 2, -hz + mm(24), w - mm(50), h - mm(140), mm(30));
  } else {
    box(
      rubber,
      0,
      h / 2 + mm(8),
      0,
      w - mm(28),
      h - mm(110),
      d - mm(24),
      mm(10),
    );
  }

  // Top canopy and bottom plinth
  box(finish, 0, h - mm(28), 0, w, mm(56), d, mm(8));
  box(trim, 0, mm(66), 0, w, mm(68), d, mm(6));
  box(rubber, 0, h - mm(76), 0, w * 0.68, hollow ? mm(42) : mm(96), d + mm(3));
  box(accent, -w * 0.24, h - mm(64), hz + mm(4), mm(74), mm(12), mm(10));

  // Corner uprights, leveling feet, roof cable entry brushes, and rear PDU rails
  const postW = mm(44);
  const postD = mm(56);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      box(
        finish,
        side * (hx - postW / 2),
        h / 2,
        end * (hz - postD / 2),
        postW,
        h - mm(110),
        postD,
        mm(5),
      );
      box(
        rubber,
        side * (hx - mm(48)),
        mm(16),
        end * (hz - mm(68)),
        mm(62),
        mm(32),
        mm(66),
      );
      box(
        steel,
        side * (hx - mm(48)),
        mm(36),
        end * (hz - mm(68)),
        mm(68),
        mm(14),
        mm(72),
      );
      box(
        steel,
        side * (hx - mm(48)),
        h / 2,
        end * (hz - mm(8)),
        mm(11),
        h - mm(200),
        mm(11),
      );
      box(
        trim,
        side * (hx - mm(42)),
        h + mm(4),
        end * (hz - mm(70)),
        mm(48),
        mm(8),
        mm(72),
        mm(3),
      );
      box(
        rubber,
        side * (hx - mm(42)),
        h + mm(8),
        end * (hz - mm(70)),
        mm(30),
        mm(4),
        mm(52),
      );
    }
    box(rubber, 0, h, side * d * 0.21, w * 0.68, mm(6), d * 0.33);
    for (let i = -8; i <= 8; i++) {
      box(
        trim,
        i * (w * 0.036),
        h + mm(4),
        side * d * 0.21,
        mm(10),
        mm(8),
        d * 0.32,
      );
    }
    // Interior rear vertical power rails
    box(
      trim,
      side * (hx - mm(76)),
      h / 2,
      -hz + mm(44),
      mm(54),
      h - mm(220),
      mm(46),
    );
    for (let y = mm(180); y < h - mm(140); y += mm(96)) {
      box(rubber, side * (hx - mm(76)), y, -hz + mm(20), mm(36), mm(52), mm(8));
      box(steel, side * (hx - mm(76)), y, -hz + mm(15), mm(18), mm(7), mm(6));
    }
  }

  // Front decorative equipment banks for non-hollow presets
  const totalU = unitCount(model);
  let cursor = mm(CABINET_BASE_MM) + totalU * RACK_U_M;
  for (const [kind, count, units] of model.banks) {
    const dy = units * RACK_U_M;
    for (let i = 0; i < count; i++) {
      const top = cursor;
      cursor -= dy;
      const y = top - dy / 2;
      if (hollow) continue;
      box(rubber, 0, top, hz, faceW, mm(4), mm(12));
      panelHardware(kind, y, dy, hz, accent, faceDraw);
      if (kind === "gpu" || kind === "battery") {
        for (const s of [-1, 1])
          faceDraw.box(
            steel,
            0,
            y + s * dy * 0.34,
            hz + 0.018,
            0.688,
            mm(6),
            0.022,
          );
      }
      if (kind === "server") {
        for (const x of [-0.217, -0.03, 0.157])
          faceDraw.box(trim, x, y, hz + 0.015, 0.011, dy - mm(14), 0.018);
      }
      if (kind === "fan") faceDraw.fan(0, y, 0.324, hz + 0.014);
      if (kind === "gpu" || kind === "battery" || kind === "server") {
        for (const s of [-1, 1]) {
          const x = s * 0.389;
          faceDraw.box(steel, x, y, hz + 0.03, 0.031, dy * 0.71, 0.051);
          faceDraw.box(trim, x, y, hz + 0.057, 0.028, dy * 0.56, 0.026);
          faceDraw.box(
            accent,
            x,
            y + dy * 0.25,
            hz + 0.071,
            0.028,
            mm(7),
            0.007,
          );
        }
      }
      if (kind === "disk" && high) {
        for (let j = 0; j < 4; j++) {
          for (let k = 0; k < 4; k++) {
            faceDraw.box(
              accent,
              -0.227 + j * 0.194,
              top - ((k + 0.65) * dy) / 4,
              hz + 0.033,
              0.013,
              mm(8),
              0.013,
            );
          }
        }
      }
      if (kind === "blade") {
        for (let j = 0; j < 12; j++) {
          faceDraw.box(
            steel,
            -0.357 + j * 0.065,
            y - dy * 0.39,
            hz + 0.038,
            0.041,
            mm(10),
            0.041,
          );
        }
      }
      if (kind === "disk" || kind === "blade") {
        const n = kind === "disk" ? 4 : 12;
        for (let j = 1; j <= n; j++) {
          faceDraw.box(
            trim,
            -0.407 + (j * 0.774) / n,
            y,
            hz + 0.018,
            0.018,
            dy - mm(16),
            0.038,
          );
        }
      }
      if (kind === "radiator") {
        for (let j = 0; j < 24; j++) {
          faceDraw.box(
            steel,
            0,
            top - mm(24) - j * ((dy - mm(36)) / 24),
            hz + 0.021,
            0.8,
            mm(10),
            0.052,
          );
        }
      }
      if (kind === "console") {
        faceDraw.box(
          trim,
          0,
          top - dy + mm(8),
          hz + 0.137,
          0.83,
          mm(24),
          0.34,
          0.01,
        );
      }
      if (kind === "fiber" || (kind === "switch" && model.id === "network")) {
        for (let j = 0; j < 6; j++) {
          const x = -0.36 + 0.061 * j;
          for (const end of [x, x + 0.41])
            faceDraw.box(trim, end, y, hz + 0.03, 0.034, mm(16), 0.054);
          faceDraw.cable([accent, "#439bff", "#f6b63d"][j % 3], 0.008, [
            [x, y, hz],
            [x, y, hz + 0.066],
            [x + 0.18, y - mm(48) + mm(6) * j, hz + 0.108],
            [x + 0.41, y, hz + 0.069],
            [x + 0.41, y, hz],
          ]);
        }
      }
      if (kind === "pump") {
        for (const s of [-1, 1]) {
          faceDraw.disc(steel, s * 0.22, y, hz, 0.089, 0.12);
          faceDraw.disc(
            s === 1 ? "#df623f" : accent,
            s * 0.22,
            y,
            hz + 0.069,
            0.063,
            0.027,
          );
          if (i === 0) {
            faceDraw.cable(rubber, 0.042, [
              [s * 0.22, y, hz + 0.08],
              [s * 0.22, y - mm(42), hz + 0.18],
              [s * 0.22, y - dy + mm(42), hz + 0.18],
              [s * 0.22, y - dy, hz + 0.08],
            ]);
          }
        }
      }
    }
  }

  // Rear service headers inside the rear cavity (behind door_rear)
  const rear = -hz + mm(36);
  for (const side of [-1, 1]) {
    const lineColor = side === 1 ? "#ed6745" : "#378bf0";
    if (model.family === "Cooling") {
      const x = side * mm(120);
      box(steel, x, h / 2, rear, mm(36), h - mm(280), mm(44));
      box(lineColor, x, h / 2, rear - mm(24), mm(12), h - mm(300), mm(6));
      for (const y of [mm(220), h - mm(220)]) {
        disc(trim, x, y, rear - mm(18), mm(40), mm(34));
        disc(lineColor, x, y, rear - mm(38), mm(28), mm(16));
      }
    } else if (model.family === "Power") {
      box("#bb784a", side * mm(98), h / 2, rear, mm(32), h - mm(320), mm(14));
      for (let y = mm(220); y < h - mm(180); y += mm(160)) {
        box(rubber, side * mm(98), y, rear - mm(10), mm(58), mm(32), mm(12));
        disc(steel, side * mm(98), y, rear - mm(18), mm(9), mm(10));
      }
    } else {
      const count = model.family === "Network" ? 4 : 2;
      for (let i = 0; i < count; i++) {
        const x = side * (mm(34) + i * mm(28));
        const trunk = side * (hx - mm(110) - i * mm(14));
        const y = h - mm(170) - i * mm(36);
        const end = mm(170) + i * mm(28);
        const color =
          model.family === "Network"
            ? [accent, "#e7b745", "#5c96d6"][i % 3]
            : i === 0
              ? accent
              : rubber;
        cable(color, mm(5), [
          [x, y, rear],
          [trunk, y - mm(90), rear - mm(20)],
          [trunk, h * 0.5, rear - mm(22)],
          [trunk, end + mm(90), rear - mm(20)],
          [x, end, rear],
        ]);
      }
    }
  }

  const group = new T.Group();
  group.name = model.name;
  const shell = draw.mesh();
  shell.name = `${model.id}-hardware`;
  group.add(
    shell,
    buildSidePanel(model, -1, high),
    buildSidePanel(model, 1, high),
    buildRearDoor(model),
  );

  if (hollow) return group;

  const faceHeight = totalU * RACK_U_M;
  const face = new T.Mesh(
    new T.PlaneGeometry(faceW, faceHeight),
    new T.MeshStandardMaterial({
      map: panelMap(model, high ? printWidth.standalone : printWidth.room),
      roughness: 0.6,
    }),
  );
  face.position.set(0, mm(CABINET_BASE_MM) + faceHeight / 2, hz + mm(2));
  face.name = `${model.id}-faceplate`;
  group.add(face, buildFrontDoor(model));
  group.userData.storageSpec = buildCabinetStorageSpec(model);
  return group;
}

export function disposeCabinet(group: T.Group): void {
  const seen = new Set<T.BufferGeometry>();
  group.traverse((child) => {
    if (child instanceof T.Mesh && !seen.has(child.geometry)) {
      seen.add(child.geometry);
      child.geometry.dispose();
      const mats = Array.isArray(child.material)
        ? child.material
        : [child.material];
      for (const mat of mats) {
        if ("map" in mat && mat.map instanceof T.Texture) mat.map.dispose();
        mat.dispose();
      }
    }
  });
}
