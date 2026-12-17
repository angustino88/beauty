# Prompt: Extend main's DCIM room view into a professional data hall

## Role
You are a senior engineer working on a React 19, TypeScript, three.js and @react-three/fiber DCIM frontend. You understand how data halls are laid out:
- raised floors and perforated tiles;
- hot and cold aisles and aisle containment;
- cooling units (CRAC/CRAH and in-row coolers);
- power from UPS to PDU or busway to rack, with A and B feeds;
- overhead cable trays;
- the TIA-942, TIA-606 and ASHRAE TC 9.9 guidelines.

You extend existing code rather than build a parallel version, and you check your work in a real browser.

## Ground rules
- **Repository:** `angustino88/beauty` (frontend only). Base the work on `main`. The backend is a separate service, reached only through `/api/labs/...`. Its contract is `openapi/openapi-full.json`, and the generated client is `src/shared/api/generated/api.ts`.
- **The backend is the source of truth.** Do not create a parallel room-plan format on the client. PR #85 was merged without its demo room (`cabinets/demo/`, `/dcim.html`) and fake fixtures; do not bring them back.
- **New backend fields:** if a feature needs data the API doesn't have, do not invent it on the client.
  - Write it up in `docs/dcim-api-requests.md`: endpoint, field, type, meaning, and an example.
  - Hide or disable the feature cleanly while the data is missing.
  - Then continue.
- **Reference image:** use `dcim-room-mockup.png` as the target for the screen layout and visual style.

## What main already has (extend it, don't replace it)
All paths are under `src/features/interactive-dashboard/`.

| Area | Existing code |
| --- | --- |
| Room topology | `api/dcimTopologyApi.ts`: `GET /rooms/{id}/dcim-topology` returns nodes (ups, pdu, busway, crac, crah, cable_tray, patch_panel, with position, size, orientation, rated power and cooling, airflow and feed), links (power, fiber, copper or cooling; feed A, B or dual; overhead, underfloor or direct; waypoints), containment zones (cold, hot or ambient; ASHRAE class; target range; enclosed), and power and thermal summaries. Create, update and delete exist for nodes, links and zones, plus `actions/bootstrap` (seed) |
| Placement rules | `api/placementReviewApi.ts`: findings for outside_room, overlap, front_clearance, rear_clearance, narrow_cold_aisle, intake_faces_exhaust, intake_in_hot_aisle, exhaust_into_cold_aisle, electrical_working_space, off_grid_rotation and unmeasured; TIA-606 `grid_location`. Shown in `sidebar/PlacementReviewCard.tsx` |
| Floor | `FloorSpec` (measured or grid), `SlotAnchor` (`slotType`: station, storage, aisle, safety, utility or reserved; `status`: usable, blocked or retired; size; rotation), `utils/slotGrid.ts`, `scene/RoomFloor.tsx` (low glass partitions and columns), `scene/SlotGridOverlay.tsx`, `scene/FloorZones.tsx` |
| Layers | `HeatmapLayer`, `VolumetricThermalLayer`, `AirflowLayer`, `ContainmentLayer` (glass roof and sliding end doors), `InfrastructureLayer`, `CableTracingLayer`, `MeasurementLayer`, `StationBeacon`, `MetricColumn` |
| Simulation | `utils/dcimSimulation.ts`: ASHRAE evaluation and dew point, `simulateDcimState` (node states and station failover: spof, failover, blackout, unfed), `traceTopologyCircuit`, `displayedPue` (measured, estimated or projected) |
| Capacity | `utils/dcimMetrics.ts`: `computeRoomRollup`, `matchCapacityPlan` (find space), `deriveStationAlerts`, and the station capacity fields |
| Overlays | `utils/overlays.ts`: none, temperature, humidity, power or capacity |
| User interface | Sidebar tabs for inventory, power, thermal, planner and alerts (`RoomEnergyCard`, `ThermalSimPanel`, `PowerCablesPanel`, `TimeSeriesChart`, `StationCard`); HUD (`MiniMap`, `RoomTour`, `StationLabel`); `CameraRig` presets (isometric, top, front, rear) |
| Inspectors | `RackInspector`, `BenchInspector`, `StorageInspector`; GLB station models through the model library and `ArticulatedModel` |

## Goal
Raise the existing room view to a professional data hall standard:
- to-scale building context and a real floor-tile grid;
- complete facility equipment and sensors;
- clearer power, cooling and capacity insight;
- replay of past readings;
- a polished screen layout that matches the mockup.

All of it builds on the topology, placement-review, simulation and metrics code above.

## Requirements

