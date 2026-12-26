import { useMemo, useState } from "react";
import { skipToken } from "@reduxjs/toolkit/query";
import { Gauge } from "lucide-react";
import { usePermission } from "@/features/auth/hooks/useCan";
import { useGetTargetEnergyQuery } from "@/features/telemetry/api";
import type { Energy } from "@/features/telemetry/types";
import { formatDate } from '@/shared/utils/formatDate';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** An amount as kWh text; the endpoint reports the metric's unit (Wh for `energy_wh`). */
function formatEnergy(amount: string, unit: string): string {
  const value = Number(amount);
  const inKwh = unit === "Wh" ? value / 1000 : unit === "kWh" ? value : null;
  if (inKwh == null) return `${value.toLocaleString(undefined, { maximumFractionDigits: 1 })} ${unit}`;
  const digits = inKwh < 10 ? 2 : inKwh < 100 ? 1 : 0;
  return `${inKwh.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits })} kWh`;
}

const total = (energy: Energy | undefined) => (energy ? formatEnergy(energy.consumption, energy.unit) : "—");

/** Sum of the breakdown rows of one target type, or null when there are none. */
function sumOf(energy: Energy | undefined, type: string): number | null {
  const rows = energy?.targets.filter((row) => row.target?.type === type) ?? [];
  return rows.length ? rows.reduce((sum, row) => sum + Number(row.value), 0) : null;
}

/**
 * Metered energy of the room: the last 24 hours and the last 30 days, with one bar per day. Metering only (no
 * cost). Shown to operators, who may read telemetry energy.
 *
 * The server counts each energy once: a meter on the room's feed supersedes the rack meters inside it. With a feed
 * meter the card says so and adds the rack (station) meters' share as the IT load.
 */
export function RoomEnergyCard({ roomId }: { roomId?: number }) {
  const operator = usePermission("lab_operations.manage");
  // Periods end after the hour the card opened in, so the query arguments, and the cache entry, stay stable.
  const [hour] = useState(() => Math.floor(Date.now() / HOUR_MS) * HOUR_MS);
  const periods = useMemo(
    () => ({
      to: new Date(hour + HOUR_MS).toISOString(),
      from24h: new Date(hour + HOUR_MS - DAY_MS).toISOString(),
      from30d: new Date(hour + HOUR_MS - 30 * DAY_MS).toISOString(),
    }),
    [hour],
  );
  const active = operator && roomId != null;
  const day = useGetTargetEnergyQuery(
    active ? { type: "room", id: roomId, interval: "hour", starts_at_gte: periods.from24h, starts_at_lt: periods.to } : skipToken,
  );
  const month = useGetTargetEnergyQuery(
    active ? { type: "room", id: roomId, interval: "day", starts_at_gte: periods.from30d, starts_at_lt: periods.to } : skipToken,
  );
  if (!active) return null;

  const unit = month.data?.unit ?? "Wh";
  const hasFeed = sumOf(month.data, "room") != null;
  const itMonth = hasFeed ? sumOf(month.data, "station") : null;
  const buckets = month.data?.buckets ?? [];
  const peak = Math.max(0, ...buckets.map((bucket) => Number(bucket.value)));
  const meters = month.data?.channel_count ?? 0;

  return (
    <div className="dcim-energy-card" aria-label="Metered room energy">
      <div className="dcim-energy-head">
        <Gauge size={13} />
        <span>{hasFeed ? "Facility energy · feed meter" : "Metered energy"}</span>
        {month.data && <em>{meters} meter channel{meters === 1 ? "" : "s"}</em>}
      </div>
      {month.isError || day.isError ? (
        <p className="dcim-energy-empty">Energy is unavailable right now.</p>
      ) : month.data != null && meters === 0 ? (
        <p className="dcim-energy-empty">No energy meter reports for this room yet.</p>
      ) : (
        <>
          <div className="dcim-rollup-grid">
            <div>
              <span>Last 24 h</span>
              <strong>{total(day.data)}</strong>
            </div>
            <div>
              <span>Last 30 days</span>
              <strong>{total(month.data)}</strong>
            </div>
            {itMonth != null && (
              <div>
                <span>IT (rack meters), 30 d</span>
                <strong>{formatEnergy(String(itMonth), unit)}</strong>
              </div>
            )}
          </div>
          {buckets.length > 0 && (
            <div className="dcim-energy-bars" role="img" aria-label="Daily energy over the last 30 days">
              {buckets.map((bucket) => (
                <i
                  key={bucket.starts_at}
                  title={`${formatDate(bucket.starts_at)}: ${formatEnergy(bucket.value, unit)}`}
                  style={{ height: `${peak > 0 ? Math.max(4, (Number(bucket.value) / peak) * 100) : 4}%` }}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
