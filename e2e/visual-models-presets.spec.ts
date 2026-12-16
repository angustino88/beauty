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

    return route.fulfill({
      json: { data: [], meta: { pagination: { count: 0 } } },
    });
  });

  return { uploads };
}

function triangle(name: string, depth = 1) {
  const json = JSON.stringify({
    asset: { version: "2.0" },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    buffers: [{ byteLength: 36 }],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: "VEC3",
      min: [0, 0, 0], max: [1, 1, depth] }],
  });
  const length = Math.ceil(json.length / 4) * 4;
  const buffer = Buffer.alloc(length + 64, 32);
  buffer.write("glTF");
  buffer.writeUInt32LE(2, 4);
  buffer.writeUInt32LE(buffer.length, 8);
  buffer.writeUInt32LE(length, 12);
  buffer.write("JSON" + json, 16);
  buffer.writeUInt32LE(36, 20 + length);
  buffer.writeUInt32LE(0x004e4942, 24 + length);
  [0, 0, 0, 1, 0, 0, 0, 1, depth].forEach((n, i) => buffer.writeFloatLE(n, length + 28 + i * 4));
  return { name, mimeType: "model/gltf-binary", buffer };
}

test("preview and save a manual upload", async ({ page }) => {
  const { uploads } = await setupMockedApp(page);
  await page.goto("/spaces/3d-models");
  await page.getByRole("button", { name: "Upload" }).first().click();
  const file = triangle("Triangle.glb");
  await page.getByLabel("GLB file").setInputFiles(file);
  const save = page.getByRole("button", { name: "Add to library" });
  await expect(save).toBeEnabled({ timeout: 15_000 });
  await expect(page.getByText(/Preview timed out/)).toHaveCount(0);
  await save.click();
  await expect.poll(() => uploads.length).toBe(1);
  expect(uploads[0]).toMatchObject({ name: "Triangle", rotation: 0, surface: 1 });
  expect(uploads[0].glb).toEqual(file.buffer);
});

test("repeat selections update automatic names and preserve typed names", async ({ page }) => {
  await setupMockedApp(page);
  await page.goto("/spaces/3d-models");
  await page.getByRole("button", { name: "Upload" }).first().click();
  const input = page.getByLabel("GLB file");
  const name = page.getByLabel("Name", { exact: true });
  for (const label of ["First", "Second", "Second"]) {
    await input.setInputFiles(triangle(label + ".glb"));
    await expect(input).toHaveValue("");
    await expect(name).toHaveValue(label);
  }
  await name.fill("Personal");
  await input.setInputFiles(triangle("Third.glb"));
  await expect(page.getByText(/Third.glb/)).toBeVisible({ timeout: 15_000 });
  await expect(name).toHaveValue("Personal");
});

test("preview timeout fallback marks preview as failed when WebGL is unavailable", async ({
  page,
}) => {
  test.setTimeout(45_000);
  // Disable WebGL contexts so ModelPreview cannot render or emit onLoaded.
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

  await page.getByLabel("GLB file").setInputFiles(triangle("Timeout.glb"));
  await expect(page.getByText("Preparing preview…")).toBeVisible();
  const save = page.getByRole("button", { name: "Add to library" });
  await expect(save).toBeDisabled();
  await page.clock.fastForward(11_000);
  await expect(page.getByText(/Preview timed out/)).toBeVisible();
  await expect(save).toBeEnabled();
});

test("an invalid bounding box blocks saving until a valid file replaces it", async ({ page }) => {
  await setupMockedApp(page);
  await page.goto("/spaces/3d-models");
  await page.getByRole("button", { name: "Upload" }).first().click();
  const input = page.getByLabel("GLB file");
  await input.setInputFiles(triangle("Flat.glb", 0));
  await expect(page.getByText(/The model could not render/)).toBeVisible({ timeout: 15_000 });
  const save = page.getByRole("button", { name: "Add to library" });
  await expect(save).toBeDisabled();
  await input.setInputFiles(triangle("Replacement.glb"));
  await expect(save).toBeEnabled({ timeout: 15_000 });
  await expect(page.getByText(/The model could not render/)).toHaveCount(0);
});
