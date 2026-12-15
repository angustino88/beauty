# DCIM cabinet models

Open **Spaces → 3D models** at `/spaces/3d-models`. In **Upload**, choose a **Built-in cabinet** to generate a GLB in your browser. Inspect the preview, adjust its name or placement, then select **Add to library**. Existing permissions, validation and duplicate handling apply. The preview does not upload anything. You can also choose a GLB file from disk.

Choose a saved model in the station editor or set it as a default under **Catalog defaults**. Inspect the result in the existing dashboard at `/dashboard/3d`. The preset dimensions, front panels, indicator lights and cables are illustrations. Use inventory records and telemetry for actual specifications and readings.

## Sample room

Run `npm run dev` and open `/dcim.html` to explore all twelve presets with sample data. Select a station, choose **Change model**, then inspect the front, rear or top. **Export GLB** saves the selected model with an embedded 2,048 × 4,096 faceplate. **Apply** saves a preference for the demo in this browser. It never changes a real station. The demo uses smaller textures in the room view and is excluded from the production entry.

![Sample room with twelve cabinet designs](dcim/room.jpg)

![In-row cooling cabinet in the demo library](dcim/model-library.jpg)

## Checks

Run `node --experimental-strip-types --test src/features/interactive-dashboard/cabinets/catalog.test.ts` to check the catalog. With the development server running and Playwright Chromium installed, run `node scripts/check-dcim.mjs` to exercise the room, inspect the GLB texture, and verify demo preferences. Set `DCIM_URL` for a different development URL or `CHROMIUM_PATH` for a system browser.
