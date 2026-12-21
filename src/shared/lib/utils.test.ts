import test from 'node:test';
import assert from 'node:assert/strict';
import { cn } from './utils.ts';

test('cn keeps a token text size next to a text colour', () => {
  assert.equal(cn('tw:text-overline', 'tw:text-muted-foreground'), 'tw:text-overline tw:text-muted-foreground');
  assert.equal(cn('tw:text-md', 'tw:text-text-secondary'), 'tw:text-md tw:text-text-secondary');
});

test('cn lets a later token size replace an earlier one', () => {
  assert.equal(cn('tw:text-sm', 'tw:text-overline'), 'tw:text-overline');
  assert.equal(cn('tw:h-control-md', 'tw:h-control-lg'), 'tw:h-control-lg');
  assert.equal(cn('tw:size-icon-md', 'tw:size-4'), 'tw:size-4');
  assert.equal(cn('tw:font-medium', 'tw:font-strong'), 'tw:font-strong');
  assert.equal(cn('tw:shadow-sm', 'tw:shadow-focus'), 'tw:shadow-focus');
});

test('cn treats status and surface tokens as colours', () => {
  assert.equal(cn('tw:bg-card', 'tw:bg-warning-bg'), 'tw:bg-warning-bg');
  assert.equal(cn('tw:text-foreground', 'tw:text-danger-fg'), 'tw:text-danger-fg');
});
