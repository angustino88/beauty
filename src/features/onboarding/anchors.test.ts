import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { navigationSections } from '../../components/layout/navigation.ts';
import { GUIDE_TRACKS } from './tracks.ts';

/** Every `data-tour="…"` written literally in the app's source. */
function sourceAnchors(): Set<string> {
  const root = new URL('../../', import.meta.url).pathname;
  const found = new Set<string>();
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.tsx?$/.test(entry.name) && !entry.name.includes('.test.')) {
        for (const match of readFileSync(path, 'utf8').matchAll(/data-tour="([^"]+)"/g)) found.add(match[1]);
      }
    }
  };
  walk(root);
  return found;
}

test('every guide step points at a control that exists in the app', () => {
  const anchors = sourceAnchors();
  const navPaths = new Set(navigationSections.flatMap((section) => section.pages.map((page) => page.path)));
  const missing: string[] = [];
  for (const track of GUIDE_TRACKS) {
    for (const module of track.modules) {
      for (const step of module.steps) {
        for (const target of [step.target, step.phone?.target]) {
          if (!target) continue;
          // Sidebar links carry `nav:<path>` for every page in navigation.ts.
          const ok = target.startsWith('nav:') ? navPaths.has(target.slice(4)) : anchors.has(target);
          if (!ok) missing.push(`${track.key}/${module.id}/${step.id} -> data-tour="${target}"`);
        }
      }
    }
  }
  assert.deepEqual(missing, [], 'Add the data-tour attribute to the control, or fix the step target in tracks.ts');
});

test('every guide step opens a page that exists in the navigation or the guide itself', () => {
  const navPaths = new Set(navigationSections.flatMap((section) => section.pages.map((page) => page.path)));
  const bad = GUIDE_TRACKS.flatMap((track) =>
    track.modules.flatMap((module) =>
      module.steps.filter((step) => step.path && !navPaths.has(step.path)).map((step) => `${track.key}/${module.id}/${step.id} -> ${step.path}`),
    ),
  );
  assert.deepEqual(bad, []);
});
