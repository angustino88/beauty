# Prompt: Extend main's rack inspector into a professional, articulated DCIM rack

## Role
You are a senior engineer working on a React 19, TypeScript, three.js and @react-three/fiber DCIM frontend. You know how real racks are built: EIA-310 rack units, front and rear rails, sliding rails, shelves, 0U power strips (PDUs), blanking panels, and doors and side panels. You extend existing code rather than build a parallel version, and you check your work in a real browser.

## Ground rules
- **Repository:** `angustino88/beauty` (frontend only). Base the work on `main`. The backend is a separate service, reached only through `/api/labs/...`. Its contract is `openapi/openapi-full.json`, and the generated client is `src/shared/api/generated/api.ts`.
- **The backend is the source of truth** for stations, equipment, rack placement and capacity. Never keep rack layouts only in the browser or only inside a GLB.
- **New backend fields:** if a feature needs a field the API doesn't have, do not invent it on the client.
  - Write it up in `docs/dcim-api-requests.md`: endpoint, field, type, meaning, and an example.
  - Build the UI so it degrades cleanly when the field is missing, for example by hiding the control or showing "not configured".
  - Then continue.
- **Built-in 3D models come from the backend**, not the frontend. They are built in `lab-mango` (`core/labs/features/visual_models/reference_models.py`) and seeded into the library by `seed_reference_models` (see `dcim-backend-reference-models-prompt.md`). Do not build 3D presets in the browser. PR #85 was merged as frontend-only: its earlier browser generator, `RackEditor`, `userData.rackLayout` and animation code were removed before merging. Do not bring them back.
- **Prerequisite:** the backend library must be seeded (`python manage.py seed_reference_models --library-only`) in the environment you test against. Without it there are no rack shells to render.
- **Contract with backend rack shells:**
  - the model faces +Z and stands on y = 0, with no equipment baked into the shell;
  - the shell's GLB stores its rail span in `asset.extras.labmango_rack` (`schema_version: 1`, `units`, `u_bottom_m`, `u_top_m`); the overall height is U × 44.45 mm + 2 × 90 mm (42U 2047 mm, 45U 2180 mm, 48U 2313 mm);
  - the dashboard reads it with `readRackZone` and places units with `rackLayout` (`models/rackZone.ts`), as `RackUnits` in `StationModel.tsx` already does. GLBs without the zone (uploads, the legacy `server-rack`) fall back to the 7%–93% band.

  Keep this contract and reuse those two functions everywhere units are placed. Report any mismatch as a backend fix; do not work around it on the frontend.

## What main already has (extend it, don't replace it)

| Area | Existing code |
| --- | --- |
| Rack view and mounting | `components/scene/RackInspector.tsx`: iso, front and rear views; equipment drawn as boxes colored by category; mount and unmount through `useGetRackMountCandidatesQuery`, `useMountRackEquipmentMutation` and `useUnmountRackEquipmentMutation` |
| Placement data | `MountRackEquipmentPayload { station_id, rack_unit, rack_unit_height, rack_face: 'front' \| 'rear' }`, and `IDashboardRackItem` (equipment_id, sku, name, category, power_draw_w, rack_unit, rack_unit_height, rack_face) in `spaces/room/types.ts` |
| Capacity | `IDashboardStationCapacity` (rack_units and rack_units_used, power capacity, reserved and installed, max_load_kg and load_installed_kg, network ports); `utils/dcimMetrics.ts` (`findContiguousFreeU`, `matchCapacityPlan`, `deriveStationAlerts`, `computeRoomRollup`) |
| Power and failover | `utils/dcimSimulation.ts`: `simulateDcimState`, `traceTopologyCircuit`, station failover states (nominal, spof, failover, blackout, unfed) |
| Moving parts | `StorageSpec` on each visual model asset (`models/api.ts`): compartments (drawer, shelf, locker, tray) and actuators (`slide` or `hinge` on an axis, with `travel_m` or `open_angle_deg`, and `covers_compartments`). Animated by `components/scene/ArticulatedModel.tsx` and inspected in `StorageInspector.tsx` |
| Rack rails | `models/rackZone.ts`: `readRackZone(extras)` and `rackLayout(units, height, zone, scale, floor)`; `ImportedModel` passes a `RackFit { zone, scale, floor }` to its children |
| 3D model library | `/api/labs/visual-model-assets`. Models are assigned per station type, equipment category, product model, station or equipment, and inherited through `models/resolve.ts`. `StationModel.tsx` falls back to `SchematicStationModel` when no model is assigned |

