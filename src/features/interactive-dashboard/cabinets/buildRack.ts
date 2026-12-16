import * as T from "three";
import {
  buildCabinet,
  buildFrontDoor,
  hardwareKit,
  scaledFaceDraw,
} from "./buildCabinet.ts";
import { buildLabDevice } from "./buildLabDevice.ts";
import { depthOf, unitCount, type Cabinet } from "./catalog.ts";
import {
  CABINET_BASE_MM,
  DOOR_FRONT_OPEN_DEG,
  RACK_CHASSIS_WIDTH_MM,
  RACK_FRONT_SETBACK_MM,
  RACK_OPENING_WIDTH_MM,
  RACK_TRAY_WIDTH_MM,
  RACK_U_M,
  TRAY_CLEARANCE_MM,
  TRAY_DECK_THICKNESS_MM,
  mm,
  rackFloorY,
  trayTravelM,
  usableDepthMm,
} from "./dimensions.ts";
import { panelHardware } from "./hardware.ts";
import { panelMap } from "./panels.ts";
import { printWidth } from "./printSurface.ts";
import { deviceById, validLayout, type Device, type Mount } from "./rack.ts";
import {
  buildRackStorageSpec,
  railNodeName,
  trayNodeName,
} from "./storageSpec.ts";

const black = "#121b27";
const steel = "#899eae";
const trim = "#37485d";

export const pitch = RACK_U_M;
export const floorY = rackFloorY;
export const swing = (DOOR_FRONT_OPEN_DEG * Math.PI) / 180;
export const travel = (rack: Cabinet): number => trayTravelM(rack.depthMm);

// Origin at the lower front edge, in meters. The same chassis can stand alone or ride a tray.
export function buildDevice(
  device: Device,
  high: boolean,
  mounted = false,
): T.Group {
  if ("family" in device) return buildLabDevice(device, high, mounted);
  const width = !high
    ? printWidth.room
    : mounted
      ? printWidth.mounted
      : printWidth.standalone;
  const { id, name, units, depthMm, accent } = device;
  const d = mm(depthMm);
  const h = units * RACK_U_M - mm(TRAY_CLEARANCE_MM);
  const chassisW = mm(RACK_CHASSIS_WIDTH_MM);
  const bezelW = mm(RACK_OPENING_WIDTH_MM);
  const faceW = mm(RACK_CHASSIS_WIDTH_MM + 16);

  const kit = hardwareKit(high, accent);
  const { box } = kit;
  const faceDraw = scaledFaceDraw(kit, faceW, 0);

  box(steel, 0, h / 2, -d / 2, chassisW, h, d, mm(3));
  box(trim, 0, h / 2, -mm(6), bezelW, h, mm(12));
  box(black, 0, h / 2, -d, chassisW - mm(26), h * 0.83, mm(8));

  // Top intake slots, asset stripe, panel screws, rear sockets and two side runners.
  for (const side of [-1, 1]) {
    box(
      trim,
      side * (chassisW / 2 + mm(4)),
      h * 0.45,
      -d / 2,
      mm(6),
      mm(14),
      d * 0.86,
    );
    box(
      accent,
      side * (bezelW / 2 - mm(10)),
      h / 2,
      mm(7),
      mm(7),
      h * 0.72,
      mm(14),
    );
    for (let i = 0; i < 10; i++) {
      box(
        trim,
        side * (mm(38) + i * mm(16)),
        h,
        -d * 0.72,
        mm(7),
        mm(2),
        d * 0.25,
      );
    }
    for (const z of [-mm(34), -d + mm(34)]) {
      box(trim, side * (chassisW / 2 - mm(18)), h, z, mm(9), mm(2), mm(9));
    }
    for (let i = 0; i < 4; i++) {
      const x = side * (mm(48) + i * mm(32));
      box(steel, x, h / 2, -d - mm(5), mm(22), mm(12), mm(8));
      if (high) {
        box(black, x, h / 2, -d - mm(9), mm(18), mm(8), mm(2));
        box(
          i % 2 ? accent : "#86efb2",
          x + mm(6),
          h / 2 + mm(4),
          -d - mm(10),
          mm(3),
          mm(2),
          mm(2),
        );
      }
    }
    if (units > 1) {
      box(
        black,
        side * (bezelW / 2 - mm(16)),
        h / 2,
        mm(12),
        mm(14),
        h * 0.74,
        mm(22),
      );
      box(
        steel,
        side * (bezelW / 2 - mm(16)),
        h / 2,
        mm(24),
        mm(9),
        h * 0.55,
        mm(8),
      );
    }
  }

  box(black, -mm(115), h, -mm(75), mm(120), mm(2), mm(46));
  box(accent, -mm(156), h + mm(1), -mm(75), mm(24), mm(2), mm(32));
  for (let i = 0; i < 9; i++) {
    box(steel, -mm(132) + i * mm(8), h + mm(1), -mm(75), mm(3), mm(2), mm(26));
  }

  if (id === "disk" || id === "server") {
    const rows = id === "disk" ? 4 : 1;
    const cols = id === "disk" ? 4 : 3;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const x = -0.36 + i * (id === "disk" ? 0.185 : 0.178);
        faceDraw.box(
          accent,
          x,
          ((j + 0.5) * h) / rows,
          0.012,
          0.012,
          mm(14),
          0.02,
        );
      }
    }
  }
  if (id === "gpu" || id === "battery") {
    for (const side of [-1, 1]) {
      faceDraw.box(
        steel,
        0,
        h * (0.5 + side * 0.33),
        0.009,
        0.702,
        mm(6),
        0.017,
      );
    }
  }
  if (id === "switch") {
    for (const x of [-0.385, 0.385])
      faceDraw.disc(accent, x, h / 2, 0.008, 0.009, 0.016);
  }
  panelHardware(id, h / 2, h, 0, accent, faceDraw);

  const deviceGroup = new T.Group();
  deviceGroup.name = name;
  const map = panelMap(
    { id, accent, family: name, banks: [[id, 1, units]] },
    width,
    true,
  );
  const face = new T.Mesh(
    new T.PlaneGeometry(faceW, h),
    new T.MeshStandardMaterial({ map }),
  );
  face.position.set(0, h / 2, mm(2));
  deviceGroup.add(kit.mesh(), face);
  return deviceGroup;
}

