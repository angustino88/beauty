import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCableScheduleCsv } from "./cableScheduleCsv.ts";
import type { DcimInfrastructureNode, DcimTopologyLink } from "../api/dcimTopologyApi.ts";
import type { StationData } from "../types.ts";

test("buildCableScheduleCsv emits RFC 4180 CSV with endpoint resolution and formula neutralization", () => {
  const nodes = [
    { id: 1, code: "PDU-A", name: "Primary PDU", kind: { value: "pdu", label: "Floor PDU" } },
  ] as unknown as DcimInfrastructureNode[];
  const stations = [
    { id: 5, name: "Rack 01", slotCode: "B2" },
  ] as unknown as StationData[];
  const links = [
    {
      id: 42,
      room_id: 1,
      label: "=SUM(A1:A2)",
      link_type: { value: "power", label: "Power" },
      power_feed: { value: "feed_a", label: "Feed A" },
      pathway: { value: "overhead", label: "Overhead" },
      source_node_id: 1,
      source_station_id: null,
      target_node_id: null,
      target_station_id: 5,
      rated_capacity_w: 3600,
      bandwidth_gbps: null,
      source_port: "C19-1",
      target_port: "PSU-A",
      waypoints_mm: [],
      created_at: "",
      updated_at: "",
    },
  ] as DcimTopologyLink[];

  const csv = buildCableScheduleCsv("Main Lab", links, nodes, stations);
  const lines = csv.trim().split("\r\n");
  assert.equal(lines.length, 2);
  assert.ok(lines[0].startsWith('"Room","Link ID","Label"'));
  assert.ok(lines[1].includes('"\'=SUM(A1:A2)"'));
  assert.ok(lines[1].includes('"PDU-A (Primary PDU)"'));
  assert.ok(lines[1].includes('"[B2] Rack 01"'));
  assert.ok(lines[1].includes('"C19-1"'));
  assert.ok(lines[1].includes('"3600"'));
});
