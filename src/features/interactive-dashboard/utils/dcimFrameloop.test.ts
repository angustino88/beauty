import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveDcimFrameloop } from './dcimFrameloop.ts';

test('resolveDcimFrameloop uses demand mode when static and always mode when animated layers are active', () => {
  assert.equal(
    resolveDcimFrameloop({
      showAirflow: false,
      showCables: false,
      showVolumetric: false,
      touring: false,
      hasActiveFailures: false,
    }),
    'demand',
  );

  assert.equal(
    resolveDcimFrameloop({
      showAirflow: true,
      showCables: false,
      showVolumetric: false,
      touring: false,
      hasActiveFailures: false,
    }),
    'always',
  );

  assert.equal(
    resolveDcimFrameloop({
      showAirflow: false,
      showCables: false,
      showVolumetric: false,
      touring: true,
      hasActiveFailures: false,
    }),
    'always',
  );
});

test('the room stops rendering while an inspector covers it, even with animated layers', () => {
  assert.equal(
    resolveDcimFrameloop({ showAirflow: true, showCables: true, showVolumetric: false, touring: false, hasActiveFailures: true, covered: true }),
    'never',
  );
});

test('with reduced motion only the walk through the room draws every frame', () => {
  const animated = { showAirflow: true, showCables: true, showVolumetric: true, touring: false, hasActiveFailures: true, reducedMotion: true };
  assert.equal(resolveDcimFrameloop(animated), 'demand');
  assert.equal(resolveDcimFrameloop({ ...animated, touring: true }), 'always');
});
