import assert from "node:assert/strict";
import test from "node:test";

import dayjs from "dayjs";
import timezone from "dayjs/plugin/timezone.js";
import utc from "dayjs/plugin/utc.js";

import { monitoringPeriodWindow } from "./periodWindow.ts";

dayjs.extend(utc);
dayjs.extend(timezone);

test("monitoringPeriodWindow covers whole days with exclusive end", () => {
  const start = dayjs.tz("2026-12-01 14:35:00", "Asia/Ho_Chi_Minh");
  const end = dayjs.tz("2026-12-03 09:10:00", "Asia/Ho_Chi_Minh");

  assert.deepEqual(monitoringPeriodWindow([start, end]), {
    occurred_at_after: "2026-12-01T00:00:00+07:00",
    occurred_at_before: "2026-12-04T00:00:00+07:00",
  });
});

test("monitoringPeriodWindow includes the full single picked day", () => {
  const day = dayjs.tz("2026-12-01 23:59:59", "UTC");

  assert.deepEqual(monitoringPeriodWindow([day, day]), {
    occurred_at_after: "2026-12-01T00:00:00Z",
    occurred_at_before: "2026-12-02T00:00:00Z",
  });
});

test("monitoringPeriodWindow preserves local midnight across a DST spring-forward boundary", () => {
  // Ant Design DatePicker passes local dayjs instances; America/New_York springs forward on 2026-03-08 (-05:00 -> -04:00).
  const previousTz = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    const day = dayjs("2026-03-08 12:00:00");
    assert.deepEqual(monitoringPeriodWindow([day, day]), {
      occurred_at_after: "2026-03-08T00:00:00-05:00",
      occurred_at_before: "2026-03-09T00:00:00-04:00",
    });
  } finally {
    if (previousTz === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = previousTz;
    }
  }
});

test("monitoringPeriodWindow returns empty bounds when cleared", () => {
  assert.deepEqual(monitoringPeriodWindow(undefined), {
    occurred_at_after: undefined,
    occurred_at_before: undefined,
  });
  assert.deepEqual(monitoringPeriodWindow(null), {
    occurred_at_after: undefined,
    occurred_at_before: undefined,
  });
});
