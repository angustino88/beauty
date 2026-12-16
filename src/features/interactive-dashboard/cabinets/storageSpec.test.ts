import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import * as T from "three";
import type { StorageSpec } from "../models/api.ts";
import { validateGlb } from "../models/validateGlb.ts";
import { buildCabinet, disposeCabinet } from "./buildCabinet.ts";
import { buildLabDevice } from "./buildLabDevice.ts";
import { buildDevice, buildRack } from "./buildRack.ts";
import { cabinets, depthOf, findModel, heightOf, unitCount, widthOf } from "./catalog.ts";
import {
  CABINET_DEPTH_MAX_MM,
  CABINET_DEPTH_MIN_MM,
  CABINET_WIDTH_STD_MM,
  CABINET_WIDTH_WIDE_MM,
  RACK_OPENING_WIDTH_MM,
  RACK_U_MM,
  TRAY_CLEARANCE_MM,
  mm,
} from "./dimensions.ts";
import { labDevices } from "./embedded.ts";
import { rackDevices, starterLayout, supportsRack, type Mount } from "./rack.ts";
import {
  MAX_STORAGE_ACTUATORS,
  MAX_STORAGE_COMPARTMENTS,
  NODE_DOOR_FRONT,
  NODE_DOOR_REAR,
  NODE_PANEL_LEFT,
  NODE_PANEL_RIGHT,
  STORAGE_SPEC_SCHEMA_VERSION,
  buildCabinetStorageSpec,
  buildRackStorageSpec,
  injectGlbAssetExtras,
  railNodeName,
  readGlbAssetExtras,
  trayNodeName,
} from "./storageSpec.ts";

const COMPARTMENT_ID_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;

/** Minimal 2D canvas + DOMMatrix stub so procedural Three.js builders can run in Node unit tests. */
function installCanvasStub() {
  const prevDocument = globalThis.document;
  const prevDOMMatrix = globalThis.DOMMatrix;

  const makeCtx = () => {
    const gradient = { addColorStop() {} };
    const pattern = { setTransform() {} };
    return {
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      font: "",
      textAlign: "left",
      textBaseline: "alphabetic",
      scale() {},
      translate() {},
      rotate() {},
      transform() {},
      save() {},
      restore() {},
      beginPath() {},
      closePath() {},
      moveTo() {},
      lineTo() {},
      arc() {},
      rect() {},
      roundRect() {},
      clip() {},
      fill() {},
      stroke() {},
      fillRect() {},
      fillText() {},
      createLinearGradient: () => gradient,
      createRadialGradient: () => gradient,
      createPattern: () => pattern,
    };
  };

  const fakeDocument = {
    createElement(tag: string) {
      if (tag === "canvas") {
        return {
          width: 0,
          height: 0,
          getContext: () => makeCtx(),
        };
      }
      throw new Error(`Unexpected element tag in stub: ${tag}`);
    },
  };

  class FakeDOMMatrix {
    scale() {
      return this;
    }
  }

  Object.defineProperty(globalThis, "document", {
    configurable: true,
    writable: true,
    value: fakeDocument,
  });
  Object.defineProperty(globalThis, "DOMMatrix", {
    configurable: true,
    writable: true,
    value: FakeDOMMatrix,
  });

  return () => {
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      writable: true,
      value: prevDocument,
    });
    Object.defineProperty(globalThis, "DOMMatrix", {
      configurable: true,
      writable: true,
      value: prevDOMMatrix,
    });
  };
}

function collectNodeNames(root: T.Object3D): Set<string> {
  const names = new Set<string>();
  root.traverse((node) => {
    if (node.name) names.add(node.name);
  });
  return names;
}

