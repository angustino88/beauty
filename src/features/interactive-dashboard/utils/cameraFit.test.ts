import assert from "node:assert/strict";
import test from "node:test";
import { isometricDirection, isometricFitDistance } from "./cameraFit.ts";

test("a 12 x 10 m hall on a wide canvas is height-limited and much closer than the old fixed 23 m", () => {
  const distance = isometricFitDistance(12, 10, 1600 / 640);
  assert.ok(distance > 13 && distance < 17, String(distance));
});

test("a narrow canvas is width-limited and pulls the camera back", () => {
  assert.ok(isometricFitDistance(12, 10, 0.6) > isometricFitDistance(12, 10, 2.5));
});

test("bigger rooms sit further away; the direction is a unit vector", () => {
  assert.ok(isometricFitDistance(30, 20, 2) > isometricFitDistance(12, 10, 2));
  assert.ok(Math.abs(Math.hypot(...isometricDirection()) - 1) < 1e-9);
});


test("a frame partly covered by overlays pulls the camera back", () => {
  assert.ok(isometricFitDistance(12, 10, 1.8, { heightShare: 0.6 }) > isometricFitDistance(12, 10, 1.8));
  assert.equal(isometricFitDistance(12, 10, 1.8, { heightShare: 5 }), isometricFitDistance(12, 10, 1.8));
});
