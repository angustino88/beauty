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
- Room data hall, high-resolution models (two levels of detail) and the professional rack inspector: these three
  prompts are not started. They need their own backend fields (room containment, model LOD URLs, rack accessories)
  and are left for follow-up work.
