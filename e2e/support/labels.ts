import { expect, type Page } from '@playwright/test';

const LABELS = '.dcim-station-label, .dcim-infra-badge, .dcim-finding-marker';

/** Pairs of labels in the 3D room that cover each other by more than a hairline. */
async function overlappingLabels(page: Page) {
  return page.evaluate((selector) => {
    const labels = [...document.querySelectorAll(selector)].map((node) => ({
      text: node.textContent ?? '',
      rect: node.getBoundingClientRect(),
    }));
    return labels.flatMap((a, index) =>
      labels.slice(index + 1).flatMap((b) => {
        const across = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
        const down = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
        return across > 2 && down > 2 ? [`${a.text} / ${b.text}`] : [];
      }),
    );
  }, LABELS);
}

/** Waits until the camera rests and every label in view can be read. */
export async function expectReadableLabels(page: Page) {
  await expect.poll(() => overlappingLabels(page), { timeout: 30_000 }).toEqual([]);
}