## Goal
Make the rack inspector look and behave like a professional DCIM rack:
- real dimensions;
- front and rear doors, side panels, and rails, shelves and trays that open, close, slide and fold;
- equipment drawn with its own 3D model, mounted the way it is in reality;
- every change saved through the existing placement API, with capacity, power and failover feedback.

## Requirements

### 1. Real rack geometry in `RackInspector`
- Replace the fixed `RACK_W`, `RACK_H` and `RACK_D` constants with dimensions from the station:
  - `layout.width_mm`, `depth_mm` and `height_mm`, and `capacity.rack_units`;
  - fallback defaults of 600 × 1200 mm and 42U.
- Use 1U = 44.45 mm, and convert millimeters to the scene the same way the room view does. Rail positions come from `rackLayout`, not from new constants.
- The station's `height_mm` and a backend shell's real height can differ. Draw the shell at its own size and fit the rails from its zone; flag a mismatch in the detail panel instead of stretching the model.
- Draw the front and rear rails with U numbers and cage-nut holes, and the rail depth.
- When a station has an assigned rack GLB, render it through `ImportedModel` or `ArticulatedModel`. Keep the schematic rack as the fallback.

### 2. Moving parts through `StorageSpec` (no new animation system)
- Model rack moving parts as `StorageSpec` actuators so the existing `ArticulatedModel` drives them:
  - front door: hinge on y, about 110°, left or right hand;
  - rear door: single or split leaves;
  - removable side panels: slide, then hide;
  - sliding rails and trays: slide on z, with `travel_m`;
  - fixed and sliding shelves;
  - KVM drawer: slide, plus a hinged screen.
- The schema is owned by the backend (`storage_spec.py`, v1: compartments are drawer, shelf, locker or tray; actuators are slide or hinge). Doors and trays come from backend reference models. Do not change the schema on the frontend.
- What the backend shells already have: a `door_front` hinge at 110°, a `door_rear` hinge (split into `door_rear_left` and `door_rear_right` on 800 mm racks), and `panel_left` and `panel_right` as separate nodes with no actuator. Drive the doors from their spec; the side panels stay static until a v2 `detach` exists.
- Needs beyond v1 (`detach` for side panels, `snap_deg[]`, `requires`, and a hinge for non-storage parts such as a laptop lid) go into `docs/dcim-api-requests.md` as v2 schema requests. Until then, side panels stay static.
- Physical rules, enforced in one pure module with unit tests:
  - a rail or tray can't extend while the door covering it is closed;
  - a door can't close while anything in front of it is extended;
  - only one device per rail pair is out at a time.
  - Show the reason whenever an action is blocked.
- Motion must be interruptible and reversible. Use the easing `ArticulatedModel` already has, or improve it there, so `StorageInspector` benefits too.
- Interaction: click or drag a door handle or a device front, buttons for each part, and keyboard access.

