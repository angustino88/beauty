import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import { detailAnisotropy, nextNearState, releaseDetail, retainDetail } from "./detailPolicy.ts";
import { pickModelFile, resolveAsset, type VisualModelSource } from "./resolve.ts";

const asset: VisualModelSource = { id: 7, url: "/m/rack.glb", sha256: "abc", rotation: 0, surface: 0.5 };

describe("pickModelFile", () => {
  it("uses the close-up file only when asked for and available", () => {
    const model = resolveAsset({ ...asset, detail_url: "/m/rack-detail.glb" });
    assert.deepEqual(pickModelFile(model, true), {
      cacheKey: "asset:abc:detail",
      url: "/m/rack-detail.glb",
      level: "detail",
    });
    assert.deepEqual(pickModelFile(model, false), { cacheKey: "asset:abc", url: "/m/rack.glb", level: "room" });
  });

  it("falls back to the room file when there is no close-up file", () => {
    for (const detail_url of [undefined, ""]) {
      const model = resolveAsset({ ...asset, detail_url });
      assert.equal(model.detailUrl, undefined);
      assert.equal(pickModelFile(model, true).level, "room");
    }
  });
});

describe("nextNearState", () => {
  it("switches on within 3 m and off beyond 4 m", () => {
    assert.equal(nextNearState(false, 2.9), true);
    assert.equal(nextNearState(false, 3.5), false);
    assert.equal(nextNearState(true, 3.5), true);
    assert.equal(nextNearState(true, 4.1), false);
  });
});

describe("detailAnisotropy", () => {
  it("is capped at 8 and never below 1", () => {
    assert.equal(detailAnisotropy(16), 8);
    assert.equal(detailAnisotropy(4), 4);
    assert.equal(detailAnisotropy(0), 1);
  });
});

describe("releaseDetail", () => {
  it("frees a file only after its last user is gone for the delay", () => {
    mock.timers.enable({ apis: ["setTimeout"] });
    try {
      const free = mock.fn();
      retainDetail("a.glb");
      retainDetail("a.glb");
      releaseDetail("a.glb", free, 1000);
      mock.timers.tick(5000);
      assert.equal(free.mock.callCount(), 0);
      releaseDetail("a.glb", free, 1000);
      mock.timers.tick(999);
      assert.equal(free.mock.callCount(), 0);
      mock.timers.tick(1);
      assert.equal(free.mock.callCount(), 1);
    } finally {
      mock.timers.reset();
    }
  });

  it("keeps a file that is shown again before the delay ends", () => {
    mock.timers.enable({ apis: ["setTimeout"] });
    try {
      const free = mock.fn();
      retainDetail("b.glb");
      releaseDetail("b.glb", free, 1000);
      mock.timers.tick(500);
      retainDetail("b.glb");
      mock.timers.tick(5000);
      assert.equal(free.mock.callCount(), 0);
    } finally {
      mock.timers.reset();
    }
  });
});