### 1. Floor and building context
- Floor-tile grid:
  - draw 600 mm tiles on measured floors, with TIA-606 coordinates matching `grid_location` from placement review (for example `AE04`) on the floor edges and on hover;
  - on unmeasured floors, keep the existing row and column grid.
- Tile types: solid, perforated (25% or 56% open area), grate, cable cut-out. Perforated tiles feed the airflow and thermal estimates in `AirflowLayer` and `ThermalSimPanel`. This needs tile data from the backend; request it in the API requests doc.
- Raised floor height, and a lift-tile interaction that shows the space below the floor and the underfloor links (`pathway: 'underfloor'`).
- Building elements: full-height walls with a dollhouse cut-away, doors, structural columns, ceiling height and room partitions such as a UPS room.
  - Today `RoomFloor` draws only low partitions.
  - Request a room geometry payload (walls, openings, columns, ceiling_mm) in the API requests doc, and render it when present.
- Reserved and blocked space:
  - draw `slotType: 'reserved'` and `status: 'blocked'` slots as tinted outlines with labels;
  - request a reservation owner and end date;
  - exclude reserved slots from `matchCapacityPlan`.

### 2. Facility equipment and sensors
- Detailed 3D models come from the backend reference models, merged in lab-mango #107. Do not build them in the browser. The facility models are `modular-ups`, `battery-cabinet`, `power-distribution-cabinet`, `in-row-cooler`, `liquid-cooling-cdu`, `automatic-transfer-switch`, `load-bank`, `fan-wall`, `heat-exchanger`, `coolant-manifold`, `telecom-rectifier` and `cable-tray-overhead`, plus 18 sized rack shells (`{server|network}-rack-{42|45|48}u-…`).
  - The library must be seeded first (`python manage.py seed_reference_models`). That also sets station-type defaults, but only on rows that have no model yet.
  - Station-type names are matched by whole words, plurals included. "UPS", "PDU" and "RPP" match only when no more specific word does (for example "UPS rack" is a server rack). CRAC and CRAH have no backend model on purpose, so they keep the schematic shape; request a perimeter cooling model from the backend instead of mapping them to the in-row cooler.
  - Rack shells are now their real height (42U 2047 mm, 45U 2180 mm, 48U 2313 mm) and carry their rail span. Row heights, containment roofs and labels must follow the model's height, not a fixed rack height.
  - Topology nodes (`DcimInfrastructureNode`) have no `visual_model` column. Request one, with the resolved model URL, in `docs/dcim-api-requests.md`. Until then, `InfrastructureLayer` keeps its schematic shapes.
- `InfrastructureLayer` already draws topology nodes. Improve its schematic fallback for each node kind, with front and rear service areas:
  - UPS and battery cabinets;
  - PDU or RPP;
  - busway with tap-off boxes colored by feed;
  - CRAC and CRAH;
  - ladder and fiber cable trays;
  - patch panels.
  - Show the electrical working space that the `electrical_working_space` finding refers to.
- Add node kinds for in-row coolers, rear-door heat exchangers, CDUs for liquid cooling, fire suppression, emergency power-off buttons, cameras, leak detection, and temperature and humidity sensors at three heights on rack inlets and outlets. Extending `DcimNodeKind` needs the backend, so request it.
- Sensors:
  - draw sensor positions on rack fronts and rears;
  - color each one by its reading through `evaluateAshraeStation`;
  - clicking a sensor shows its history in `TimeSeriesChart`.

### 3. Containment and aisles
- Extend `ContainmentLayer`:
  - name each aisle (CA-1, HA-1) on the floor;
  - draw end doors whose open state can be toggled, using the same easing as `ArticulatedModel`;
  - add blanking-panel indicators for gaps in a row.
- Show the airflow findings from placement review (intake_faces_exhaust, intake_in_hot_aisle, exhaust_into_cold_aisle, narrow_cold_aisle) as markers in the scene on the station they concern, linked to `PlacementReviewCard`.

### 4. Power, cooling and capacity insight
- Feed-failure simulation:
  - add a control for "fail feed A", "fail feed B" and "fail a selected node", driven by `simulateDcimState`;
  - draw failed, overloaded and failover paths with `CableTracingLayer` and `traceTopologyCircuit`;
  - list the stations at risk (`spof_station_ids`).
- Capacity:
  - bars for space, IT power, cooling and floor load, plus redundancy status and PUE, using `computeRoomRollup`, the power and thermal summaries and `displayedPue`;
  - label PUE as measured, estimated or projected.
- Find space:
  - in the planner tab, highlight the racks that `matchCapacityPlan` returns, directly in 3D, ranked;
  - **Find space** in the station card opens the planner with requirements filled in from the selected equipment.

