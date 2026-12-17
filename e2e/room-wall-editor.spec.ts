import { expect, test } from '@playwright/test';
import { openStation } from './support/rackStation';

// The room's walls, doors and columns are drawn in a plan editor and saved to the room's geometry.
test('an operator outlines the room, adds a door, a wall and a column, and saves the geometry', async ({ page }) => {
  test.setTimeout(120_000);
  const patches: Record<string, unknown>[] = [];
  await openStation(page, { rackUnits: 42, shelf: false, select: false, permissions: ['dashboard.read', 'lab_operations.manage'] });
  await page.route(/\/api\/labs\/rooms\/1$/, (route) => {
    if (route.request().method() !== 'PATCH') return route.fallback();
    patches.push(route.request().postDataJSON());
    return route.fulfill({ json: { data: { id: 1, sku: 'ROOM-A', name: 'Server Room A' } } });
  });

  const panel = page.getByRole('complementary', { name: 'Room layers, capacity and alarms' });
  await expect(panel.getByRole('switch', { name: /Walls & doors/ })).toBeDisabled();
  await expect(panel.getByText('none recorded')).toBeVisible();
  await panel.getByRole('button', { name: 'Draw walls & doors' }).click();

  const editor = page.getByRole('dialog', { name: 'Walls and doors of Server Room A' });
  // The mocked room has no size yet: the plan asks for it first.
  await expect(editor.getByText('Set the room width and length to draw its walls.')).toBeVisible();
  await editor.getByLabel('Width (x), mm').fill('8000');
  await editor.getByLabel('Length (y), mm').fill('6000');
  await editor.getByRole('button', { name: 'Outline room' }).click();
  await expect(editor.getByText('4 walls · 0 openings · 0 columns')).toBeVisible();

  // Select the first wall (y = 0) by clicking on it in the plan, then add a door in its middle.
  const plan = editor.getByRole('img', { name: /Plan of Server Room A/ });
  // Click at room millimetres, through the plan's current transform (the dialog can move as its panel grows).
  const clickAt = async (x: number, y: number) => {
    const point = await plan.evaluate((svg, [px, py]) => {
      const m = (svg as SVGSVGElement).getScreenCTM()!;
      return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
    }, [x, y]);
    await page.mouse.click(point.x, point.y);
  };
  await clickAt(2000, 0);
  await expect(editor.getByRole('region', { name: 'Wall 1' })).toContainText('8,000 mm');
  await editor.getByRole('button', { name: '+ Door', exact: true }).click();
  await expect(editor.getByLabel('From start, mm')).toHaveValue('3550');

  // Draw an inner partition and place a column.
  await editor.getByRole('button', { name: 'Draw wall' }).click();
  await clickAt(4000, 0);
  await clickAt(4060, 3010);
  await page.keyboard.press('Escape');
  await editor.getByRole('button', { name: 'Column' }).click();
  await clickAt(6000, 4000);
  await expect(editor.getByText('5 walls · 1 openings · 1 columns')).toBeVisible();

  await editor.getByRole('button', { name: 'Save walls' }).click();
  await expect.poll(() => patches.length).toBe(1);
  const body = patches[0] as { geometry: { walls: { from: number[]; to: number[]; openings: { kind: string; offset_mm: number }[] }[]; columns: unknown[] }; width_m: string; length_m: string };
  expect(body.width_m).toBe('8');
  expect(body.length_m).toBe('6');
  expect(body.geometry.walls).toHaveLength(5);
  expect(body.geometry.walls[0].openings).toEqual([{ kind: 'door', offset_mm: 3550, width_mm: 900, sill_mm: 0, height_mm: 2100 }]);
  // Drawing keeps the partition straight and snaps it to the outer wall.
  expect(body.geometry.walls[4]).toMatchObject({ from: [4000, 0], to: [4000, 3000], thickness_mm: 200 });
  expect(body.geometry.columns).toEqual([{ x_mm: 6000, y_mm: 4000, width_mm: 600, depth_mm: 600 }]);
  await expect(editor).toBeHidden();
});
