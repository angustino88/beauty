import { StatusBadge } from '@/shared/components/StatusBadge';
import { InlineAlert } from '@/shared/notifications';
import { formatDateTime } from '@/shared/utils/formatDate';
import { userLabel } from '@/shared/utils/userRef';
import { commandStatus, formatDuration, type AgentCommand } from './commandModel';
import { softwareTarget, type SoftwareResult } from './softwareModel';
import styles from './ComputingAgent.module.css';

/** How an installation or removal went, with what the installer wrote. Agent data: shown as text only. */
export function SoftwareResultView({ command, result }: { command: AgentCommand; result: SoftwareResult }) {
  const status = commandStatus(command);
  const by = userLabel(command.created_by);
  return (
    <div className={styles.output}>
      <div className={styles.outputMeta}>
        <StatusBadge tone={status.tone} label={status.label} fit />
        <span className={styles.mono}>{softwareTarget(command)}</span>
        <span className={styles.muted}>
          {result.exitCode !== null && <>exit code {result.exitCode} · </>}
          {formatDuration(result.durationMs)}
          {command.completed_at && <> · {formatDateTime(command.completed_at)}</>}
          {result.isTruncated && ' · shortened by the agent'}
        </span>
      </div>
      {command.result_detail && <p className={styles.outputReason}>{command.result_detail}</p>}
      {result.isRebootRequired && (
        <InlineAlert
          variant="warning"
          title="Restart the computer to finish"
          description="Windows completes this change at the next restart. The agent does not restart the computer by itself."
        />
      )}
      {command.reason && (
        <p className={styles.outputReason}>
          <span className={styles.muted}>Reason:</span> {command.reason}{by && <span className={styles.muted}> · {by}</span>}
        </p>
      )}
      <pre className={styles.terminal} aria-label="Installer output">{result.output || 'No output.'}</pre>
    </div>
  );
}
