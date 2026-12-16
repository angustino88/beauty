import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markModelLoaded, mergeModelSources, modelLoadUrl, resolveAsset } from './resolve.ts';
import type { VisualModelAsset } from './api.ts';

const asset = (patch: Partial<VisualModelAsset> = {}): VisualModelAsset => ({
  id: 7,
  name: 'Scope',
  url: 'https://storage.example/visual_models/a.glb?X-Amz-Date=1',
  sha256: 'a'.repeat(64),
  size: 1000,
  source_url: '',
  license: '',
  rotation: 90,
  surface: 0.6,
  usage_count: 2,
  version: 1,
  updated_at: '2026-11-25T00:00:00Z',
  ...patch,
});

test('an asset resolves to its own placement', () => {
  const model = resolveAsset(asset());
  assert.deepEqual([model.rotation, model.surface, model.scale], [90, 0.6, 1]);
});

test('fresh signed URLs stay available until the asset loads successfully', () => {
  const first = resolveAsset(asset({ sha256: 'b'.repeat(64) }));
  const refreshed = resolveAsset(asset({
    sha256: 'b'.repeat(64), url: 'https://storage.example/model.glb?signature=2', rotation: 0,
  }));
  assert.equal(modelLoadUrl(first), first.url);
  assert.equal(modelLoadUrl(refreshed), refreshed.url);
  assert.equal(refreshed.cacheKey, first.cacheKey);

  markModelLoaded(refreshed.cacheKey, refreshed.url);
  const edited = resolveAsset(asset({
    sha256: 'b'.repeat(64), url: 'https://storage.example/model.glb?signature=3', rotation: 180,
  }));
  assert.equal(modelLoadUrl(edited), refreshed.url);
  assert.equal(edited.rotation, 180);

  const replacement = resolveAsset(asset({ sha256: 'c'.repeat(64), url: 'https://storage.example/replacement.glb' }));
  assert.notEqual(replacement.cacheKey, refreshed.cacheKey);
  assert.equal(modelLoadUrl(replacement), replacement.url);
});

test('node models join the room models once, and an older API keeps the library fallback', () => {
  const rack = { id: 1, sha256: 'a' } as unknown as VisualModelAsset;
  const cooler = { id: 2, sha256: 'b' } as unknown as VisualModelAsset;
  assert.deepEqual(mergeModelSources([rack], [rack, cooler])?.map((model) => model.id), [1, 2]);
  assert.equal(mergeModelSources(undefined, [cooler]), undefined);
  const room = [rack];
  assert.equal(mergeModelSources(room, []), room);
});
