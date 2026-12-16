# Rack editor verification

Each numbered set shows the actual React editor in Chromium. The PR workflow runs TypeScript, lint, tests and production build on the phase commits.

## 1 • Dimensions and migration

Added EIA pitch in metres, versioned Zod data, legacy conversion, shelf and opposite-face collision tests, load and feed limits and airflow warnings. Checked closed, open and extended states in the original editor as the visual baseline. Rendering still uses the old coordinate system at this point. Ratings are planning estimates.

## 2 • Drive the front door and slide with reversible springs

Replaced the global movement lock with per-joint motion. Unit tests cover simultaneous travel, mid-motion reversal, settling, front and rear interlocks, the stabiliser and fold clearance. Checked door and tray snapshots in Chromium. Multi-part frame integration follows in phase 3.

## 3 • Generate the frame, service mechanisms and synchronized cable arms

The isolated React scene exercises the parametric frame, rail scales, front and rear leaves, detachable sides, roof, brushes, telescopic carriers and folding KVM. Chromium captures show the closed-door interlock, 110° opening, detached panel, extended drawer and raised display. The production editor switches over in phase 4. Hardware dimensions are representative.