export function buildTray(rack: Cabinet, unit?: number): T.Group {
  const deckKit = hardwareKit(false, rack.accent);
  const railKit = hardwareKit(false, rack.accent);
  const trayW = mm(RACK_TRAY_WIDTH_MM);
  const deckH = mm(TRAY_DECK_THICKNESS_MM);
  const d = mm(usableDepthMm(rack.depthMm));

  deckKit.box(steel, 0, deckH / 2, -d / 2, trayW, deckH, d);
  deckKit.box(trim, 0, deckH, mm(4), trayW + mm(8), mm(12), mm(12));
  deckKit.box("#39aaff", 0, deckH, mm(11), trayW - mm(44), mm(6), mm(4));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      deckKit.box(
        trim,
        s * (trayW * 0.24),
        deckH + mm(1),
        (-d * (i + 1)) / 11,
        trayW * 0.24,
        mm(1.5),
        mm(14),
      );
    }
    railKit.box(
      trim,
      s * (trayW / 2 + mm(4)),
      mm(12),
      -d / 2,
      mm(8),
      mm(22),
      d,
    );
    railKit.box(
      steel,
      s * (trayW / 2 + mm(10)),
      mm(16),
      -d / 2,
      mm(6),
      mm(12),
      d,
    );
  }

  const tray = new T.Group();
  const rails = new T.Group();
  rails.name = unit !== undefined ? railNodeName(unit) : "rail";
  rails.add(railKit.mesh());
  tray.add(deckKit.mesh(), rails);
  return tray;
}

export function placeTray(tray: T.Group, rack: Cabinet, unit: number): void {
  tray.name = trayNodeName(unit);
  tray.userData.unit = unit;
  const rail = tray.children.find(
    (child) => child instanceof T.Group && child.name.startsWith("rail"),
  );
  if (rail) rail.name = railNodeName(unit);
  tray.position.set(
    0,
    floorY(unit),
    depthOf(rack) / 2 - mm(RACK_FRONT_SETBACK_MM),
  );
}

export function buildRack(
  rack: Cabinet,
  layout: Mount[],
  high: boolean,
): T.Group {
  if (!validLayout(rack, layout)) throw new Error("Invalid rack layout");
  const root = buildCabinet(rack, high, true);
  root.name = `${rack.name} assembly`;
  // Visual template metadata only for "Configure a copy"; never inventory.
  root.userData.rackLayout = { frame: rack.id, mounts: layout };

  const d = depthOf(rack);
  const railX = mm(RACK_OPENING_WIDTH_MM) / 2;
  const railH = unitCount(rack) * RACK_U_M;
  const railCenterY = mm(CABINET_BASE_MM) + railH / 2;
  const frontRailZ = d / 2 - mm(RACK_FRONT_SETBACK_MM - 18);

  const { box, mesh } = hardwareKit(false, rack.accent);
  for (const s of [-1, 1]) {
    box(trim, s * (railX + mm(18)), railCenterY, 0, mm(18), railH, d - mm(140));
    box(
      steel,
      s * (railX + mm(10)),
      railCenterY,
      frontRailZ,
      mm(22),
      railH,
      mm(16),
    );
    for (let u = 1; u <= unitCount(rack); u++) {
      box(
        black,
        s * (railX + mm(10)),
        floorY(u) + RACK_U_M / 2,
        frontRailZ + mm(9),
        mm(10),
        mm(14),
        mm(4),
      );
      if (u % 5 === 0) {
        box(
          rack.accent,
          s * (railX + mm(10)),
          floorY(u) + RACK_U_M - mm(4),
          frontRailZ + mm(9),
          mm(18),
          mm(4),
          mm(4),
        );
      }
    }
  }
  root.add(mesh(), buildFrontDoor(rack));

  const templates = new Map<string, T.Group>();
  const shelf = layout.length ? buildTray(rack) : null;
  for (const mount of layout) {
    const device = deviceById(mount.id);
    if (!device || !shelf) continue;
    const template =
      templates.get(device.id) ?? buildDevice(device, high, true);
    templates.set(device.id, template);
    const tray = shelf.clone(true);
    placeTray(tray, rack, mount.unit);
    const item = template.clone(true);
    item.position.y = mm(TRAY_DECK_THICKNESS_MM);
    if ("family" in device) item.position.z = -mm(24);
    tray.add(item);
    root.add(tray);
  }

  root.userData.storageSpec = buildRackStorageSpec(rack, layout);
  return root;
}
