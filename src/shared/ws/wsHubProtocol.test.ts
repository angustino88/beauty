import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ChannelSubscriptionRegistry,
  extractWsChannelKey,
  isUnauthorizedWsClose,
} from './wsHubProtocol.ts';

test('extractWsChannelKey strips auth token while preserving non-auth query params deterministically', () => {
  assert.equal(
    extractWsChannelKey('wss://lab.internal/ws/notifications/?token=abc123'),
    'wss://lab.internal/ws/notifications/',
  );
  assert.equal(
    extractWsChannelKey('wss://lab.internal/ws/monitoring/?room=2&token=xyz&b=1'),
    'wss://lab.internal/ws/monitoring/?b=1&room=2',
  );
  assert.equal(
    extractWsChannelKey('wss://lab.internal/ws/notifications/?token=token-A'),
    extractWsChannelKey('wss://lab.internal/ws/notifications/?token=token-B'),
  );
});

test('ChannelSubscriptionRegistry multiplexes N tabs onto 1 channel and signals when empty', () => {
  const registry = new ChannelSubscriptionRegistry<string>();
  const key = 'wss://lab.internal/ws/notifications/';

  assert.deepEqual(registry.add(key, 'sub-1', 'port-A'), { isFirstSubscriber: true, count: 1 });
  assert.deepEqual(registry.add(key, 'sub-2', 'port-B'), { isFirstSubscriber: false, count: 2 });
  assert.equal(registry.channelCount(), 1);
  assert.deepEqual(registry.getHandles(key), ['port-A', 'port-B']);

  assert.deepEqual(registry.remove(key, 'sub-1'), { isEmpty: false, count: 1 });
  assert.deepEqual(registry.remove(key, 'sub-2'), { isEmpty: true, count: 0 });
  assert.equal(registry.channelCount(), 0);
});

test('ChannelSubscriptionRegistry cleans up all channels when a tab port disconnects', () => {
  const registry = new ChannelSubscriptionRegistry<string>();
  registry.add('ch-1', 's1', 'port-A');
  registry.add('ch-2', 's2', 'port-A');
  registry.add('ch-2', 's3', 'port-B');

  const emptied = registry.removeAllForHandle('port-A');
  assert.deepEqual(emptied, ['ch-1']);
  assert.deepEqual(registry.getHandles('ch-2'), ['port-B']);
});

test('isUnauthorizedWsClose identifies auth rejection close codes and reasons', () => {
  assert.equal(isUnauthorizedWsClose(4001, ''), true);
  assert.equal(isUnauthorizedWsClose(4401, ''), true);
  assert.equal(isUnauthorizedWsClose(1008, 'Token expired'), true);
  assert.equal(isUnauthorizedWsClose(1006, ''), false);
});

test('ChannelSubscriptionRegistry deduplicates shared tab ports while keeping per-subscriber refcounts', () => {
  const registry = new ChannelSubscriptionRegistry<string>();
  const key = 'wss://lab.internal/ws/dashboard/';

  registry.add(key, 'tab1-sub-1', 'port-tab1');
  registry.add(key, 'tab1-sub-2', 'port-tab1');
  registry.add(key, 'tab2-sub-1', 'port-tab2');

  assert.deepEqual(registry.getHandles(key), ['port-tab1', 'port-tab2']);
  assert.deepEqual(registry.remove(key, 'tab1-sub-1'), { isEmpty: false, count: 2 });
  assert.deepEqual(registry.getHandles(key), ['port-tab1', 'port-tab2']);
  assert.deepEqual(registry.remove(key, 'tab1-sub-2'), { isEmpty: false, count: 1 });
  assert.deepEqual(registry.getHandles(key), ['port-tab2']);
});