/** Validate a StorageSpec against the same rules enforced by backend storage_spec.py. */
function assertBackendValidStorageSpec(spec: StorageSpec, knownNodes: Set<string>) {
  assert.equal(spec.schema_version, STORAGE_SPEC_SCHEMA_VERSION);
  const compartments = spec.compartments ?? [];
  const actuators = spec.actuators ?? [];
  assert.ok(compartments.length >= 1 && compartments.length <= MAX_STORAGE_COMPARTMENTS);
  assert.ok(actuators.length <= MAX_STORAGE_ACTUATORS);

  const compIds = new Set<string>();
  for (const comp of compartments) {
    assert.match(comp.id, COMPARTMENT_ID_RE);
    assert.ok(!compIds.has(comp.id), `Duplicate compartment id ${comp.id}`);
    compIds.add(comp.id);
    assert.ok(comp.label.trim().length >= 1 && comp.label.trim().length <= 80);
    assert.ok(["drawer", "shelf", "locker", "tray"].includes(comp.kind));
    assert.ok(Number.isInteger(comp.width_mm) && comp.width_mm >= 50 && comp.width_mm <= 10000);
    assert.ok(Number.isInteger(comp.depth_mm) && comp.depth_mm >= 50 && comp.depth_mm <= 10000);
    assert.ok(Number.isInteger(comp.height_mm) && comp.height_mm >= 20 && comp.height_mm <= 10000);
    assert.equal(comp.surface_origin_m.length, 3);
    assert.ok(comp.surface_origin_m.every(Number.isFinite));
    if (comp.attach_to_node !== null) {
      assert.ok(
        knownNodes.has(comp.attach_to_node),
        `attach_to_node "${comp.attach_to_node}" missing from scene`,
      );
    }
  }

  const actuatorKinds = new Map<string, string>();
  for (const act of actuators) {
    assert.ok(knownNodes.has(act.node), `Actuator node "${act.node}" missing from scene`);
    assert.ok(!actuatorKinds.has(act.node), `Duplicate actuator node "${act.node}"`);
    actuatorKinds.set(act.node, act.kind);
    assert.ok(["x", "y", "z"].includes(act.axis));
    if (act.kind === "slide") {
      assert.ok(
        typeof act.travel_m === "number" &&
          Number.isFinite(act.travel_m) &&
          act.travel_m !== 0 &&
          Math.abs(act.travel_m) <= 2.0,
      );
      if (act.compartment_id !== null && act.compartment_id !== undefined) {
        assert.ok(compIds.has(act.compartment_id));
      }
    } else {
      assert.equal(act.kind, "hinge");
      assert.ok(
        typeof act.open_angle_deg === "number" &&
          Number.isFinite(act.open_angle_deg) &&
          act.open_angle_deg !== 0 &&
          Math.abs(act.open_angle_deg) <= 180,
      );
      for (const cid of act.covers_compartments ?? []) {
        assert.ok(compIds.has(cid));
      }
    }
  }

  for (const comp of compartments) {
    for (const doorNode of comp.door_nodes) {
      assert.equal(actuatorKinds.get(doorNode), "hinge", `Door "${doorNode}" must be a hinge`);
    }
  }
}

/** Build a minimal spec-compliant GLB v2 buffer with one mesh for testing extras injection. */
function makeMinimalGlb(): ArrayBuffer {
  const json = JSON.stringify({
    asset: { version: "2.0", generator: "test" },
    nodes: [{ name: NODE_DOOR_FRONT }, { name: NODE_DOOR_REAR }],
    meshes: [{ primitives: [] }],
  });
  const encoded = new TextEncoder().encode(json);
  const paddedLength = Math.ceil(encoded.byteLength / 4) * 4;
  const binChunk = new Uint8Array([0, 0, 0, 0]);
  const totalLength = 20 + paddedLength + 8 + binChunk.byteLength;
  const buf = new ArrayBuffer(totalLength);
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, totalLength, true);
  view.setUint32(12, paddedLength, true);
  view.setUint32(16, 0x4e4f534a, true);
  bytes.set(encoded, 20);
  bytes.fill(0x20, 20 + encoded.byteLength, 20 + paddedLength);
  const binOffset = 20 + paddedLength;
  view.setUint32(binOffset, binChunk.byteLength, true);
  view.setUint32(binOffset + 4, 0x004e4942, true);
  bytes.set(binChunk, binOffset + 8);
  return buf;
}