### 3. Render backend reference models in the rack
- **Rack shell:** render the station's resolved model through `ImportedModel`, or through `ArticulatedModel` when it has a `storage_spec`. The backend has 18 sized shells, `{server|network}-rack-{42|45|48}u-{600|800}x{1000|1070|1200}` (network means 800 mm wide), plus the legacy `server-rack`. Place rails and units with `readRackZone` and `rackLayout`, using the real `rack_units`. `ArticulatedModel` does not read the zone today; extend it to give its children the same `RackFit` as `ImportedModel`, so a shell with moving doors keeps correct rails.
- **Mounted equipment:** draw each mounted item with its own resolved visual model (the equipment's model, else its product model's, else its category's), fitted to `rack_unit_height × 44.45 mm` at its `rack_unit` and `rack_face`. Fall back to the colored box when it has no model.
  - The room mapping's rack items (`IDashboardRackItem`) have no model today. Request `visual_model_id` and the resolved model URL for each rack item in `docs/dcim-api-requests.md`.
  - Render models for rack items only when the backend sends them.
- **Rack-mount device conventions** (from the backend): 482.6 mm wide including ears, the ear plane at z = 0, and a height of U × 44.45 mm − 0.8 mm. Align them to the rails without scaling the depth.
- **Moving parts:** if a shell or device carries a `storage_spec` (doors, trays), its moving parts come from the GLB's node names. The dashboard only animates them.

### 4. Mounting types on top of the placement API
- Use the existing `rack_face` front and rear values. Handle half-depth devices on both faces sharing a U when their depths don't collide.
- Add support for `mount_type`: rails, shelf, ears or zero-U, plus an optional `zero_u_side` and an optional `shelf_offset_mm`.
  - These need backend fields, so write them up in the API requests doc.
  - Until the backend has them, treat every item as mounted on rails.
- Blanking panels: draw them in empty U as a display option. Don't store them unless the backend adds them.
- Validation:
  - reuse `findContiguousFreeU` and the server's mount candidates;
  - add depth clearance, weight against `max_load_kg`, power against `power_capacity_w` per feed, and a warning when heavy equipment sits high.
  - The server stays the final authority; show its errors with `getApiErrorMessage`.

### 5. Editor UX inside `RackInspector`
- Drag a mount candidate onto a U. A highlight shows a valid or invalid position, with the reason when invalid.
- Move a device to another U and unmount it, each through the API with optimistic updates and rollback on error.
- Undo for the last move, done as a reverse API call.
- Detail panel per device: name, SKU, category, U range, face, power draw, and feed A/B status from `simulateDcimState`.
- Rack summary: U, power, weight and ports, from the existing capacity fields.
- Views: front, rear, iso and an X-ray view with doors and side panels see-through. Exports: SVG elevation drawings of the front and rear.

### 6. Quality
- Follow the repo's code style: double quotes and semicolons. Keep TypeScript strict, with no `any`.
- Keep the React Compiler and on-demand rendering that main already uses.
- Release (dispose) every geometry, material and texture when no longer used.
- A fully populated 48U rack must run at 60 fps on a mid-range laptop.
- Unit tests go next to the code (`*.test.ts`, run with `npm test`). Playwright end-to-end tests go in `e2e/`, with mocked `/api/labs` responses.

## How to deliver
Deliver in phases. Make one commit per phase, and keep `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` passing after each one.
1. Real dimensions and rails in `RackInspector`, plus rendering of assigned GLBs.
2. Rack actuators in `StorageSpec`, the rules module, and `ArticulatedModel` improvements.
3. Backend rack shells and models for mounted equipment rendered in the inspector and the room, following the shell contract (`labmango_rack` zone) and falling back to boxes.
4. Front and rear and half-depth mounting, the validation checks, and the API requests doc.
5. Drag-and-drop editing, the detail panel, X-ray view and SVG export.

For each phase:
- Run the app in Chromium against mocked API responses.
- Take screenshots of the key states: door open and closed, a rail extended, a side panel removed, a rejected placement, and the rear view.
- Write a short report covering what changed, what you tested, and what is still not verified, such as live backend calls.

## Done when
- `RackInspector` draws the real rack size. Doors, panels, rails, shelves and the KVM drawer move through `StorageSpec` and `ArticulatedModel` and follow the rules.
- Mounting, moving and unmounting go through the existing API and survive a reload. Nothing about layout is stored only on the client.
- Capacity, power and failover feedback uses the existing metrics and simulation.
- `docs/dcim-api-requests.md` lists every backend field this work needs. The UI works without those fields.
- CI passes, and there are screenshots for each phase.
