import assert from "node:assert/strict";
import { test } from "node:test";
import { instrumentFamily } from "./instrumentFamily.ts";

test("specific instruments resolve before overlapping scope, chassis and debugger names", () => {
  assert.equal(instrumentFamily("Inspection microscope"), "microscope");
  assert.equal(instrumentFamily("Digital oscilloscope"), "scope");
  assert.equal(instrumentFamily("HIL chassis"), "hil");
  assert.equal(instrumentFamily("Server chassis"), "server");
  assert.equal(instrumentFamily("Saleae Logic Pro"), "logicAnalyzer");
  assert.equal(instrumentFamily("SWD probe"), "debugger");
  assert.equal(instrumentFamily("T-780", "Thermal test chamber"), "chamber");
  assert.equal(instrumentFamily("Asset 902"), "generic");
});
