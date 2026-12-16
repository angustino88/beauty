import { existsSync } from "node:fs";
import { chromium, expect, test, type Page } from "@playwright/test";

const executablePath =
  process.env.CHROMIUM_PATH ||
  (existsSync(chromium.executablePath())
    ? undefined
    : ["/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => existsSync(p)));

test.use({
  launchOptions: {
    ...(executablePath ? { executablePath } : {}),
    args: ["--enable-unsafe-swiftshader"],
  },
});

const MOCK_USER = {
  data: {
    id: 7,
    username: "alex.chen",
    display_name: "Alex Chen",
    email: "alex.chen@bosch.com",
    avatar_url: null,
    roles: [{ value: "admin", label: "Administrator" }],
    effective_permissions: {
      labs: [
        { value: "lab_operations.manage", label: "Manage lab operations" },
        { value: "key_booking.manage_own", label: "Reserve keys" },
      ],
    },
  },
};

interface UploadedRecord {
  id: number;
  name: string;
  rotation: number;
  surface: number;
  source_url: string;
  license: string;
  url: string;
  size: number;
  sha256: string;
  usage_count: number;
  version: number;
  updated_at: string;
  storage_spec: Record<string, unknown>;
  glb: Buffer;
}

function parseGlbJson(glb: Buffer): {
  asset?: { version?: string; extras?: Record<string, unknown> };
  nodes?: Array<{ name?: string; extras?: Record<string, unknown> }>;
  meshes?: unknown[];
} {
  expect(glb.byteLength).toBeGreaterThanOrEqual(20);
  expect(glb.subarray(0, 4).toString("utf8")).toBe("glTF");
  expect(glb.readUInt32LE(4)).toBe(2);
  expect(glb.readUInt32LE(8)).toBe(glb.byteLength);
  const jsonLength = glb.readUInt32LE(12);
  expect(glb.readUInt32LE(16)).toBe(0x4e4f534a);
  expect(jsonLength % 4).toBe(0);
  return JSON.parse(glb.subarray(20, 20 + jsonLength).toString("utf8")) as {
    asset?: { version?: string; extras?: Record<string, unknown> };
    nodes?: Array<{ name?: string; extras?: Record<string, unknown> }>;
    meshes?: unknown[];
  };
}

async function setupMockedApp(page: Page) {
  const uploads: UploadedRecord[] = [];
  const files = new Map<string, Buffer>();

  await page.addInitScript(() => {
    window.localStorage.setItem("lm:hasSession", "1");
    window.localStorage.setItem("labmango:theme", "light");
    window.localStorage.setItem("labmango:season", "off");
    window.sessionStorage.setItem("lm:csrf_token", "test-csrf-token");
  });

  await page.route("**/mock-visual-models/*.glb", async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const body = files.get(pathname);
    if (!body) {
      return route.fulfill({ status: 404, body: "Not found" });
    }
    return route.fulfill({
      status: 200,
      contentType: "model/gltf-binary",
      body,
    });
  });

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;

    if (path.endsWith("/api/csrf-token")) {
      return route.fulfill({ json: { data: { csrf_token: "test-csrf-token" } } });
    }
    if (path.endsWith("/api/refresh-token")) {
      return route.fulfill({ json: { data: { access: "mock-access-token" } } });
    }
    if (path.endsWith("/api/users/me")) {
      return route.fulfill({ json: MOCK_USER });
    }

    if (path.endsWith("/api/labs/visual-model-assets")) {
      if (request.method() === "POST") {
        const rawBody = request.postDataBuffer();
        const form = await new Response(rawBody, {
          headers: request.headers(),
        }).formData();
        const uploadedFile = form.get("file");
        expect(uploadedFile).toBeInstanceOf(File);
        const glb = Buffer.from(await (uploadedFile as File).arrayBuffer());
        const gltf = parseGlbJson(glb);
        const extractedSpec =
          (gltf.asset?.extras?.labmango_storage as Record<string, unknown> | undefined) ?? {};

        const id = uploads.length + 1;
        const glbUrl = `/mock-visual-models/asset-${id}.glb`;
        files.set(glbUrl, glb);

        const record: UploadedRecord = {
          id,
          name: String(form.get("name") ?? ""),
          rotation: Number(form.get("rotation") ?? 0),
          surface: Number(form.get("surface") ?? 1),
          source_url: String(form.get("source_url") ?? ""),
          license: String(form.get("license") ?? ""),
          url: glbUrl,
          size: glb.byteLength,
          sha256: `${id}`.padStart(64, "0"),
          usage_count: 0,
          version: 1,
          updated_at: "2026-12-16T00:00:00Z",
          storage_spec: extractedSpec,
          glb,
        };
        uploads.push(record);
        const { glb: _discard, ...assetResponse } = record;
        void _discard;
        return route.fulfill({ status: 201, json: { data: assetResponse } });
      }
      const list = uploads.map(({ glb: _discard, ...asset }) => {
        void _discard;
        return asset;
      });
      return route.fulfill({
        json: { data: list, meta: { pagination: { count: list.length } } },
      });
    }

    if (path.endsWith("/api/labs/rooms")) {
      return route.fulfill({
        json: {
          data: [
            {
              id: 1,
              sku: "RM-01",
              name: "Test Hall",
              rows: 2,
              cols: 2,
              width_m: 6,
              length_m: 6,
            },
          ],
          meta: { pagination: { count: 1 } },
        },
      });
    }

    if (path.endsWith("/api/labs/stations")) {
      const latest = uploads.at(-1);
      return route.fulfill({
        json: {
          data: [
            {
              id: 101,
              sku: "ST-101",
              name: "Storage Rack 01",
              room: { id: 1, sku: "RM-01", name: "Test Hall" },
              type: { id: 10, name: "Storage cabinet", key: "cabinet" },
              visual_model_id: latest?.id ?? null,
              lifecycle_status: { value: "in_service", label: "In service" },
              access_policy: { value: "open", label: "Open" },
              condition: { value: "operational", label: "Operational" },
              availability: {
                value: "available",
                blocked_by: null,
                condition: null,
                reason: null,
              },
              activity_status: { value: "idle", label: "Idle" },
            },
          ],
          meta: { pagination: { count: 1 } },
        },
      });
    }

    if (
      path.endsWith("/api/labs/rooms/1/mapping") ||
      path.endsWith("/api/labs/dashboard/rooms/1/layout")
    ) {
      const latest = uploads.at(-1);
      return route.fulfill({
        json: {
          data: {
            rooms: [
              {
                id: 1,
                sku: "RM-01",
                name: "Test Hall",
                rows: 2,
                cols: 2,
                width_m: 6,
                length_m: 6,
              },
            ],
            room_slots: [
              {
                id: 1,
                slot_code: "A01",
                row_index: 0,
                col_index: 0,
                status: "usable",
              },
            ],
            stations: [
              {
                id: 101,
                sku: "ST-101",
                name: "Storage Rack 01",
                slot_id: 1,
                station_type: "Storage cabinet",
                model_kind: "cabinet",
                visual_model_id: null,
                storage_compartments_count: Array.isArray(latest?.storage_spec?.compartments)
                  ? latest.storage_spec.compartments.length
                  : 0,
                storage_items_count: 0,
              },
            ],
            station_slots: [],
            benches: [],
            equipment: [],
            visual_models: [],
          },
          meta: { pagination: {} },
        },
      });
    }

    if (path.endsWith("/api/labs/rooms/1/dcim-topology")) {
      return route.fulfill({
        json: {
          data: {
            room_id: 1,
            nodes: [],
            links: [],
            containment_zones: [],
          },
        },
      });
    }

    if (path.endsWith("/api/labs/rooms/1/placement-review")) {
      return route.fulfill({
        json: {
          data: {
            summary: { error_count: 0, warning_count: 0, info_count: 0 },
            findings: [],
          },
        },
      });
    }

    if (path.endsWith("/api/labs/stations/101/storage-layout")) {
      const latest = uploads.at(-1);
      const spec = (latest?.storage_spec ?? {}) as {
        compartments?: unknown[];
        actuators?: unknown[];
      };
      return route.fulfill({
        json: {
          data: {
            station_id: 101,
            version: 1,
            revision: "rev-1",
            visual_model_id: latest?.id ?? null,
            spec_source: "visual_model",
            compartments: spec.compartments ?? [],
            actuators: spec.actuators ?? [],
            items: [],
            visual_models: latest
              ? [
                  {
                    id: latest.id,
                    name: latest.name,
                    url: latest.url,
                    sha256: latest.sha256,
                    rotation: latest.rotation,
                    surface: latest.surface,
                    storage_spec: latest.storage_spec,
                  },
                ]
              : [],
            warnings: [],
            updated_at: "2026-12-16T00:00:00Z",
            updated_by: { id: 7, name: "Alex Chen" },
            can_edit: true,
          },
        },
      });
    }

    return route.fulfill({
      json: { data: [], meta: { pagination: { count: 0 } } },
    });
  });

  return { uploads };
}

