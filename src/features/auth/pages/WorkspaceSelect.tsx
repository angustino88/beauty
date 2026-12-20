import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Button, Tooltip } from "@/components/ui/controls";
import { ReloadOutlined } from "@/shared/icons";
import {
  getPreferredBackendPrefix,
  orderChoices,
  pingBackend,
  signalBars,
  type BackendStatus,
  type RoutedBackend,
} from "@/shared/lib/backendTarget";
import styles from "./WorkspaceSelect.module.css";

interface WorkspaceSelectProps {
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
 * Workspace selector for a user who belongs to several workspaces (router mode), laid out like a server list:
 * each workspace is pinged for availability and latency, the one used last comes first and is preselected.
 * Choosing only decides where the user signs in; that workspace still checks the user's access itself.
 */
export default function WorkspaceSelect({ choices, onChoose, onCancel }: WorkspaceSelectProps) {
  const titleId = useId();
  const preferredPrefix = useMemo(() => getPreferredBackendPrefix(), []);
  const workspaces = useMemo(() => orderChoices(choices, preferredPrefix), [choices, preferredPrefix]);
  const [selected, setSelected] = useState<string>(
    () => (workspaces.find((d) => d.prefix === preferredPrefix) ?? workspaces[0]).prefix,
  );
  // Ping results tagged with the refresh round they belong to; anything older reads as "checking".
  const [results, setResults] = useState<Record<string, { round: number; status: BackendStatus }>>({});
  const [round, setRound] = useState(0);
  const rowRefs = useRef(new Map<string, HTMLDivElement>());

  useEffect(() => {
    let cancelled = false;
    for (const workspace of workspaces) {
      void pingBackend(workspace).then((status) => {
        if (!cancelled) setResults((prev) => ({ ...prev, [workspace.prefix]: { round, status } }));
      });
    }
    return () => {
      cancelled = true;
    };
  }, [workspaces, round]);

  const statuses: Record<string, BackendStatus> = Object.fromEntries(
    workspaces.map((d) => {
      const result = results[d.prefix];
      return [d.prefix, result && result.round === round ? result.status : { state: "checking" }];
    }),
  );

  const chosen = workspaces.find((d) => d.prefix === selected) ?? null;
  const checking = Object.values(statuses).some((s) => s.state === "checking");
  const onlineCount = Object.values(statuses).filter((s) => s.state === "online").length;

  const join = useCallback((d: RoutedBackend | null) => d && onChoose(d), [onChoose]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = workspaces.findIndex((d) => d.prefix === selected);
    const move = (to: number) => {
      const next = workspaces[(to + workspaces.length) % workspaces.length];
      setSelected(next.prefix);
      rowRefs.current.get(next.prefix)?.focus();
    };
    if (event.key === "ArrowDown" || event.key === "ArrowRight") move(index + 1);
    else if (event.key === "ArrowUp" || event.key === "ArrowLeft") move(index - 1);
    else if (event.key === "Home") move(0);
    else if (event.key === "End") move(workspaces.length - 1);
    else if (event.key === "Enter") join(chosen);
    else return;
    event.preventDefault();
  };

  return (
    <section className={styles.root} aria-labelledby={titleId}>
      <header className={styles.header}>
        <div>
          <h1 id={titleId} className={styles.title}>
            Select a workspace
          </h1>
          <p className={styles.subtitle}>
            Your account has access to {workspaces.length} workspaces.
          </p>
        </div>
        <Tooltip title="Check status again">
          <Button
            className={styles.refresh}
            type="text"
            icon={<ReloadOutlined spin={checking} />}
            onClick={() => setRound((r) => r + 1)}
            disabled={checking}
            aria-label="Refresh workspace status"
          />
        </Tooltip>
      </header>

      <div className={styles.columns} aria-hidden="true">
        <span>Workspace</span>
        <span>Status</span>
      </div>

      <div role="radiogroup" aria-labelledby={titleId} className={styles.list} onKeyDown={onKeyDown}>
        {workspaces.map((workspace) => {
          const status = statuses[workspace.prefix] ?? { state: "checking" };
          const isSelected = workspace.prefix === selected;
          const isLast = workspace.prefix === preferredPrefix;
          const name = label(workspace);
          return (
            <div
              key={workspace.prefix}
              ref={(el) => {
                if (el) rowRefs.current.set(workspace.prefix, el);
                else rowRefs.current.delete(workspace.prefix);
              }}
              role="radio"
              aria-checked={isSelected}
              aria-label={`${name}, ${status.state === "online" ? `online, ${status.latencyMs} milliseconds` : status.state}${isLast ? ", last used" : ""}`}
              tabIndex={isSelected ? 0 : -1}
              className={`${styles.row} ${isSelected ? styles.rowSelected : ""} ${status.state === "offline" ? styles.rowOffline : ""}`}
              onClick={() => setSelected(workspace.prefix)}
              onDoubleClick={() => join(workspace)}
            >
              <span className={styles.monogram} aria-hidden="true">
                {monogram(name)}
              </span>
              <span className={styles.identity}>
                <span className={styles.nameLine}>
                  <span className={styles.name}>{name}</span>
                  {isLast && <span className={styles.lastUsed}>Last used</span>}
                </span>
                {workspace.backendId && workspace.backendId !== name && (
                  <span className={styles.id}>{workspace.backendId}</span>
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
        {checking ? "Checking workspaces…" : `${onlineCount} of ${workspaces.length} online`}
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
