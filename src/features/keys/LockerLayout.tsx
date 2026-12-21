import { StatusIcon } from "./StatusIcon";
import { useState } from "react";
import { Select, Tooltip } from "@/components/ui/controls";
import type { Slot } from "./api";
import "./locker.css";

type Position = Slot & { label: string; color: string };
type Props = {
  name: string;
  lockerId: number;
  positions: Position[];
  selected?: number;
  onSelect: (id: number) => void;
};

function HangingKey() {
  return (
    <svg className="kl-key" viewBox="0 0 60 70" aria-hidden="true">
      <circle
        cx="30"
        cy="19"
        r="10"
        fill="none"
        stroke="#1d2631"
        strokeWidth="4"
      />
      <circle
        cx="30"
        cy="19"
        r="10"
        fill="none"
        stroke="#e9edf4"
        strokeWidth="2"
      />
      <g transform="rotate(24 30 29)">
        <path
          fill="url(#kl-metal)"
          stroke="#7f8897"
          d="M25 40h10v17l-3 3 3 3-5 6-5-5z"
        />
        <path stroke="#697685" strokeWidth="1.5" d="M28 42v22" />
        <path
          fill="url(#kl-metal)"
          stroke="#a1afc4"
          fillRule="evenodd"
          d="M19 30q11-13 22 0v10l-7 5h-8l-7-5z M26 30a4 3 0 1 0 8 0a4 3 0 1 0 -8 0"
        />
      </g>
      <g transform="rotate(-17 32 29)">
        <rect
          x="29"
          y="24"
          width="16"
          height="32"
          rx="6"
          fill="currentColor"
          stroke="#ffffff77"
        />
        <circle cx="37" cy="29" r="2" fill="#293145" />
        <path stroke="#ffffffad" strokeWidth="2" d="M34 37h6m-6 5h6m-6 5h6" />
      </g>
    </svg>
  );
}

export function LockerLayout({
  name,
  lockerId,
  positions,
  selected,
  onSelect,
}: Props) {
  const storageKey = "labmango:locker-columns:" + lockerId;
  const limit = Math.min(positions.length, 20);
  const [columns, setColumns] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(storageKey));
      if (Number.isInteger(saved) && saved > 0 && saved <= limit) return saved;
    } catch {
      /* Browser storage may be disabled. */
    }
    return Math.min(5, limit);
  });
  const rows = Math.ceil(positions.length / columns);
  const counts = new Map<string, { color: string; count: number }>();
  positions.forEach(({ label, color }) =>
    counts.set(label, { color, count: (counts.get(label)?.count ?? 0) + 1 }),
  );
  return (
    <div className="kl">
      <div className="ks-between">
        <strong>{positions.length} slots</strong>
        <Tooltip title="Slots per row · Saved in this browser">
          <Select
            aria-label="Slots per row"
            size="small"
            value={columns}
            options={Array.from({ length: limit }, (_, i) => ({
              value: i + 1,
              label: i + 1 + " per row",
            }))}
            onChange={(v) => {
              setColumns(v);
              try {
                localStorage.setItem(storageKey, String(v));
              } catch {
                /* Use the session value. */
              }
            }}
          />
        </Tooltip>
      </div>
      <svg
        width="0"
        height="0"
        style={{ position: "absolute" }}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="kl-metal">
            <stop stopColor="#9faaba" />
            <stop offset=".4" stopColor="#fff" />
            <stop offset="1" stopColor="#bfc8d6" />
          </linearGradient>
        </defs>
      </svg>
      <div className="kl-case">
        <div className="kl-plate">
          <strong>{name}</strong>
          <span>Manual</span>
        </div>
        <div
          className="kl-door"
          role="group"
          aria-label={name + " locker layout"}
        >
          {Array.from({ length: rows }, (_, r) => (
            <div
              className="kl-rail"
              key={r}
              style={{
                gridTemplateColumns:
                  "repeat(" + columns + ", minmax(49px,1fr))",
                minWidth: columns * 49,
              }}
            >
              {positions.slice(r * columns, (r + 1) * columns).map((s) => {
                const number = String(s.number).padStart(2, "0");
                const title = ["Slot " + number, s.key?.name, s.label]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <Tooltip key={s.id} title={title}>
                    <button
                      type="button"
                      className={"kl-hook " + s.color}
                      aria-label={title}
                      aria-pressed={s.id === selected}
                      onClick={() => onSelect(s.id)}
                    >
                      <span className="kl-id">
                        <StatusIcon label={s.label} />
                        {number}
                      </span>
                      <span className="kl-socket" />
                      {s.key && !s.key.loan ? (
                        <HangingKey />
                      ) : (
                        <span className="kl-empty">
                          {s.key
                            ? s.label === "Overdue"
                              ? "LATE"
                              : "OUT"
                            : "—"}
                        </span>
                      )}
                    </button>
                  </Tooltip>
                );
              })}
            </div>
          ))}
        </div>
        <div className="kl-base" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="kl-legend">
        {Array.from(counts, ([label, { color, count }]) => (
          <span className={"ks-status " + color} key={label}>
            <StatusIcon label={label} />
            {label}
            <b>{count}</b>
          </span>
        ))}
      </div>
      <small>
        Choose a slot to see its key. Positions follow slot numbers from left to
        right. Row width is saved on this device.
      </small>
    </div>
  );
}