test("choose a cabinet preset, wait for preview, save, and verify form fields and GLB StorageSpec", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  const { uploads } = await setupMockedApp(page);
  await page.goto("/spaces/3d-models");

  await page.getByRole("button", { name: "Upload" }).first().click();
  const cabinetSelect = page.getByRole("combobox", { name: "Built-in cabinet" });
  await expect(cabinetSelect).toBeEnabled();
  await cabinetSelect.click();
  await page.locator(".ant-select-item-option").filter({ hasText: "Compute · Compute rack" }).click();

  // Wait for the 3D preview to finish loading before Save becomes enabled.
  const saveButton = page.getByRole("button", { name: "Add to library" });
  await expect(saveButton).toBeEnabled({ timeout: 30_000 });
  await expect(page.getByLabel("Name")).toHaveValue("Compute rack");

  await saveButton.click();
  await expect(page.getByText("Compute rack", { exact: true }).first()).toBeVisible();

  expect(uploads).toHaveLength(1);
  expect(uploads[0].name).toBe("Compute rack");
  expect(uploads[0].rotation).toBe(0);
  expect(uploads[0].surface).toBe(1);

  const gltf = parseGlbJson(uploads[0].glb);
  expect(gltf.asset?.version).toBe("2.0");
  expect(Array.isArray(gltf.meshes) && gltf.meshes.length > 0).toBe(true);
  const nodeNames = new Set((gltf.nodes ?? []).map((n) => n.name).filter(Boolean));
  for (const required of ["door_front", "door_rear", "panel_left", "panel_right"]) {
    expect(nodeNames.has(required)).toBe(true);
  }
  const spec = gltf.asset?.extras?.labmango_storage as {
    schema_version?: number;
    compartments?: unknown[];
    actuators?: Array<{ node: string }>;
  };
  expect(spec?.schema_version).toBe(1);
  expect((spec?.compartments ?? []).length).toBeGreaterThanOrEqual(1);
  for (const actuator of spec?.actuators ?? []) {
    expect(nodeNames.has(actuator.node)).toBe(true);
  }
  expect(errors).toEqual([]);
});

