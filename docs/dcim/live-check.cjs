const { chromium } = require("playwright");
const fs = require("fs");
// Live check for beauty issue #96: room load, frame cost (draw calls and triangles per frame) and the 48U inspector.
// DIR holds refresh.txt (a refresh token for the live-check user) and receives the screenshots.
const DIR = process.env.LIVE_DIR ?? ".";
const BASE = process.env.LIVE_BASE ?? "http://127.0.0.1:5173";
const refresh = fs.readFileSync(`${DIR}/refresh.txt`, "utf8").trim();

async function fps(page, ms = 5000) {
  return page.evaluate((duration) => new Promise((resolve) => {
    const times = []; const start = performance.now(); const s0 = { ...window.__glStats };
    const tick = (t) => { times.push(t); if (t - start < duration) requestAnimationFrame(tick); else {
      const gaps = times.slice(1).map((v, i) => v - times[i]).sort((a, b) => a - b);
      const frames = times.length - 1; const s1 = window.__glStats;
      resolve({ fps: +(1000 * frames / (times.at(-1) - times[0])).toFixed(1), p95ms: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1),
        drawCallsPerFrame: Math.round((s1.calls - s0.calls) / frames), trianglesPerFrame: Math.round((s1.tris - s0.tris) / frames) });
    } };
    requestAnimationFrame(tick);
  }), ms);
}

(async () => {
  const browser = await chromium.launch({ args: [process.env.GPU === "1" ? "--enable-gpu" : "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const context = await browser.newContext({ viewport: { width: 1680, height: 1000 } });
  await context.addCookies([{ name: "refresh_token", value: refresh, domain: "127.0.0.1", path: "/" }]);
  await context.addInitScript(() => window.localStorage.setItem("lm:hasSession", "1"));
  await context.addInitScript(() => {
    const stats = (window.__glStats = { calls: 0, tris: 0 });
    const tri = (mode, count, inst = 1) => { stats.calls++; if (mode === 4) stats.tris += (count / 3) * inst; };
    for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) {
      const p = C.prototype;
      const de = p.drawElements, da = p.drawArrays;
      p.drawElements = function (m, c, t, o) { tri(m, c); return de.call(this, m, c, t, o); };
      p.drawArrays = function (m, f, c) { tri(m, c); return da.call(this, m, f, c); };
      if (p.drawElementsInstanced) { const di = p.drawElementsInstanced; p.drawElementsInstanced = function (m, c, t, o, n) { tri(m, c, n); return di.call(this, m, c, t, o, n); }; }
      if (p.drawArraysInstanced) { const dai = p.drawArraysInstanced; p.drawArraysInstanced = function (m, f, c, n) { tri(m, c, n); return dai.call(this, m, f, c, n); }; }
    }
  });
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message.slice(0, 200)}`));
  page.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text().slice(0, 200)}`); });
  page.on("response", (r) => { if (r.url().includes("/api/") && r.status() >= 400) problems.push(`${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, "")}`); });
  const glbs = new Set();
  page.on("response", (r) => { if (/\.glb(\?|$)/.test(r.url())) glbs.add(`${r.status()} ${r.url().split("?")[0].split("/").pop()}`); });

  const t0 = Date.now();
  await page.goto(`${BASE}/dashboard/3d`);
  const panel = page.getByRole("complementary", { name: "Room layers, capacity and alarms" });
  
  await panel.waitFor({ timeout: 120000 });
  await page.getByText("400 placed stations").waitFor({ timeout: 120000 });
  const loadS = (Date.now() - t0) / 1000;
  await page.waitForTimeout(8000);
  await page.screenshot({ path: `${DIR}/01-live-room-400.png` });
  const roomFps = await fps(page);
  const walls = await panel.locator("label.dcim-layer").filter({ hasText: "Walls & doors" }).getAttribute("title");
  const floor = await panel.getByTestId("room-floor-load").textContent();

  await page.getByRole("searchbox", { name: /Search/ }).fill("Rack FULL 48U");
  await page.getByRole("searchbox", { name: /Search/ }).press("Enter");
  await page.locator(".dcim-sidebar").getByRole("button", { name: "3D Rack" }).first().click();
  const dialog = page.getByRole("dialog", { name: /Rack FULL 48U/ });
  await dialog.waitFor({ timeout: 60000 });
  await page.waitForTimeout(10000);
  const size = await dialog.getByTestId("rack-size").textContent();
  await page.screenshot({ path: `${DIR}/02-live-rack-48u.png` });
  const rackFps = await fps(page);
  const parts = dialog.getByRole("group", { name: "Moving parts" });
  const buttons = await parts.getByRole("button").allTextContents();
  const doorResults = [];
  for (const name of buttons.filter((b) => /door/i.test(b)).slice(0, 4)) {
    await parts.getByRole("button", { name, exact: true }).click();
    await page.waitForTimeout(1500);
    doorResults.push(`${name} → ${(await parts.getByRole("status").textContent().catch(() => "")) || "ok"}`);
  }
  await page.screenshot({ path: `${DIR}/03-live-rack-doors.png` });
  console.log(JSON.stringify({ loadS, roomFps, walls, floor, size, rackFps, buttons, doorResults, glbs: [...glbs].slice(0, 20), problems: problems.slice(0, 20) }, null, 1));
  await browser.close();
})().catch((e) => { console.error("FAILED", e.message); process.exit(1); });
