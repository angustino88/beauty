# DCIM work: handoff for the next session

Branch `claude/sleepy-planck-6eu46d` in both repos.

- Frontend PR: https://github.com/angustino88/beauty/pull/91
- Backend PR: https://github.com/angustino88/lab-mango/pull/110 (merge first; its handoff is `docs/dcim/HANDOFF.md` there)

## Sources

- Prompts: `docs/dcim/prompts/` (rack station fix, room data hall, rack inspector, hi-res models).
- Design reference for the room view: `docs/dcim/reference-images/` (`dcim-room-mockup.jpg` is the main one).
- Site map and building view: `docs/dcim/site-map.md`.
- Backend fields still missing: `docs/dcim-api-requests.md`. Do not invent them on the client; hide the feature.

## Status

| Prompt | Done | Next | Issue |
| --- | --- | --- | --- |
| Rack station fix | All | – | – |
| Room data hall | Phases 1–3; walls, tile kinds, floor load, node models and kinds, 24 h replay, slot reservations | Sensors at three heights, per-feed power, perimeter cooling (need a telemetry or airflow design first, see `docs/dcim-api-requests.md`) | https://github.com/angustino88/lab-mango/issues/114 |
| Rack inspector | Phases 1–5 (mount types, 0U, drag on the unit ladder, live checks, undo, SVG export, feed load, side panels) | `snap_deg` door stops in the UI | https://github.com/angustino88/beauty/issues/94 |
| Hi-res models | Phases 1–5 (backend), phase 7 (frontend `detail_url`) | Phase 6 extras (decals, casters), see the backend handoff | https://github.com/angustino88/lab-mango/issues/113, https://github.com/angustino88/beauty/issues/95 |
| Live check | Live backend, real 48U rack shell, doors and rails: passed. Inspector frame: 984 draw calls | Frame rate on a real graphics card, and live updates over WebSockets (see below) | https://github.com/angustino88/beauty/issues/96 |

## Where the code is

`src/features/interactive-dashboard/`:

- Room view: `components/panel/RoomPanel.tsx`, `components/panel/ReplayBar.tsx`, `components/scene/TileGridLayer.tsx`, `components/scene/RoomGeometryLayer.tsx` (walls, columns, tile kinds), `components/scene/FindingMarkers.tsx`, `components/scene/FloorZones.tsx` (reserved slots); pure logic in `utils/roomInsight.ts` (capacity, floor load), `utils/roomGeometry.ts`, `utils/telemetryReplay.ts`, `utils/floorTiles.ts`, `utils/slotGrid.ts` (reservations); replay data in `hooks/useRoomReplay.ts`.
- Rack inspector: `components/scene/RackInspector.tsx` and `components/scene/RackEditorPanel.tsx`; pure logic in `utils/rackGeometry.ts` (sizes, rails, cage nuts) and `utils/rackMotion.ts` (door and rail rules). `ArticulatedModel` gives its children a `RackFit` (zone, scale 1, floor).
- Drawing cost of the room: `components/scene/SceneBatch.tsx` and `utils/instanceBatcher.ts` draw meshes that share a geometry and a material in one call; the meshes stay in the scene for clicks. A new part of a station or cabinet uses `SharedMesh` with a unit shape and a cached material from `utils/sceneMaterials.ts`: its own `<boxGeometry>` costs one or more draw calls per station. `components/scene/FloorShadows.tsx` draws the shadows only while something moves (`utils/shadowCasters.ts`).
- Room labels: `components/scene/SceneLabels.tsx`, `hooks/useSceneLabel.ts` and `utils/labelLayout.ts` show the labels that fit without covering each other, the most important first (`LABEL_PRIORITY`). A new kind of label asks `useSceneLabel` before it draws.
- Rack rails always come from `readRackZone` and `rackLayout` (`models/rackZone.ts`).

## How to check

```bash
npx tsc -b && npm run lint && npm test && npm run build
```

End-to-end tests use mocked `/api/labs` (`e2e/support/dataHall.ts`, `e2e/support/rackStation.ts`). In a cloud container the pinned
Playwright browser is missing; use a temporary config (do not commit it):