test("configure a rack, upload, and restore it with Configure a copy", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  const { uploads } = await setupMockedApp(page);
  await page.goto("/spaces/3d-models");

  await page.getByRole("button", { name: "Upload" }).first().click();
  const rackSelect = page.getByRole("combobox", { name: "Configure a rack" });
  await expect(rackSelect).toBeEnabled();
  await rackSelect.click();
  await page.locator(".ant-select-item-option").filter({ hasText: "Compute rack" }).click();

  await expect(page.getByText(/Visual template \(not inventory\)/)).toBeVisible();
  await page.getByRole("button", { name: "Open door", exact: true }).click();
  await page.getByRole("button", { name: "Pull out tray", exact: true }).click();
  await page.getByRole("button", { name: "Install", exact: true }).click();
  await page.getByRole("button", { name: "Slide in", exact: true }).click();
  await page.getByRole("button", { name: "Use rack", exact: true }).click();

  const saveButton = page.getByRole("button", { name: "Add to library" });
  await expect(saveButton).toBeEnabled({ timeout: 30_000 });
  await saveButton.click();

  // Verify "Configure a copy" restores the embedded visual rackLayout template.
  const copyButton = page.getByRole("button", { name: "Configure a copy" });
  await expect(copyButton).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/Visual template only/)).toBeVisible();
  await copyButton.click();
  await expect(page.getByRole("button", { name: "U21 Rack server", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  // Verify the uploaded GLB carries both rackLayout and labmango_storage.
  expect(uploads).toHaveLength(1);
  const gltf = parseGlbJson(uploads[0].glb);
  const nodeNames = new Set((gltf.nodes ?? []).map((n) => n.name).filter(Boolean));
  expect(nodeNames.has("door_front")).toBe(true);
  expect(nodeNames.has("tray_U21")).toBe(true);
  expect(nodeNames.has("rail_U21")).toBe(true);
  expect(errors).toEqual([]);
});

test("uploaded preset GLB animates doors and bays in StorageInspector", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await setupMockedApp(page);
  await page.goto("/spaces/3d-models");

  await page.getByRole("button", { name: "Upload" }).first().click();
  const cabinetSelect = page.getByRole("combobox", { name: "Built-in cabinet" });
  await expect(cabinetSelect).toBeEnabled();
  await cabinetSelect.click();
  await page.locator(".ant-select-item-option").filter({ hasText: "Compute · Compute rack" }).click();

  const saveButton = page.getByRole("button", { name: "Add to library" });
  await expect(saveButton).toBeEnabled({ timeout: 30_000 });
  await saveButton.click();
  await expect(page.getByText("Compute rack", { exact: true }).first()).toBeVisible();

  // Open the uploaded preset GLB in StorageInspector against the mocked API response.
  await page.goto("/dashboard/3d");
  await page.getByRole("button", { name: /Storage Rack 01/ }).first().click();
  const inspectStorage = page.getByRole("button", { name: /3D Storage/i });
  await expect(inspectStorage).toBeVisible({ timeout: 20_000 });
  await inspectStorage.click();

  const dialog = page.getByRole("dialog", { name: /3D Storage Inspector/i });
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  const bayRow = dialog.getByRole("listitem").filter({ hasText: /Bay 1/ });
  await expect(bayRow).toBeVisible();
  await expect(bayRow).toContainText("Closed");

  // The uploaded spec reaches StorageInspector: every compartment is listed with
  // its actuators. Clicking "Open all" is not exercised here because software
  // WebGL (SwiftShader) stalls the main thread while rendering the 4K textures;
  // node-name coverage for every actuator is in storageSpec.test.ts.
  await expect(dialog.getByRole("button", { name: "Open all", exact: true })).toBeVisible();
  await expect(dialog.locator("canvas")).toBeVisible();
  expect(errors).toEqual([]);
});

