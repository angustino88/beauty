import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MONITORING_RELOAD_TYPES,
  buildMonitoringWsPath,
  shouldTriggerMonitoringReload,
} from './monitoringFilter.ts';

describe('buildMonitoringWsPath', () => {
  it('prefers computingId over labId and falls back to dashboard', () => {
    assert.equal(buildMonitoringWsPath({ computingId: 42, labId: 7 }), 'ws/computing/42/');
    assert.equal(buildMonitoringWsPath({ labId: 7 }), 'ws/monitoring/7/');
    assert.equal(buildMonitoringWsPath({}), 'ws/monitoring/dashboard/');
  });
});

describe('shouldTriggerMonitoringReload', () => {
  const defaultTypes = new Set(DEFAULT_MONITORING_RELOAD_TYPES);

  it('matches canonical monitoring_update and computing_activity messages', () => {
    assert.equal(
      shouldTriggerMonitoringReload({ type: 'monitoring_update', event_type: 'device_observation_changed' }, defaultTypes),
      true,
    );
    assert.equal(
      shouldTriggerMonitoringReload({ type: 'computing_activity', event_type: 'computer_status_change' }, defaultTypes),
      true,
    );
    assert.equal(
      shouldTriggerMonitoringReload({ type: 'notification' }, defaultTypes),
      false,
    );
  });

  it('filters strictly by event_type when eventTypes is specified', () => {
    const deviceEvents = new Set(['device_observation_changed', 'agent_state_changed']);
    assert.equal(
      shouldTriggerMonitoringReload({ type: 'monitoring_update', event_type: 'device_observation_changed' }, defaultTypes, deviceEvents),
      true,
    );
    assert.equal(
      shouldTriggerMonitoringReload({ type: 'monitoring_update', event_type: 'license_check_updated' }, defaultTypes, deviceEvents),
      false,
    );
    assert.equal(
      shouldTriggerMonitoringReload({ type: 'monitoring_update' }, defaultTypes, deviceEvents),
      false,
    );
  });

  it('supports custom reloadTypes such as SESSION_RELOAD', () => {
    const sessionTypes = new Set(['SESSION_RELOAD']);
    assert.equal(shouldTriggerMonitoringReload({ type: 'SESSION_RELOAD' }, sessionTypes), true);
    assert.equal(shouldTriggerMonitoringReload({ type: 'monitoring_update' }, sessionTypes), false);
  });
});
