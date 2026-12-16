# DCIM: backend fields the frontend still needs

The backend is the source of truth. This list names fields the DCIM views would use but that the API does not send yet.
Nothing here is guessed in the browser.

## Rack stations (done in lab-mango `claude/sleepy-planck-6eu46d`)

- `station.kind` ({ value, label }) and `type.kind` / `type.default_rack_units` in the room mapping.
- `bench.rack` ({ rack_unit, rack_unit_height, rack_face }) in the room mapping, or `null`.
- The generated client (`src/shared/api/generated/api.ts`) is not regenerated in this change: regenerating pulled in
  about 2,500 unrelated lines. `stationContents.ts` reads `bench.rack` with a local type until the next planned
  regeneration.

## Still open

- Rack model compartments: the 3D Storage button on a rack uses `storage_compartments` from the visual model. A rack
  model with shelves but no compartment metadata shows no Storage button. A `compartments` field per rack model
  would make this explicit.
- Shelf footprint: a rack shelf uses the bench's surfaces. A rack shelf product model with its own usable width and
  depth (in mm) would let the inspector draw the plate at its real size.
- High-resolution models (two levels of detail) and the professional rack inspector: see their sections below.

## Room data hall (frontend phases 1–3 done; these need the backend)

The room view now has the left panel (layers, capacity, redundancy, PUE, feed failure, alarms), floor tile labels,
placement findings over racks, find-space ranks, and the per-rack feed split. Each item below is hidden or shown as
"not in API" until the backend sends it.

- Room geometry: walls, door and window openings, columns and `ceiling_mm`. The "Walls & doors" layer is disabled.
- Tile types per 600 mm tile (solid, perforated with open %, grate, cable cut-out). Tiles are drawn as plain tiles.
- Sensor positions at three heights per rack (top, middle, bottom inlet). The "Sensors" layer is disabled; the rack
  panel shows one inlet temperature, not three.
- Telemetry history (for example `GET /rooms/{id}/telemetry?from=&to=&step=`). The 24-hour replay slider is not built.
- Floor load rating (kN/m²) per room or per tile. The capacity bar shows rated rack load in kg instead.
- Measured power per feed per station (A and B). The feed split divides the station load evenly over its feeds and
  says so.
- Reservation owner and end date per slot. Find space skips reserved and blocked slots but cannot say who holds them.
- `visual_model` per infrastructure node and new node kinds (in-row cooler, rear-door heat exchanger, fire panel,
  leak sensor). Nodes are drawn as boxes in their kind colour.
- Perimeter cooling model (supply plenum, return path) for the airflow overlay.

## High-resolution models

- `detail_url` per visual model: **added in lab-mango `claude/sleepy-planck-6eu46d`** on the library asset
  (`/api/labs/visual-model-assets`), the room mapping's `visual_models` and the station storage layout. It is
  an empty string when there is no close-up file. Example: `"detail_url": "https://…/visual_models/rack-detail.glb"`.
- Still to do on the frontend (hi-res phase 7): load `detail_url` in the inspectors and near the camera, and
  fall back to `url`.

## Rack inspector

The inspector works without these fields: every item is drawn as a box on rails, and side panels stay static.

- `GET /api/labs/dashboard/rooms/{id}/layout` → `stations[].rack[]`:
  - `visual_model_id` (integer or null): the item's resolved model (equipment, then product model, then
    category), so the inspector can draw it instead of a box. Its asset comes in `visual_models`, like stations.
    Example: `{ "equipment_id": 11601, "visual_model_id": 42, … }`.
  - `mount_type` (`"rails" | "shelf" | "ears" | "zero_u"`, default `"rails"`): how the item is held.
  - `zero_u_side` (`"left" | "right" | null`): side channel of a 0U PDU.
  - `shelf_offset_mm` (integer or null): depth offset of an item standing on a shelf.
  - `depth_mm` (integer or null): to check depth clearance and allow half-depth items on both faces of a unit.
- `storage_spec` v2 (`core/labs/features/visual_models/storage_spec.py`):
  - actuator `kind: "detach"` for removable side panels (`panel_left`, `panel_right`), with `travel_m`.
    Example: `{ "node": "panel_left", "kind": "detach", "axis": "x", "travel_m": -0.4 }`.
  - `snap_deg: number[]` on hinges, for doors that rest at 90° and 180°.
  - `requires: string[]`: actuators that must be open first (a KVM screen needs its drawer out).
  - hinges on parts that are not storage (a laptop lid, a KVM screen), without `covers_compartments`.
