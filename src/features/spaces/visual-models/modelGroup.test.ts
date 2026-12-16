import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyModelGroup, countModelGroups } from "./modelGroup.ts";

describe("classifyModelGroup", () => {
  it("classifies custom uploaded assets under custom", () => {
    assert.equal(classifyModelGroup("Custom ECU Enclosure"), "custom");
    assert.equal(classifyModelGroup("Vector VN5610A (uploaded)"), "custom");
  });

  it("classifies all Vector interfaces and embedded/test hardware under embedded", () => {
    const embeddedNames = [
      "Reference · Vector VN1630A CAN/LIN interface",
      "Reference · Vector VN1640A CAN FD/LIN interface",
      "Reference · Vector VN5610A Ethernet/CAN interface",
      "Reference · Vector VN5620 Ethernet/CAN interface",
      "Reference · Vector VN5650 multi-channel Ethernet interface",
      "Reference · Vector VN4610 V2X interface",
      "Reference · Vector VN7640 multi-bus interface",
      "Reference · Vector VN8914 real-time interface",
      "Reference · Vector VT System HIL chassis",
      "Reference · USB CAN FD interface",
      "Reference · Bluetooth LE development kit",
      "Reference · Embedded current profiler",
      "Reference · PCB assembly holder",
      "Reference · Active differential probe",
      "Reference · Benchtop source-measure unit",
      "Reference · RF shielded test box",
      "Reference · Handheld thermal camera",
      "Reference · Automotive ECU breakout box",
      "Reference · Programmable AC/DC power source 4U",
      "Reference · Vector network analyzer (VNA)",
      "Reference · Hot-air SMD rework station & preheater",
      "Reference · Multi-channel BMS battery simulator 2U",
      "Reference · Benchtop solder fume extractor",
      "Reference · Automotive LiDAR & radar sensor DUT",
      "Reference · HIL test cabinet",
      "Reference · Benchtop instrument",
    ];
    for (const name of embeddedNames) {
      assert.equal(classifyModelGroup(name), "embedded", name);
    }
  });

  it("classifies lab benches, tables, cabinets, carts, bins and lockers under furniture", () => {
    const furnitureNames = [
      "Reference · Lab workbench",
      "Reference · Mobile instrument cart",
      "Reference · Two-tier instrument bench",
      "Reference · Instrument transit case",
      "Reference · Perforated cleanroom table",
      "Reference · ESD assembly table",
      "Reference · Sit–stand engineering desk",
      "Reference · Vibration isolation table",
      "Reference · ESD parts bin",
      "Reference · Ventilated equipment locker",
      "Reference · Mobile tool drawer cabinet",
      "Reference · Electronics dry cabinet",
      "Reference · Lab fume hood",
      "Reference · ESD ergonomic lab stool",
    ];
    for (const name of furnitureNames) {
      assert.equal(classifyModelGroup(name), "furniture", name);
    }
  });

  it("classifies racks, computers, switches, KVM and edge gateways under IT", () => {
    const itNames = [
      "Reference · Server rack 42U",
      "Reference · 12U open-frame rack",
      "Reference · Desktop computer",
      "Reference · Monitor",
      "Reference · Managed network switch 1U",
      "Reference · Rack UPS & power distribution",
      "Reference · Industrial seven-port USB hub",
      "Reference · 1U rackmount KVM console",
      "Reference · Fanless industrial edge PC & DIN gateway",
    ];
    for (const name of itNames) {
      assert.equal(classifyModelGroup(name), "it", name);
    }
  });

  it("counts assets per group accurately", () => {
    const counts = countModelGroups([
      { name: "Reference · Vector VN5610A Ethernet/CAN interface" },
      { name: "Reference · Two-tier instrument bench" },
      { name: "Reference · 1U rackmount KVM console" },
      { name: "Custom Rig" },
    ]);
    assert.deepEqual(counts, {
      all: 4,
      embedded: 1,
      furniture: 1,
      it: 1,
      custom: 1,
    });
  });
});

it("reference equipment takes precedence over cabinet and workstation furniture", () => {
  // Names as the backend reference models are seeded (lab-mango reference_models.py).
  for (const name of [
    "Server rack 42U 600x1200", "Network rack 48U 800x1000", "Rack server", "GPU server",
    "Multi node chassis", "NVMe shelf", "Disk enclosure", "Blade chassis", "Tape library",
    "DWDM shelf", "Fiber patch panel", "Copper patch panel", "Modular UPS", "Battery cabinet",
    "Power distribution cabinet", "In row cooler", "Liquid cooling CDU", "PLC control cabinet",
    "Laptop 13", "Workstation laptop 16", "Mini PC", "Compact workstation", "SFF desktop",
  ]) assert.equal(classifyModelGroup("Reference · " + name), "it", name);
  for (const name of [
    "USB-C PD & USB4 protocol analyzer", "Precision LCR & impedance analyzer",
    "FPGA development kit", "Motor control development board", "Sensor development kit",
  ])
    assert.equal(classifyModelGroup("Reference · " + name), "embedded", name);
  assert.equal(classifyModelGroup("Reference · Tool cabinet"), "furniture");
  assert.equal(classifyModelGroup("My UPS cabinet"), "custom");
});
