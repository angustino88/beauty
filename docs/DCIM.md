# DCIM cabinets and lab equipment

In **Spaces → 3D models** (`/spaces/3d-models`), select **Upload** and search **Built-in cabinet** by name or family. Selecting a preset generates a GLB in your browser in standard meter coordinates (1U = 44.45 mm; 600 or 800 mm cabinet width; 1,000–1,200 mm cabinet depth). Inspect the preview, adjust its name or placement, then select **Add to library**. The preview does not upload anything. Existing permissions, validation and duplicate handling apply. You can also choose a GLB file from disk.

Choose a saved model in the station editor or set it as a default under **Catalog defaults**. Inspect the result in the existing dashboard at `/dashboard/3d`. Presets describe visual appearance only: authoritative U height, power, weight, port counts, inventory records and telemetry come from the backend's equipment and product-model data. Existing saved GLBs keep their original appearance. To use a revised design, add the new preset to the library and select it for the station.

## Articulated moving parts (`StorageSpec`)

Generated cabinets and rack assemblies include named moving parts (`door_front`, `door_rear`, `panel_left`, `panel_right`, and per-slot `tray_U<n>` / `rail_U<n>`) and embed a v1 `StorageSpec` into the GLB's `asset.extras.labmango_storage` JSON metadata during export.

When uploaded to `POST /api/labs/visual-model-assets`, the backend automatically parses and validates `asset.extras.labmango_storage` and persists it on `VisualModelAsset.storage_spec`. Opening a station that uses the uploaded asset in **StorageInspector** animates the doors, panels and trays through `ArticulatedModel`.

## Lab devices and computers

Choose **Spaces → 3D models → Upload → Browse lab devices and computers** for the thirty standalone models below. Filter by family or search by name. Open a model to orbit it, inspect its front, rear and top, or download the GLB. Choose **Use device** and then **Add to library** to save a copy. Default reference names for laptops and mini PCs appear under **IT**. Lab instruments and boards appear under **Embedded**. Custom names follow the existing library naming rules.

| Family | Devices |
| --- | --- |
| Laptops | 13-inch ultrabook, 16-inch creator laptop, 16-inch performance laptop, 16-inch engineering laptop, 16-inch slim laptop |
| Mini PCs | Compact desktop, Desktop compute cube, Mini performance PC, Small-form-factor PC, Tiny desktop PC |
| Development boards | MCU dev board, FPGA development kit, Linux dev board, motor control dev board, sensor development kit |
| Interfaces | JTAG debugger, logic analyzer, CAN FD interface, USB protocol analyzer, serial breakout box |
| Measurement | Mixed-signal oscilloscope, waveform generator, bench multimeter, spectrum analyzer, LCR meter |
| Power and I/O | Triple DC power supply, electronic load, source-measure unit, battery simulator, HIL I/O module |

Select **Laptops** or **Mini PCs** to inspect a computer. **Close lid** and **Open lid** set the laptop pose for standalone downloads and library uploads. Rack trays always hold closed laptops, which reserve 1U. These models illustrate appearance only; dimensions, port layouts and finishes are approximate.

Each standalone device GLB contains 4,096-pixel-wide artwork and separate three-dimensional hardware. Texture height follows the surface aspect ratio. Readings and component layouts are illustrative.

![Five laptops and five mini PCs in the device gallery](dcim/computers.jpg)

![Twenty embedded lab models](dcim/embedded.jpg)

[MCU board close-up](dcim/el-mcu.jpg) · [Oscilloscope close-up](dcim/el-oscilloscope.jpg)

## Visual rack templates

In **Spaces → 3D models → Upload**, choose **Configure a rack**. The editor offers ten compatible frames from the cabinet library. Each starts partially populated so there is space to arrange visual presets. Search for **embedded** in the equipment picker to see the twenty lab devices, search for **computer** to see the ten computers, or clear the search to include all forty devices.

1. Select **Open door** or click the glass door in the 3D view.
2. Pick a device and its lowest rack unit. Click a slot in the 3D view, select a row in the elevation, or use **Start unit** on mobile. U1 is at the bottom. The editor checks depth, height and overlap.
3. Select **Pull out tray**, then **Install**. To replace a preset, pull out an occupied tray, choose **Remove**, then select a device that fits.
4. Select **Slide in** before moving to another slot or closing the door.
5. Choose **Use rack** to preview the assembled GLB, or **Use device** for the selected standalone device. **Add to library** saves the file. Open a saved assembly and choose **Configure a copy** to edit a new visual template copy. The original stays in place.

| Height | Devices |
| --- | --- |
| 1U | Ethernet switch |
| 2U | Rack server, optical router |
| 3U | NVMe shelf |
| 4U | GPU accelerator, microserver cluster, disk enclosure, rectifier module, battery module |
| 5U | Signal analyzer |

![Open compute rack with the GPU accelerator on its tray at U21–24](dcim/rack.jpg)

[Mobile view](dcim/rackmobile.jpg)

**Export rack** saves the assembly with its door closed and trays retracted. The GLB stores `userData.rackLayout` strictly as a **visual template** for **Configure a copy** (not inventory), alongside `asset.extras.labmango_storage` for `ArticulatedModel`. Live rack mounting, inventory assignments, capacity and telemetry stay with `RackInspector` and the backend placement API.

## 32 cabinet presets

| Family | Models |
| --- | --- |
| Compute | Compute rack, GPU cluster, Blade chassis, Edge server, HPC sled cluster, Cold plate compute, Microserver pod |
| Storage | Disk array, NVMe flash array, Tape library, Archive drawers |
| Network | Core switch, Fiber patch, Spine chassis, Optical transport, Copper cross-connect |
| Power | Modular UPS, Power cabinet, Telecom rectifier, Battery string, Transfer switch, Power analyzer, Load bank |
| Cooling | In-row cooler, Liquid CDU, Fan wall, Heat exchanger, Coolant manifold |
| Control | KVM console, PLC automation, Instrument stack, Timing reference |

![All 32 cabinet designs rendered from exported GLBs](dcim/catalog.jpg)

## Detail levels

The close-up viewer and standalone GLB exports draw fresh artwork at full resolution (4,096 px wide). The rack template editor uses 2,048-pixel-wide textures for devices in an assembled rack and reuses each device type's mesh and texture. Existing saved files keep their original detail until a new version is added to the library.

## Verification

- `npm run typecheck` — TypeScript project build checks.
- `npm run lint` — ESLint checks across the codebase.
- `npm test` — Node unit tests including cabinet catalog dimensions, rack fit/overlap validation, `readRackDraft` malformed input handling, `StorageSpec` generation and GLB metadata injection, and upload modal preview timeout/auto-fill state.
- `npm run test:e2e` — Playwright end-to-end tests against a mocked `/api/labs/visual-model-assets` API, covering preset selection and upload, **Configure a copy**, preview timeout fallback, mobile upload viewport, and `StorageInspector` articulation.
- `npm run build && npm run check:budget` — Production bundle build and entry chunk size budget check.
