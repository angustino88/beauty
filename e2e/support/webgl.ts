import type { Page } from '@playwright/test';

/**
 * Opens pages without the 3D scene, for tests that only check what is around it. Without a graphics card, as in CI,
 * drawing the scene can block the page for longer than a check waits.
 */
export async function withoutWebGL(page: Page) {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith('webgl') ? null : getContext.apply(this, [type, ...rest] as never);
    } as typeof getContext;
  });
}
