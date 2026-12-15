# DCIM cabinet models

In **Spaces → 3D models** (`/spaces/3d-models`), select **Upload** and search **Built-in cabinet** by name or family. Selecting a preset generates a GLB in your browser. Inspect the preview, adjust its name or placement, then select **Add to library**. The preview does not upload anything. Existing permissions, validation and duplicate handling apply. You can also choose a GLB file from disk.

Choose a saved model in the station editor or set it as a default under **Catalog defaults**. Inspect the result in the existing dashboard at `/dashboard/3d`. The preset dimensions, front panels, indicator lights and cables are illustrations. Use inventory records and telemetry for actual specifications and readings. Existing saved GLBs keep their original appearance. To use a revised design, add the new preset to the library and select it for the station.

## Mount equipment in a rack

In **Spaces → 3D models → Upload**, choose **Configure a rack**. The editor offers ten compatible frames from the cabinet library. Each starts partially populated so there is space to install more equipment. The original cabinet presets remain available.

1. Select **Open door** or click the glass door in the 3D view.
2. Pick a device and its lowest rack unit. Click a slot in the 3D view, select a row in the elevation, or use **Start unit** on mobile. U1 is at the bottom. The editor checks depth, capacity and overlap.
3. Select **Pull out tray**, then **Install**. To replace equipment, pull out an occupied tray, choose **Remove**, then select a device that fits.
4. Select **Slide in** before moving to another slot or closing the door.
5. Choose **Use rack** to preview the assembled GLB, or **Use device** for the selected standalone device. **Add to library** saves the file. Open a saved assembly and choose **Configure a copy** to edit a new version. The original stays in place.

| Height | Devices |
| --- | --- |
| 1U | Ethernet switch |
| 2U | Rack server, optical router |
| 3U | NVMe shelf |
| 4U | GPU accelerator, microserver cluster, disk enclosure, rectifier module, battery module |
| 5U | Signal analyzer |

![Open compute rack with the GPU accelerator on its tray at U21–24](dcim/rack.jpg)

[Mobile view](dcim/rackmobile.jpg)

**Export rack** saves the assembly with its door closed and trays retracted. The GLB stores the layout, named parts and individual device meshes. Door and tray controls run in the rack editor. Ordinary model previews and the dashboard display the saved pose. Rack layouts are visual models and do not create inventory records, assign real equipment or change live storage compartments.

In the development demo, select **A01 → Configure rack** or open a compatible model in **Model library**. **Save layout** keeps the layout in this browser for the selected station and model. A standalone library configuration is separate from each station.

## 32 presets

| Family | Models |
| --- | --- |
| Compute | Compute rack, GPU cluster, Blade chassis, Edge server, HPC sled cluster, Cold plate compute, Microserver pod |
| Storage | Disk array, NVMe flash array, Tape library, Archive drawers |
| Network | Core switch, Fiber patch, Spine chassis, Optical transport, Copper cross-connect |
| Power | Modular UPS, Power cabinet, Telecom rectifier, Battery string, Transfer switch, Power analyzer, Load bank |
| Cooling | In-row cooler, Liquid CDU, Fan wall, Heat exchanger, Coolant manifold |
| Control | KVM console, PLC automation, Instrument stack, Timing reference |

![All 32 cabinet designs rendered from exported GLBs](dcim/catalog.jpg)

## Sample rooms

Run `npm run dev` and open `/dcim.html`. The arrows by the room name cycle through three halls with sample readings. Select a station and choose **Change model** or browse **Model library** directly. Search by family or model and inspect the front, rear and top.

**Export GLB** saves the selected model with an embedded 2,048 × 4,096 faceplate. **Apply** saves a station preference for the demo in this browser. It never changes a real station. Each room renders only its own cabinets and uses smaller textures. The demo is excluded from the production entry.

![Sample data hall](dcim/room.jpg)

![Coolant manifold in the demo library](dcim/model-library.jpg)

## Verification

- Run `node --experimental-strip-types --test src/features/interactive-dashboard/cabinets/rack.test.ts` for rack fit, capacity and metadata tests.
- With the development server and Playwright Chromium, run `node scripts/check-rack.mjs` to verify the ten devices, a mixed assembly, a full rack and an empty frame. Add `--thumbs` to rebuild the equipment images.
- Run `node scripts/check-rack-ui.mjs` for door, tray, install, removal and local persistence checks across desktop and mobile.
- Run `node scripts/check-rack-library.mjs` to check upload and reconfiguration with a mocked library API.
- Run `node --experimental-strip-types --test src/features/interactive-dashboard/cabinets/catalog.test.ts` to check model matching, coverage and station IDs.
- With the development server running and Playwright Chromium installed, run `node scripts/check-dcim.mjs` to check desktop and mobile controls, room switching, search, export and local preferences.
- Run `node scripts/check-cabinet-exports.mjs` to generate every GLB, validate it against the library limits and load it back into Three.js. The test checks transformed bounds, meshes and embedded texture dimensions. Add `--thumbs` to refresh the WebP previews after all checks pass.
- Set `DCIM_URL` for a different development URL or `CHROMIUM_PATH` for a system browser.
