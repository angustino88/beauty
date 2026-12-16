import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PREVIEW_TIMEOUT_MS,
  isPreviewRendering,
  modelBaseName,
  previewErrorMessage,
  resolveAutoFillName,
  schedulePreviewTimeout,
} from "./uploadState.ts";

describe("uploadState", () => {
  it("strips .glb suffix case-insensitively", () => {
    assert.equal(modelBaseName("Compute rack.glb"), "Compute rack");
    assert.equal(modelBaseName("Archive.GLB"), "Archive");
    assert.equal(modelBaseName("Custom"), "Custom");
  });

  it("auto-fills empty names and updates previous auto-filled names across rapid preset switches", () => {
    const first = resolveAutoFillName("", null, "Compute rack.glb");
    assert.deepEqual(first, {
      nextName: "Compute rack",
      nextAutoFilled: "Compute rack",
    });

    const second = resolveAutoFillName(
      "Compute rack",
      first.nextAutoFilled,
      "GPU cluster.glb",
    );
    assert.deepEqual(second, {
      nextName: "GPU cluster",
      nextAutoFilled: "GPU cluster",
    });
  });

  it("never overwrites a user-entered name even when presets switch quickly", () => {
    const first = resolveAutoFillName("", null, "Compute rack.glb");
    const afterUserEdit = resolveAutoFillName(
      "My Lab Rack",
      first.nextAutoFilled,
      "GPU cluster.glb",
    );
    assert.deepEqual(afterUserEdit, {
      nextName: null,
      nextAutoFilled: null,
    });

    const afterManualFlagCleared = resolveAutoFillName(
      "Compute rack",
      null,
      "Disk array.glb",
    );
    assert.deepEqual(afterManualFlagCleared, {
      nextName: null,
      nextAutoFilled: null,
    });
  });

  it("re-enables auto-fill if the user clears the name field", () => {
    const res = resolveAutoFillName("   ", null, "Core switch.glb");
    assert.deepEqual(res, {
      nextName: "Core switch",
      nextAutoFilled: "Core switch",
    });
  });

  it("tracks preview rendering and surfaces a timeout error message", () => {
    assert.equal(isPreviewRendering("", "", ""), false);
    assert.equal(isPreviewRendering("blob:1", "", ""), true);
    assert.equal(isPreviewRendering("blob:1", "blob:1", ""), false);
    assert.equal(isPreviewRendering("blob:1", "", "timeout"), false);
    assert.equal(isPreviewRendering("blob:1", "", "render"), false);

    assert.match(previewErrorMessage("timeout"), /timed out/i);
    assert.match(previewErrorMessage("render"), /could not render/i);
    assert.equal(previewErrorMessage(""), "");
    assert.ok(PREVIEW_TIMEOUT_MS >= 1000);
  });

  it("fires the preview timeout fallback when a preview never reports", async () => {
    let timedOut = false;
    const cancel = schedulePreviewTimeout(true, 20, () => {
      timedOut = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    cancel();
    assert.equal(timedOut, true);
  });

  it("cancels the preview timeout fallback when the preview reports in time", async () => {
    let timedOut = false;
    const cancel = schedulePreviewTimeout(true, 40, () => {
      timedOut = true;
    });
    cancel();
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(timedOut, false);
  });
});
