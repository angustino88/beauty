# DCIM work: handoff for the next session

Branch `claude/sleepy-planck-6eu46d` in both repos.

- Frontend PR: https://github.com/angustino88/beauty/pull/91
- Backend PR: https://github.com/angustino88/lab-mango/pull/110 (merge first; its handoff is `docs/dcim/HANDOFF.md` there)

## Sources

- Prompts: `docs/dcim/prompts/` (rack station fix, room data hall, rack inspector, hi-res models).
- Design reference for the room view: `docs/dcim/reference-images/` (`dcim-room-mockup.jpg` is the main one).
- Backend fields still missing: `docs/dcim-api-requests.md`. Do not invent them on the client; hide the feature.

## Status

| Prompt | Done | Next | Issue |
| --- | --- | --- | --- |
| Rack station fix | All | – | – |
| Room data hall | Phases 1–3; walls, tile kinds, floor load, node models and kinds, 24 h replay, slot reservations | Sensors at three heights, per-feed power, perimeter cooling (need a telemetry or airflow design first, see `docs/dcim-api-requests.md`) | https://github.com/angustino88/lab-mango/issues/114 |
| Rack inspector | Phases 1–5 (mount types, 0U, drag on the unit ladder, live checks, undo, SVG export, feed load, side panels) | `snap_deg` door stops in the UI | https://github.com/angustino88/beauty/issues/94 |
| Hi-res models | Phases 1–5 (backend), phase 7 (frontend `detail_url`) | Phase 6 extras (decals, casters), see the backend handoff | https://github.com/angustino88/lab-mango/issues/113, https://github.com/angustino88/beauty/issues/95 |
| Not tested yet | – | Live backend, real rack shell GLB, 60 fps | https://github.com/angustino88/beauty/issues/96 |

## Where the code is

`src/features/interactive-dashboard/`:

- Room view: `components/panel/RoomPanel.tsx`, `components/panel/ReplayBar.tsx`, `components/scene/TileGridLayer.tsx`, `components/scene/RoomGeometryLayer.tsx` (walls, columns, tile kinds), `components/scene/FindingMarkers.tsx`, `components/scene/FloorZones.tsx` (reserved slots); pure logic in `utils/roomInsight.ts` (capacity, floor load), `utils/roomGeometry.ts`, `utils/telemetryReplay.ts`, `utils/floorTiles.ts`, `utils/slotGrid.ts` (reservations); replay data in `hooks/useRoomReplay.ts`.
- Rack inspector: `components/scene/RackInspector.tsx` and `components/scene/RackEditorPanel.tsx`; pure logic in `utils/rackGeometry.ts` (sizes, rails, cage nuts) and `utils/rackMotion.ts` (door and rail rules). `ArticulatedModel` gives its children a `RackFit` (zone, scale 1, floor).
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
