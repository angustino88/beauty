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

## Room data hall

Done in lab-mango `claude/sleepy-planck-6eu46d` and drawn by the frontend:

- Room geometry (`Room.geometry`: walls with door and window openings, columns) and tile kinds
  (`Room.floor_tiles`: perforated or grate with open %, cut-out). Walls are drawn cut away at 1.2 m on measured
  floors; the "Walls & doors" switch is on when the room has walls.
- Floor load rating (`Room.floor_load_kn_m2`) and clear height (`Room.usable_height_m`) in the capacity panel; the
  floor load check compares each station's installed kg over its footprint with the rating.
- `visual_model_id` and new kinds on topology nodes (`in_row_cooler`, `rear_door_hx`, `fire_panel`,
  `leak_sensor`); the topology sends the node models in `visual_models`. In-row and rear-door coolers count as
  cooling in the thermal summary and the simulation.
- Telemetry history: already served by `GET /api/labs/telemetry/targets/room/{id}/history` (1-hour rollups,
  `include_descendants=true`, one metric per read, at most 50 series). The heat, humidity and power overlays have a
  24 h replay on it. Rooms with more than 50 reporting stations get the API's 422 message instead.
- Reservation holder and end date per slot (`RoomSlot.reserved_for`, `reserved_until_date`; set with
  `POST /rooms/{id}/slots/{slot_id}/actions/reserve` and cleared with `.../actions/release`). Free reserved slots
  are labelled with the holder; find space gives the reason it skips a slot.

Still open (each needs a telemetry or airflow design decision first):

- Sensor positions at three heights per rack (top, middle, bottom inlet). Proposal: a `mount_point` on
  `ChannelTargetBinding` (`inlet_top`, `inlet_middle`, `inlet_bottom`, `outlet`, `feed_a`, `feed_b`), copied into
  `TelemetryLatest` and the rollups at ingest, and grouped by it in the room scene. The "Sensors" layer stays
  disabled; the rack panel shows one inlet temperature.
- Measured power per feed per station (A and B): the same `mount_point` (`feed_a`, `feed_b`) on power channels.
  Until then the feed split divides the station load evenly over its feeds and says so.
- Perimeter cooling model (supply plenum, return path) for the airflow overlay.

## High-resolution models

- `detail_url` per visual model: **added in lab-mango `claude/sleepy-planck-6eu46d`** on the library asset
  (`/api/labs/visual-model-assets`), the room mapping's `visual_models` and the station storage layout. It is
  an empty string when there is no close-up file. Example: `"detail_url": "https://…/visual_models/rack-detail.glb"`.
- Frontend (hi-res phase 7, done): the inspectors and nearby stations load `detail_url` and fall back to `url`.

## Rack inspector

Done in lab-mango `claude/sleepy-planck-6eu46d`, and the inspector uses every field below. With an older API, every item
is drawn as a box on rails and side panels stay static. `snap_deg` is validated by the backend; the frontend does not use it
yet.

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
