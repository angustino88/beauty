import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyWarrantyExpiry,
  formatStorageGb,
  normalizeDiskUsageEntry,
  parseSystemInfoSections,
  toggleStatusOverviewFilter,
} from './telemetryFormatting.ts';

describe('formatStorageGb', () => {
  it('keeps values under 1024 GB in GB with clean decimals', () => {
    assert.equal(formatStorageGb(0), '0 GB');
    assert.equal(formatStorageGb(301.30000000000007), '301.3 GB');
    assert.equal(formatStorageGb(951.79), '951.79 GB');
    assert.equal(formatStorageGb(1023.99), '1023.99 GB');
  });

  it('converts values at or above 1024 GB to TB', () => {
    assert.equal(formatStorageGb(1024), '1 TB');
    assert.equal(formatStorageGb(1863), '1.82 TB');
    assert.equal(formatStorageGb(2048), '2 TB');
    assert.equal(formatStorageGb(4096.5), '4 TB');
  });

  it('handles negative and non-finite inputs safely', () => {
    assert.equal(formatStorageGb(-5), '0 GB');
    assert.equal(formatStorageGb(Number.NaN), '—');
    assert.equal(formatStorageGb(Number.POSITIVE_INFINITY), '—');
  });
});

describe('normalizeDiskUsageEntry', () => {
  it('supports agent computing-profile schema (capacity_gb, used_gb, free_gb, percent)', () => {
    const drive = normalizeDiskUsageEntry({
      name: 'D:',
      mountpoint: 'D:\\',
      capacity_gb: 1863,
      used_gb: 900.12,
      free_gb: 962.88,
      percent: 48.3,
    });
    assert.deepEqual(drive, {
      name: 'D:',
      mountpoint: 'D:\\',
      totalGb: 1863,
      usedGb: 900.12,
      freeGb: 962.88,
      percent: 48,
    });
  });

  it('supports legacy disk_usage schema (total, used)', () => {
    const drive = normalizeDiskUsageEntry({ name: 'C:', total: 500, used: 200 });
    assert.deepEqual(drive, {
      name: 'C:',
      mountpoint: undefined,
      totalGb: 500,
      usedGb: 200,
      freeGb: 300,
      percent: 40,
    });
  });
});

describe('classifyWarrantyExpiry', () => {
  const now = new Date(2026, 11, 1); // 2026-12-01

  it('marks dates more than 90 days away as active', () => {
    const res = classifyWarrantyExpiry('2028-12-31', now);
    assert.ok(res);
    assert.equal(res.status, 'active');
    assert.equal(res.formattedDate, '2028-12-31');
    assert.ok(res.daysRemaining > 90);
  });

  it('marks dates within 90 days (including today) as expiring_soon', () => {
    const today = classifyWarrantyExpiry('2026-12-01', now);
    assert.equal(today?.status, 'expiring_soon');
    assert.equal(today?.daysRemaining, 0);

    const soon = classifyWarrantyExpiry('2027-01-15', now);
    assert.equal(soon?.status, 'expiring_soon');
    assert.equal(soon?.daysRemaining, 45);
  });

  it('marks past dates as expired', () => {
    const past = classifyWarrantyExpiry('2026-11-30', now);
    assert.equal(past?.status, 'expired');
    assert.equal(past?.daysRemaining, -1);
  });

  it('returns null for empty or invalid values', () => {
    assert.equal(classifyWarrantyExpiry(null, now), null);
    assert.equal(classifyWarrantyExpiry('', now), null);
    assert.equal(classifyWarrantyExpiry('not-a-date', now), null);
  });
});

describe('toggleStatusOverviewFilter', () => {
  it('activates the clicked status when no filter is active', () => {
    assert.deepEqual(toggleStatusOverviewFilter(null, 'available'), ['available']);
    assert.deepEqual(toggleStatusOverviewFilter([], 'in_use'), ['in_use']);
  });

  it('switches to the clicked status when a different status is active', () => {
    assert.deepEqual(toggleStatusOverviewFilter(['available'], 'broken'), ['broken']);
    assert.deepEqual(toggleStatusOverviewFilter(['available', 'broken'], 'available'), ['available']);
  });

  it('clears the filter when clicking the already sole active status', () => {
    assert.equal(toggleStatusOverviewFilter(['available'], 'available'), null);
    assert.equal(toggleStatusOverviewFilter(['In Use'], 'in_use', (v) => String(v).toLowerCase().replace(/\s+/g, '_')), null);
  });

  it('ignores the synthetic __unknown status', () => {
    assert.deepEqual(toggleStatusOverviewFilter(['available'], '__unknown'), ['available']);
  });
});

describe('parseSystemInfoSections', () => {
  it('groups nested agent system_info, deduplicates network fields, and formats battery sentinels', () => {
    const parsed = parseSystemInfoSections({
      os_name: 'Windows 11',
      os_build: '',
      hostname: 'HC-C-007F5',
      ip_address: '10.184.138.141',
      boot_time: '2026-12-01 10:22:47',
      memory: { capacity_gb: 31.67, available_gb: 5.34, used_gb: 26.33, percent: 83.1 },
      battery: { percent: 98, secs_left: -2, plugged_in: true },
      network: { hostname: 'HC-C-007F5', ip_address: '10.184.138.141', mac_address: '7C:57:58:D2:60:B2' },
      gpus: [],
    });

    assert.equal(parsed.headline, 'HC-C-007F5');
    assert.equal(parsed.subtitle, 'Windows 11');
    const ids = parsed.sections.map((s) => s.id);
    assert.deepEqual(ids, ['os', 'memory', 'network', 'battery']);

    const network = parsed.sections.find((s) => s.id === 'network');
    assert.equal(network?.rows.length, 3); // hostname/ip deduplicated

    const battery = parsed.sections.find((s) => s.id === 'battery');
    assert.equal(battery?.meter?.percent, 98);
    assert.equal(battery?.rows.find((r) => r.key === 'battery.secs_left')?.value, 'Unlimited (AC power)');
    assert.equal(battery?.rows.find((r) => r.key === 'battery.plugged_in')?.value, 'Plugged in (AC)');
  });

  it('also parses dot-notated flattened objects and legacy item/value arrays', () => {
    const flatParsed = parseSystemInfoSections({
      'memory.capacity_gb': 2048,
      'memory.used_gb': 1024,
      'memory.percent': 50,
      'network.ip_address': '10.0.0.5',
      custom_asset_note: 'Rack B',
    });
    const mem = flatParsed.sections.find((s) => s.id === 'memory');
    assert.equal(mem?.rows.find((r) => r.key === 'memory.capacity_gb')?.value, '2 TB');
    assert.equal(mem?.rows.find((r) => r.key === 'memory.used_gb')?.value, '1 TB');
    assert.equal(flatParsed.sections.find((s) => s.id === 'other')?.rows[0]?.value, 'Rack B');

    const legacyParsed = parseSystemInfoSections([
      { item: 'os_name', value: 'Ubuntu 24.04' },
      { item: 'bios_version', value: '1.2.3' },
    ]);
    assert.deepEqual(legacyParsed.sections.map((s) => s.id), ['os', 'hardware']);
  });
});
