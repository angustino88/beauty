import type { Page } from '@playwright/test';

export interface FrameCost {
  drawCalls: number;
  triangles: number;
}

/**
 * Counts what each drawn frame sends to the graphics card. Frame rate says little on a machine without one, so the
 * tests compare this instead. Call before the page opens.
 */
export async function recordFrameCost(page: Page) {
  await page.addInitScript(() => {
    const total = { drawCalls: 0, triangles: 0 };
    const frames: { drawCalls: number; triangles: number }[] = [];
    (window as unknown as { __frameCosts: typeof frames }).__frameCosts = frames;
    const count = (mode: number, vertices: number, instances = 1) => {
      total.drawCalls += 1;
      if (mode === WebGL2RenderingContext.TRIANGLES) total.triangles += (vertices / 3) * instances;
    };
    const gl = WebGL2RenderingContext.prototype;
    const { drawElements, drawArrays, drawElementsInstanced, drawArraysInstanced } = gl;
    gl.drawElements = function (mode, vertices, type, offset) {
      count(mode, vertices);
      drawElements.call(this, mode, vertices, type, offset);
    };
    gl.drawArrays = function (mode, first, vertices) {
      count(mode, vertices);
      drawArrays.call(this, mode, first, vertices);
    };
    gl.drawElementsInstanced = function (mode, vertices, type, offset, instances) {
      count(mode, vertices, instances);
      drawElementsInstanced.call(this, mode, vertices, type, offset, instances);
    };
    gl.drawArraysInstanced = function (mode, first, vertices, instances) {
      count(mode, vertices, instances);
      drawArraysInstanced.call(this, mode, first, vertices, instances);
    };
    // The scene draws in animation frames: what one callback adds is one frame.
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) =>
      request((time) => {
        const before = { ...total };
        callback(time);
        const drawCalls = total.drawCalls - before.drawCalls;
        if (drawCalls > 0) frames.push({ drawCalls, triangles: Math.round(total.triangles - before.triangles) });
      });
  });
}

/** The cost of the last frame drawn, once `settleMs` have passed. */
export async function lastFrameCost(page: Page, settleMs = 0): Promise<FrameCost | undefined> {
  if (settleMs) await page.waitForTimeout(settleMs);
  return page.evaluate(() => (window as unknown as { __frameCosts: FrameCost[] }).__frameCosts.at(-1));
}

/** Frames drawn since the page opened. */
export async function drawnFrames(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __frameCosts: FrameCost[] }).__frameCosts.length);
}
