import { useEffect, useState } from "react";
import { History, Pause, Play } from "lucide-react";
import type { RoomReplay } from "../../hooks/useRoomReplay";
import { REPLAY_HOURS } from "../../utils/telemetryReplay";

const TIME = new Intl.DateTimeFormat(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" });

/** Toggle and hour slider of the 24-hour overlay replay, inside the heat legend. */
export function ReplayBar({ replay }: { replay: RoomReplay }) {
  const [playing, setPlaying] = useState(false);
  const times = replay.replay?.times ?? [];
  const last = times.length - 1;
  const { frame, setFrame } = replay;

  useEffect(() => {
    if (!playing || replay.status !== "ready") return;
    const timer = window.setInterval(() => setFrame(frame >= last ? 0 : frame + 1), 700);
    return () => window.clearInterval(timer);
  }, [playing, replay.status, frame, last, setFrame]);

  if (!replay.available) return null;
  const open = replay.status !== "off";
  return (
    <span className="dcim-replay" data-testid="overlay-replay">
      <button
        type="button"
        aria-pressed={open}
        onClick={() => {
          setPlaying(false);
          replay.toggle();
        }}
        title={`Replay the last ${REPLAY_HOURS} hours from the telemetry history`}
      >
        <History size={12} aria-hidden="true" /> {open ? "Live" : `${REPLAY_HOURS} h replay`}
      </button>
      {replay.status === "loading" ? <small>Loading history…</small> : null}
      {replay.status === "error" ? <small role="alert">{replay.error ?? "History is not available."}</small> : null}
      {replay.status === "empty" ? <small>No history for this room in the last {REPLAY_HOURS} h.</small> : null}
      {replay.status === "ready" ? (
        <>
          <button type="button" aria-label={playing ? "Pause replay" : "Play replay"} onClick={() => setPlaying(!playing)}>
            {playing ? <Pause size={12} aria-hidden="true" /> : <Play size={12} aria-hidden="true" />}
          </button>
          <input
            type="range"
            aria-label="Replay hour"
            min={0}
            max={last}
            step={1}
            value={frame}
            aria-valuetext={TIME.format(new Date(times[frame]))}
            onChange={(event) => setFrame(Number(event.target.value))}
          />
          <output data-testid="overlay-replay-time">{TIME.format(new Date(times[frame]))}</output>
        </>
      ) : null}
    </span>
  );
}
