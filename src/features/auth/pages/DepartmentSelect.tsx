import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Button, Tooltip } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import {
  getPreferredBackendPrefix,
  orderChoices,
  pingBackend,
  signalBars,
  type BackendStatus,
  type RoutedBackend,
} from "@/shared/lib/backendTarget";
import styles from "./DepartmentSelect.module.css";

interface DepartmentSelectProps {
  choices: RoutedBackend[];
  onChoose: (backend: RoutedBackend) => void;
  onCancel: () => void;
}

const label = (d: RoutedBackend) => d.name || d.backendId;

function monogram(name: string): string {
  const words = name.trim().split(/[\s_-]+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

function statusText(status: BackendStatus): string {
  if (status.state === "checking") return "Checking…";
  if (status.state === "offline") return "Offline";
  return `${status.latencyMs} ms`;
}

function statusTone(status: BackendStatus): string {
  if (status.state === "checking") return styles.toneChecking;
  if (status.state === "offline") return styles.toneOffline;
  return status.latencyMs < 200 ? styles.toneGood : status.latencyMs < 500 ? styles.toneFair : styles.tonePoor;
}

function SignalBars({ status }: { status: BackendStatus }) {
  const bars = signalBars(status);
  return (
    <svg className={styles.bars} viewBox="0 0 16 14" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          x={i * 4 + 0.5}
          y={10 - i * 3}
          width="3"
          height={4 + i * 3}
          rx="1"
          className={i < bars ? styles.barOn : styles.barOff}
        />
      ))}
    </svg>
  );
}

/**
 * Department selector for a user who belongs to several departments (router mode), laid out like a server list:
 * each department is pinged for availability and latency, the one used last comes first and is preselected.
 * Choosing only decides where the user signs in; that department still checks the user's access itself.
 */
export default function DepartmentSelect({ choices, onChoose, onCancel }: DepartmentSelectProps) {
  const titleId = useId();
  const preferredPrefix = useMemo(() => getPreferredBackendPrefix(), []);
  const departments = useMemo(() => orderChoices(choices, preferredPrefix), [choices, preferredPrefix]);
  const [selected, setSelected] = useState<string>(
    () => (departments.find((d) => d.prefix === preferredPrefix) ?? departments[0]).prefix,
  );
  // Ping results tagged with the refresh round they belong to; anything older reads as "checking".
  const [results, setResults] = useState<Record<string, { round: number; status: BackendStatus }>>({});
  const [round, setRound] = useState(0);
  const rowRefs = useRef(new Map<string, HTMLDivElement>());

  useEffect(() => {
    let cancelled = false;
    for (const department of departments) {
      void pingBackend(department).then((status) => {
        if (!cancelled) setResults((prev) => ({ ...prev, [department.prefix]: { round, status } }));
      });
    }
    return () => {
      cancelled = true;
    };
  }, [departments, round]);

  const statuses: Record<string, BackendStatus> = Object.fromEntries(
    departments.map((d) => {
      const result = results[d.prefix];
      return [d.prefix, result && result.round === round ? result.status : { state: "checking" }];
    }),
  );

  const chosen = departments.find((d) => d.prefix === selected) ?? null;
  const checking = Object.values(statuses).some((s) => s.state === "checking");
  const onlineCount = Object.values(statuses).filter((s) => s.state === "online").length;

  const join = useCallback((d: RoutedBackend | null) => d && onChoose(d), [onChoose]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = departments.findIndex((d) => d.prefix === selected);
    const move = (to: number) => {
      const next = departments[(to + departments.length) % departments.length];
      setSelected(next.prefix);
      rowRefs.current.get(next.prefix)?.focus();
    };
    if (event.key === "ArrowDown" || event.key === "ArrowRight") move(index + 1);
    else if (event.key === "ArrowUp" || event.key === "ArrowLeft") move(index - 1);
    else if (event.key === "Home") move(0);
    else if (event.key === "End") move(departments.length - 1);
    else if (event.key === "Enter") join(chosen);
    else return;
    event.preventDefault();
  };

  return (
    <section className={styles.root} aria-labelledby={titleId}>
      <header className={styles.header}>
        <div>
          <h1 id={titleId} className={styles.title}>
            Select a department
          </h1>
          <p className={styles.subtitle}>
            Your account has access to {departments.length} departments.
          </p>
        </div>
        <Tooltip title="Check status again">
          <Button
            className={styles.refresh}
            type="text"
            icon={<ReloadOutlined spin={checking} />}
            onClick={() => setRound((r) => r + 1)}
            disabled={checking}
            aria-label="Refresh department status"
          />
        </Tooltip>
      </header>

      <div className={styles.columns} aria-hidden="true">
        <span>Department</span>
        <span>Status</span>
      </div>

      <div role="radiogroup" aria-labelledby={titleId} className={styles.list} onKeyDown={onKeyDown}>
        {departments.map((department) => {
          const status = statuses[department.prefix] ?? { state: "checking" };
          const isSelected = department.prefix === selected;
          const isLast = department.prefix === preferredPrefix;
          const name = label(department);
          return (
            <div
              key={department.prefix}
              ref={(el) => {
                if (el) rowRefs.current.set(department.prefix, el);
                else rowRefs.current.delete(department.prefix);
              }}
              role="radio"
              aria-checked={isSelected}
              aria-label={`${name}, ${status.state === "online" ? `online, ${status.latencyMs} milliseconds` : status.state}${isLast ? ", last used" : ""}`}
              tabIndex={isSelected ? 0 : -1}
              className={`${styles.row} ${isSelected ? styles.rowSelected : ""} ${status.state === "offline" ? styles.rowOffline : ""}`}
              onClick={() => setSelected(department.prefix)}
              onDoubleClick={() => join(department)}
            >
              <span className={styles.monogram} aria-hidden="true">
                {monogram(name)}
              </span>
              <span className={styles.identity}>
                <span className={styles.nameLine}>
                  <span className={styles.name}>{name}</span>
                  {isLast && <span className={styles.lastUsed}>Last used</span>}
                </span>
                {department.backendId && department.backendId !== name && (
                  <span className={styles.id}>{department.backendId}</span>
                )}
              </span>
              <span className={`${styles.status} ${statusTone(status)}`}>
                <SignalBars status={status} />
                <span className={styles.statusText}>{statusText(status)}</span>
              </span>
            </div>
          );
        })}
      </div>

      <p className={styles.summary} aria-live="polite">
        {checking ? "Checking departments…" : `${onlineCount} of ${departments.length} online`}
        <span className={styles.hint}> · Double-click or press Enter to continue</span>
      </p>

      <div className={styles.actions}>
        <Button onClick={onCancel}>Back</Button>
        <Button type="primary" disabled={!chosen} onClick={() => join(chosen)} className={styles.continue}>
          {chosen ? `Continue to ${label(chosen)}` : "Continue"}
        </Button>
      </div>
    </section>
  );
}
