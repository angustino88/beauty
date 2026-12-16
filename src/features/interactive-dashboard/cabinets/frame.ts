import * as T from "three";
import { hardwareKit } from "./buildCabinet";
import {
  base,
  floorY,
  mm,
  pitch,
  topY,
  type Plan,
  type Face,
} from "./rackPlan";
import { rig } from "./mechanism";
const metal = "#344459",
  dark = "#101a29",
  silver = "#93a8bc";
const kit = () => hardwareKit(false, metal);

export function repeated(
  parent: T.Object3D,
  name: string,
  size: number[],
  points: number[][],
  color: string,
) {
  if (!points.length) return;
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(...size),
    new T.MeshStandardMaterial({ color }),
    points.length,
  );
  mesh.name = name;
  points.forEach(([x, y, z], i) =>
    mesh.setMatrixAt(i, new T.Matrix4().makeTranslation(x, y, z)),
  );
  parent.add(mesh);
}
export function railFace(p: Plan, face: Face, z: number) {
  const group = new T.Group();
  group.position.z = z;
  group.rotation.y = face === "rear" ? Math.PI : 0;
  const rail = kit(),
    holes: number[][] = [],
    bolts: number[][] = [];
  const h = p.units * pitch;
  const canvas = document.createElement("canvas");
  canvas.width = 48;
  canvas.height = p.units * 80;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#293543";
  ctx.fillRect(0, 0, 48, canvas.height);
  ctx.fillStyle = "white";
  ctx.font = "bold 32px sans-serif";
  ctx.textAlign = "center";
  for (let i = 0; i < p.units; i++) {
    ctx.fillText(String(p.units - i), 24, i * 80 + 51);
    ctx.fillRect(0, i * 80, 48, 2);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  for (const s of [-1, 1]) {
    const x = s * 0.23255;
    rail.box(silver, x + s * 0.006, base + h / 2, 0, 0.033, h, 0.014);
    const label = new T.Mesh(
      new T.PlaneGeometry(0.013, h),
      new T.MeshBasicMaterial({ map }),
    );
    label.name = "U_scale";
    label.position.set(x + s * 0.014, base + h / 2, 0.0075);
    group.add(label);
    for (let u = 1; u <= p.units; u++) {
      for (const offset of [0.00635, 0.022225, 0.0381])
        holes.push([x, floorY(u) + offset, 0.0073]);
      if (u === 1 || u === p.units)
        bolts.push([x, floorY(u) + pitch / 2, 0.009]);
    }
  }
  repeated(group, "Cage_holes", [0.0095, 0.0095, 0.001], holes, dark);
  repeated(group, "Rail_fasteners", [0.008, 0.008, 0.004], bolts, "#dfe8ef");
  group.add(rail.mesh());
  return group;
}

export function makeFrame(p: Plan, xray: boolean) {
  const r = rig(p),
    { root, bind } = r;
  const w = p.widthMm * mm,
    d = p.depthMm * mm,
    h = topY(p);
  const body = kit();
  body.box(dark, 0, 0.071, 0, w, 0.05, d);
  body.box(metal, 0, h - 0.025, 0, w, 0.03, d);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = sx * (w / 2 - 0.018),
        z = sz * (d / 2 - 0.035);
      body.box(metal, x, h / 2 + 0.03, z, 0.034, h - 0.08, 0.045);
      body.add(
        new T.CylinderGeometry(0.012, 0.012, 0.045, 12),
        silver,
        x,
        0.03,
        z,
      );
      body.add(
        new T.CylinderGeometry(0.021, 0.023, 0.01, 16),
        dark,
        x,
        0.005,
        z,
      );
      body.add(
        new T.CylinderGeometry(0.026, 0.026, 0.02, 18).rotateZ(Math.PI / 2),
        dark,
        x - sx * 0.058,
        0.026,
        z,
      );
      if (p.stabiliser)
        body.box(silver, x, 0.032, z + sz * 0.1, 0.028, 0.026, 0.31);
    }
  root.add(
    body.mesh(),
    railFace(p, "front", d / 2 - p.frontMm * mm),
    railFace(p, "rear", -d / 2 + p.rearMm * mm),
  );
  function translucent(
    mesh: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>,
    opacity = 1,
  ) {
    const a = xray ? 0.11 : opacity;
    mesh.material.opacity = a;
    mesh.material.transparent = a < 1;
    mesh.material.depthWrite = a >= 1;
  }
  for (const face of ["front", "rear"] as const) {
    const f = face === "front" ? 1 : -1,
      split = (f === 1 ? p.frontDoor : p.rearDoor) === "split";
    const size = (w - 0.008) / (split ? 2 : 1);
    for (const side of split
      ? [-1, 1]
      : [f === 1 && p.hinge === "right" ? 1 : -1]) {
      const g = new T.Group(),
        b = kit(),
        cx = (-side * size) / 2;
      g.name = "Door_" + face + (side < 0 ? "_left" : "_right");
      g.position.set(side * (w / 2 - 0.004), 0.08, f * (d / 2 + 0.018));
      for (const s of [-1, 1]) {
        b.box(
          metal,
          cx + s * (size / 2 - 0.014),
          (h - 0.08) / 2,
          0,
          0.028,
          h - 0.09,
          0.026,
        );
        b.box(
          metal,
          cx,
          (h - 0.08) / 2 + (s * (h - 0.126)) / 2,
          0,
          size,
          0.036,
          0.026,
        );
        b.box(silver, 0, (h - 0.08) * (0.5 + 0.32 * s), 0, 0.014, 0.095, 0.03);
      }
      const handle = -side * (size - 0.023);
      b.box(dark, handle, h * 0.48, f * 0.024, 0.023, 0.22, 0.032);
      b.box(silver, handle, h * 0.48, f * 0.042, 0.011, 0.15, 0.009);
      b.box(
        p.locked && f === 1 ? "#ff7c3a" : "#5edccd",
        handle,
        h * 0.48 + 0.09,
        f * 0.042,
        0.012,
        0.012,
        0.008,
      );
      const border = b.mesh();
      translucent(border);
      g.add(border);
      const glass = f === 1 && p.frontDoor === "glass";
      const insert = new T.Mesh(
        new T.BoxGeometry(size - 0.053, h - 0.151, 0.005),
        new T.MeshStandardMaterial({ color: glass ? "#68acdc" : dark }),
      );
      insert.position.set(cx, (h - 0.08) / 2, 0);
      translucent(insert, glass ? 0.19 : 0.37);
      g.add(insert);
      if (!glass && !xray) {
        const bars: number[][] = [];
        for (let y = 0.05; y < h - 0.133; y += 0.012)
          bars.push([cx, y, f * 0.004]);
        repeated(g, "Door_vents", [size - 0.058, 0.002, 0.002], bars, metal);
      }
      bind(g, "door." + face, (v) => (g.rotation.y = side * f * v), {
        direction: side * f,
      });
      root.add(g);
    }
  }
  for (const s of [-1, 1]) {
    const panel = new T.Group(),
      shell = kit();
    shell.box("#42546b", 0, h / 2 + 0.028, 0, 0.014, h - 0.115, d - 0.1);
    for (const sign of [-1, 1]) {
      shell.box(dark, s * 0.008, h * 0.74, sign * d * 0.27, 0.01, 0.03, 0.095);
      shell.box(
        silver,
        s * 0.014,
        h * 0.74,
        sign * d * 0.27,
        0.006,
        0.012,
        0.055,
      );
    }
    const mesh = shell.mesh();
    translucent(mesh);
    panel.add(mesh);
    const id = "panel." + (s < 0 ? "left" : "right");
    bind(
      panel,
      id,
      (v) => {
        panel.position.set(
          s * (w / 2 + 0.004 + Math.max(0, v - 0.2) * 0.6),
          Math.min(v, 0.2) * 0.22,
          0,
        );
        panel.visible = v < 0.9999;
      },
      { direction: s, liftM: 0.044, detachAt: 1 },
    );
    root.add(panel);
  }
  const roof = new T.Group(),
    cap = kit();
  roof.position.set(0, h, -d / 2);
  cap.box(metal, 0, 0, d / 2, w, 0.02, d);
  const sheet = cap.mesh();
  translucent(sheet);
  roof.add(sheet);
  const vents: number[][] = [];
  if (!xray)
    for (let i = 0; i < 28; i++) vents.push([0, 0.011, 0.32 + i * 0.015]);
  repeated(roof, "Roof_vents", [w * 0.57, 0.003, 0.007], vents, dark);
  bind(roof, "roof", (v) => (roof.rotation.x = -v), { direction: -1 });
  for (const s of [-1, 1]) {
    const brush = new T.Group(),
      strip = kit();
    brush.position.set(s * w * 0.27, 0.014, 0.1);
    strip.box(dark, 0, 0, 0.05, 0.132, 0.01, 0.1);
    const mat = strip.mesh();
    translucent(mat);
    brush.add(mat);
    brush.name = "Brush_" + s;
    bind(brush, "brush", (v) => (brush.rotation.x = (-v * Math.PI) / 2), {
      direction: -Math.PI / 2,
    });
    roof.add(brush);
  }
  root.add(roof);
  return r;
}