```ts
// playwright.local.config.ts
import base from "./playwright.config";
import { defineConfig } from "@playwright/test";
export default defineConfig({
  ...base,
  use: {
    ...base.use,
    launchOptions: {
      executablePath: "/opt/pw-browsers/chromium",
      args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    },
  },
});
```

```bash
npm run build && DCIM_SCREENSHOT_DIR=/tmp/shots npx playwright test -c playwright.local.config.ts e2e/room-view.spec.ts e2e/rack-inspector.spec.ts e2e/rack-station.spec.ts e2e/rack-editor.spec.ts e2e/model-detail.spec.ts --trace off --workers 1
```

Set `DCIM_SCREENSHOT_DIR` to save screenshots; PR screenshots live in `docs/screenshots/`. Run one worker: software WebGL is
slow, and a page with more than 16 WebGL contexts loses the oldest.

## Rules from the prompts

- The backend is the source of truth; no layouts only in the browser or a GLB.
- 3D models are built in lab-mango, never in the browser. Do not bring back PR #85's demo room, RackEditor or `userData.rackLayout`.
- Double quotes, semicolons, strict TypeScript, no `any`. One commit per phase; keep all checks passing.

## Live check (issue #96)

Run on 2026-12-16 against lab-mango `claude/sleepy-planck-6eu46d` (Django dev server, Postgres, Redis) and the Vite dev
server, with `docs/dcim/live-seed.py` (a 16 × 50 m hall, 400 racks, a 48U rack with 23 2U devices) and
`docs/dcim/live-check.cjs`. Screenshots: `docs/screenshots/dcim-live/`.

| Check | Result |
| --- | --- |
| Dashboard on a live backend after `seed_reference_models` | Passed. 400 stations, the 4 recorded walls with the door, floor rating and clear height load in about 20 s from the dev servers; the 100-item pages are followed. |
| Real rack shell (`Server rack 48U 600x1200`) in the inspector | Passed. Devices sit on the shell's rails; front and rear doors close and open through the rules; the side panels can be removed. |
| 60 fps | Failed for the room, not measured on a GPU. The container renders on the CPU (about 1 fps), so frame cost was counted instead. Room with 400 racks: 48,900 draw calls and 2.8 M triangles per frame. Inspector: 984 draw calls and 0.4 M triangles (it was 42,900 before the room behind it was paused). |

Fixed during the check:

- The room crashed on geometry stored without the API's defaults (a wall without `openings`); the helpers now default them.
- The room canvas kept rendering behind an inspector dialog; it now stops (`frameloop="never"`) while one is open.

Still to do:

- Frame rate on a real graphics card: only the frame cost was measured (below).
- `GET /telemetry/rooms/{id}/scene` refuses rooms with more than 200 stations (422 `telemetry_history_too_large`), so a
  400-rack room shows no live conditions. The bound is deliberate; a paged or per-row scene read is needed.
- WebSockets (`/ws/...`) need the ASGI server; `runserver` answers 404, so live updates were not checked.

Frame cost since 2026-12-29, with mocked data and the built app (`e2e/large-hall.spec.ts` keeps the first row in bounds).
The frame rate is that of a machine without a graphics card, so compare the two numbers and not with 60:

| Room | Before | After |
| --- | --- | --- |
| 400 racks with the 42U shell, a frame while the camera moves | 67,403 draw calls, 3.3 M triangles | 149 draw calls, 1.2 M triangles |
| The same, a frame in which something that casts a shadow moves | 67,403 draw calls, 3.3 M triangles | 301 draw calls, 2.4 M triangles |
| Data hall, 20 racks with moving cable pulses | 2,358 draw calls, 0.11 M triangles, 2.6 fps | 241 draw calls, 0.04 M triangles, 13 fps |

To repeat: start Postgres and Redis, run lab-mango with `CSRF_TRUSTED_ORIGINS=http://127.0.0.1:5173` (the Vite proxy keeps
the browser origin), run `migrate`, `seed_reference_models` and `live-seed.py`, mint a refresh token for `live.check`
(`RefreshToken.for_user(...)` in the Django shell) into `refresh.txt`, start `DEV_PROXY_TARGET=http://127.0.0.1:8000 npx vite`,
then `LIVE_DIR=<dir with refresh.txt> node docs/dcim/live-check.cjs`. The refresh token rotates: mint a new one per run.