describe("StorageSpec generation and meter-scaled preset scenes", () => {
  let restoreDom: () => void;

  before(() => {
    restoreDom = installCanvasStub();
  });

  after(() => {
    restoreDom();
  });

  it("exports all 32 cabinet presets in realistic meters with valid StorageSpec and matching nodes", () => {
    assert.equal(cabinets.length, 32);
    for (const model of cabinets) {
      const group = buildCabinet(model, false);
      try {
        const nodes = collectNodeNames(group);
        for (const required of [NODE_DOOR_FRONT, NODE_DOOR_REAR, NODE_PANEL_LEFT, NODE_PANEL_RIGHT]) {
          assert.ok(nodes.has(required), `${model.id} missing node "${required}"`);
        }

        const spec = group.userData.storageSpec as StorageSpec;
        assert.ok(spec, `${model.id} missing storageSpec`);
        assertBackendValidStorageSpec(spec, nodes);

        const box = new T.Box3().setFromObject(group);
        const size = box.getSize(new T.Vector3());
        assert.ok(box.min.y >= -0.005 && box.min.y <= 0.005, `${model.id} grounded at y=0`);

        const expectedW = widthOf(model);
        const expectedH = heightOf(model);
        const expectedD = depthOf(model);
        assert.ok(
          expectedW === mm(CABINET_WIDTH_STD_MM) || expectedW === mm(CABINET_WIDTH_WIDE_MM),
          `${model.id} width ${expectedW}`,
        );
        assert.ok(
          expectedD >= mm(CABINET_DEPTH_MIN_MM) && expectedD <= mm(CABINET_DEPTH_MAX_MM),
          `${model.id} depth ${expectedD}`,
        );
        // Side panel handles and front/rear doors add small trim protrusions beyond nominal shell.
        assert.ok(Math.abs(size.x - expectedW) < 0.08, `${model.id} size.x=${size.x} expected=${expectedW}`);
        assert.ok(Math.abs(size.y - expectedH) < 0.08, `${model.id} size.y=${size.y} expected=${expectedH}`);
        assert.ok(Math.abs(size.z - expectedD) < 0.25, `${model.id} size.z=${size.z} expected=${expectedD}`);
      } finally {
        disposeCabinet(group);
      }
    }
  });

  it("generates matching StorageSpec and tray/rail nodes for starter, empty, and full 42U racks", () => {
    const compute = findModel("compute");
    assert.ok(compute);

    const scenarios: { label: string; layout: Mount[] }[] = [
      { label: "starter", layout: starterLayout(compute) },
      { label: "empty", layout: [] },
      {
        label: "full 42U",
        layout: Array.from({ length: unitCount(compute) }, (_, i) => ({
          id: "switch",
          unit: i + 1,
        })),
      },
      {
        label: "mixed lab",
        layout: [
          { id: "dso", unit: 1 },
          { id: "ultrabook-13", unit: 10 },
          { id: "gpu", unit: 21 },
        ],
      },
    ];

    for (const { label, layout } of scenarios) {
      const group = buildRack(compute, layout, false);
      try {
        const nodes = collectNodeNames(group);
        for (const required of [NODE_DOOR_FRONT, NODE_DOOR_REAR, NODE_PANEL_LEFT, NODE_PANEL_RIGHT]) {
          assert.ok(nodes.has(required), `${label} missing "${required}"`);
        }
        for (const mount of layout) {
          assert.ok(nodes.has(trayNodeName(mount.unit)), `${label} missing tray_U${mount.unit}`);
          assert.ok(nodes.has(railNodeName(mount.unit)), `${label} missing rail_U${mount.unit}`);
        }

        const spec = group.userData.storageSpec as StorageSpec;
        assert.ok(spec, `${label} missing storageSpec`);
        assertBackendValidStorageSpec(spec, nodes);

        if (layout.length > 0) {
          const slideActuators = (spec.actuators ?? []).filter(
            (a) => a.kind === "slide" && a.compartment_id !== null,
          );
          assert.equal(
            slideActuators.length,
            Math.min(layout.length, MAX_STORAGE_ACTUATORS - 4),
            `${label} slide actuator count`,
          );
        }
      } finally {
        disposeCabinet(group);
      }
    }

    // All 10 rack-compatible cabinets produce valid starter rack StorageSpecs.
    for (const rack of cabinets.filter(supportsRack)) {
      const layout = starterLayout(rack);
      const spec = buildRackStorageSpec(rack, layout);
      const group = buildRack(rack, layout, false);
      try {
        assertBackendValidStorageSpec(spec, collectNodeNames(group));
      } finally {
        disposeCabinet(group);
      }
    }
  });

  it("exports all 10 rack devices and 30 lab devices/computers in standard millimeters and meters", () => {
    for (const d of rackDevices) {
      const group = buildDevice(d, false);
      try {
        const box = new T.Box3().setFromObject(group);
        const size = box.getSize(new T.Vector3());
        const expectedH = mm(d.units * RACK_U_MM - TRAY_CLEARANCE_MM);
        const expectedW = mm(RACK_OPENING_WIDTH_MM);
        const expectedD = mm(d.depthMm);
        assert.ok(Math.abs(size.x - expectedW) < 0.04, `${d.id} width ${size.x}`);
        assert.ok(Math.abs(size.y - expectedH) < 0.03, `${d.id} height ${size.y}`);
        assert.ok(Math.abs(size.z - expectedD) < 0.14, `${d.id} depth ${size.z}`);
      } finally {
        disposeCabinet(group);
      }
    }

    for (const d of labDevices) {
      const group = buildLabDevice(d, false, false, true);
      try {
        const box = new T.Box3().setFromObject(group);
        const size = box.getSize(new T.Vector3());
        assert.ok(Math.abs(size.x - mm(d.widthMm)) < 0.02, `${d.id} width ${size.x}`);
        assert.ok(Math.abs(size.z - mm(d.depthMm)) < 0.08, `${d.id} depth ${size.z}`);
        if (d.family !== "Laptops") {
          assert.ok(size.y <= mm(d.units * RACK_U_MM) + 0.005, `${d.id} height ${size.y}`);
        }
      } finally {
        disposeCabinet(group);
      }

      if (d.family === "Laptops") {
        const closed = buildLabDevice(d, false, false, false);
        try {
          const box = new T.Box3().setFromObject(closed);
          const size = box.getSize(new T.Vector3());
          assert.ok(size.y <= mm(RACK_U_MM), `${d.id} closed laptop fits 1U (${size.y}m)`);
        } finally {
          disposeCabinet(closed);
        }
      }
    }
  });

  it("injects asset.extras.labmango_storage into a GLB v2 buffer cleanly and passes validateGlb", async () => {
    const compute = findModel("compute");
    assert.ok(compute);
    const spec = buildCabinetStorageSpec(compute);
    const injected = injectGlbAssetExtras(makeMinimalGlb(), { labmango_storage: spec });

    const file = new File([injected], "Compute rack.glb", { type: "model/gltf-binary" });
    await validateGlb(file);

    const extras = readGlbAssetExtras(injected);
    assert.ok(extras);
    assert.deepEqual(extras.labmango_storage, spec);
  });
});