### 5. Monitoring and replay
- Overlays: keep `utils/overlays.ts` and add an airflow and alarms view. Every overlay has a legend with units and the ASHRAE range, and a colorblind-safe palette.
- Alarm markers above stations, from `deriveStationAlerts`. Clicking one focuses the camera on the station and opens it in `RackInspector`.
- 24-hour replay:
  - a time slider with a small trend graph that replays sensor and power history through the overlays;
  - use the existing telemetry history if the API provides it, otherwise request a history endpoint (room, metric, from, to, step);
  - hide the slider while no history is available.

### 6. Screen layout (match `dcim-room-mockup.png`)
- **Top bar:** site / level / room breadcrumb (extend `TopBar`), view tabs for 3D, Plan, Aisle walk and Elevations, overlay chips, and search across stations, equipment, asset tags and tile coordinates.
- **Left panel:**
  - layer switches with counts for walls, floor, containment, cooling, power, cable trays and sensors;
  - room capacity bars, redundancy status and PUE;
  - active alarms by severity.
- **Scene:**
  - a floating overlay legend;
  - camera buttons for isometric, top, front and X-ray (extend `CameraRig`);
  - the existing `MiniMap` restyled as a plan view with a north arrow;
  - labels that never overlap.
- **Selected station:**
  - an outline and a callout showing U used, kW and inlet °C;
  - a right panel with inlet temperatures at top, middle and bottom, and power on feeds A and B with the result if one feed fails;
  - a small elevation of the rack, with units placed by `rackLayout` (`models/rackZone.ts`) so it matches the 3D view;
  - **Open rack inspector** and **Find space** buttons.
- **Aisle walk:** a first-person camera at eye height that moves along a selected aisle. It can extend `RoomTour`.
- **Plan export:** SVG or PDF of the floor plan, to scale, with a title block, legend and north arrow.
- **Visual style:** dark UI theme, with a light floor and walls so overlays read clearly. Every color has a text or icon label next to it.

### 7. Editing (users with `can_edit` only)
- Place and rotate stations on slots, reusing the existing drag flow (`StationDragHint`, `nearestAvailableSlot`).
- Create, update and delete topology nodes, links (with waypoints) and containment zones, using the existing mutations.
- After every change, run placement review again and show its findings right away.
- Undo the last change, done as a reverse API call.

### 8. Quality
- Follow the repo's code style: double quotes and semicolons. Keep TypeScript strict, with no `any`.
- Keep the React Compiler and on-demand rendering. Use instancing for tiles, repeated fixtures and racks of the same model.
- A hall with 400 stations must run at 60 fps on a mid-range laptop and stay usable on mobile.
- The page must be usable by keyboard, and overlays must never rely on color alone.
- Unit tests go next to the code. Playwright end-to-end tests go in `e2e/`, with mocked `/api/labs` responses.

## How to deliver
Deliver in phases. Make one commit per phase, and keep `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` passing after each one.
1. Screen layout and styling to match the mockup, using existing data only: top bar, left panel, legend, minimap, selected-station panel, camera buttons.
2. Tile grid with TIA-606 coordinates, reserved and blocked slots, placement findings as markers in the scene, and named aisles with toggleable containment doors.
3. Feed-failure simulation, the capacity and PUE panel, and find-space results highlighted in 3D.
4. Backend models for nodes when the API sends them, better schematic fallbacks, sensor positions, and alarm markers.
5. Building elements, tile types, raised floor and the lift-tile interaction, shown when the backend provides the data.
6. 24-hour replay, aisle walk and plan export.
7. Editing improvements and performance work for 400 stations.

Keep `docs/dcim-api-requests.md` up to date throughout.

For each phase:
- Run the app in Chromium against mocked API responses.
- Take screenshots of the 3D view, plan view, heat map, a feed-failure simulation, a placement finding, and the selected-station panel.
- Write a short report covering what changed, what you tested, and what is still not verified, such as live backend calls.

## Done when
- The room view matches the mockup's layout and builds on the existing topology, placement-review, simulation, metrics and overlay code. There is no parallel data model on the client.
- The tile grid coordinates match the backend's `grid_location`. Reserved space is excluded from find space. Placement findings appear in the scene.
- The feed-failure simulation, capacity bars, PUE and find space all use the existing functions and are covered by tests.
- Features that need backend data (walls, tiles, new node kinds, sensor history, reservations, mount types) are listed in `docs/dcim-api-requests.md` and hidden cleanly until that data exists.
- 400 stations run at 60 fps, and CI passes.
