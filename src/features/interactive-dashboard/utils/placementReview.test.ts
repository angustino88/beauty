import assert from "node:assert/strict";
import test from "node:test";
import {
  findingLabel,
  formatClearance,
  previewLine,
  sortFindings,
  stationsNeedingAttention,
  worstSeverity,
} from "./placementReview.ts";

const finding = (severity: "error" | "warning" | "info", message: string = severity) => ({
  code: "x",
  severity: { value: severity, label: severity },
  message,
  related_station_id: null,
  related_node_code: null,
});

const station = (station_id: number, grid_location: string | null, findings: ReturnType<typeof finding>[]) => ({
  station_id,
  name: `Rack ${station_id}`,
  slot_id: station_id,
  slot_code: `R1C${station_id}`,
  is_rack: true,
  grid_location,
  orientation_degrees: 0,
  is_footprint_assumed: false,
  front_clearance_mm: 1200,
  rear_clearance_mm: 900,
  findings,
});

test("info-only findings count as ok; otherwise the worst severity wins", () => {
  assert.equal(worstSeverity([]), "ok");
  assert.equal(worstSeverity([finding("info")]), "ok");
  assert.equal(worstSeverity([finding("info"), finding("warning")]), "warning");
  assert.equal(worstSeverity([finding("warning"), finding("error")]), "error");
});

test("findings sort most severe first and keep the server order within a severity", () => {
  const sorted = sortFindings([finding("info", "a"), finding("warning", "b"), finding("error", "c"), finding("warning", "d")]);
  assert.deepEqual(sorted.map((item) => item.message), ["c", "b", "d", "a"]);
});

test("stations needing attention come first, then by grid location", () => {
  const review = {
    room_id: 1,
    tile_mm: 600,
    is_room_measured: true,
    preview_station_id: null,
    summary: { error_count: 1, warning_count: 1, info_count: 1 },
    stations: [
      station(1, "AB02", []),
      station(2, "AA01", [finding("info")]),
      station(3, "AC01", [finding("warning")]),
      station(4, "AD01", [finding("error")]),
    ],
  };
  assert.deepEqual(stationsNeedingAttention(review).map((item) => item.station_id), [4, 3, 2, 1]);
  assert.deepEqual(stationsNeedingAttention(undefined), []);
});

test("preview line names the grid location and the worst actionable finding", () => {
  assert.equal(previewLine(undefined), null);
  assert.deepEqual(previewLine(station(1, "AE04", [finding("info", "narrow")])), {
    severity: "ok",
    text: "Grid AE04 · clear: aisles and service space meet the rules",
  });
  assert.deepEqual(previewLine(station(1, null, [finding("warning", "Faces the rear of Rack 2")])), {
    severity: "warning",
    text: "Slot R1C1 · Faces the rear of Rack 2",
  });
});

test("clearances read in metres", () => {
  assert.equal(formatClearance(1830), "1.8 m");
  assert.equal(formatClearance(null), "—");
});

test("findingLabel names known rules and reads unknown codes as words", () => {
  assert.equal(findingLabel("intake_faces_exhaust"), "Intake faces exhaust");
  assert.equal(findingLabel("some_new_rule"), "some new rule");
});