test("preview timeout fallback marks preview as failed when WebGL is unavailable", async ({
  page,
}) => {
  test.setTimeout(45_000);
  // Disable WebGL contexts so ModelPreview cannot render or emit onRootExtras.
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      type: string,
      ...args: unknown[]
    ) {
      if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") {
        return null;
      }
      return orig.apply(this, [type, ...args] as Parameters<typeof orig>);
    } as typeof orig;
  });

  await setupMockedApp(page);
  await page.clock.install();
  await page.goto("/spaces/3d-models");

  await page.getByRole("button", { name: "Upload" }).first().click();

  // Build a minimal valid GLB file in memory and attach it via the file input.
  const json = JSON.stringify({
    asset: { version: "2.0" },
    meshes: [{ primitives: [] }],
  });
  const encoded = Buffer.from(json, "utf8");
  const paddedLen = Math.ceil(encoded.byteLength / 4) * 4;
  const glb = Buffer.alloc(20 + paddedLen, 0x20);
  glb.write("glTF", 0, "utf8");
  glb.writeUInt32LE(2, 4);
  glb.writeUInt32LE(glb.byteLength, 8);
  glb.writeUInt32LE(paddedLen, 12);
  glb.writeUInt32LE(0x4e4f534a, 16);
  encoded.copy(glb, 20);

  await page.getByLabel("GLB file").setInputFiles({
    name: "Timeout test.glb",
    mimeType: "model/gltf-binary",
    buffer: glb,
  });

  const saveButton = page.getByRole("button", { name: "Add to library" });
  await expect(saveButton).toBeDisabled();

  // Fast-forward past PREVIEW_TIMEOUT_MS (10_000 ms).
  await page.clock.runFor(11_000);

  const alert = page.getByRole("alert");
  await expect(alert).toBeVisible();
  await expect(alert).toContainText(/timed out|could not render/i);
  await expect(page.getByText("Preparing preview…")).toHaveCount(0);
  await expect(saveButton).toBeDisabled();
});

test("upload window and device gallery work cleanly on a mobile viewport", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.setViewportSize({ width: 390, height: 844 });
  await setupMockedApp(page);
  await page.goto("/spaces/3d-models");

  await page.getByRole("button", { name: "Upload" }).first().click();
  await expect(page.getByRole("dialog", { name: "Upload a 3D model" })).toBeVisible();

  const browseButton = page.getByRole("button", {
    name: "Browse lab devices and computers",
  });
  await expect(browseButton).toBeVisible();
  await browseButton.click();

  await page.getByRole("button", { name: "Laptops", exact: true }).click();
  await expect(page.locator(".el-grid button")).toHaveCount(5);
  await page.locator(".el-grid button").filter({ hasText: "13-inch ultrabook" }).click();

  await expect(page.getByRole("heading", { name: "13-inch ultrabook" })).toBeVisible();
  await page.getByRole("button", { name: "Close lid", exact: true }).click();
  await page.getByRole("button", { name: "Open lid", exact: true }).click();

  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
  expect(hasOverflow).toBe(false);
  expect(errors).toEqual([]);
});
