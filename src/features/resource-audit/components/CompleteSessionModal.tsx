import { useState } from 'react';
import { Button, Input, Modal } from 'antd';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Play,
} from 'lucide-react';
import type { AuditSessionRead } from '@/shared/api/generated/api';
import styles from '../pages/ResourceAuditPage.module.css';

interface CompleteSessionModalProps {
  open: boolean;
  session: AuditSessionRead;
  isCompleting: boolean;
  onClose: () => void;
  onConfirmComplete: (notes: string) => Promise<AuditSessionRead | null>;
  onExportFullCsv: () => void;
  onExportMissingCsv: () => void;
  onStartFollowUp: (sessionId: number) => void;
}

export function CompleteSessionModal({
  open,
  session,
  isCompleting,
  onClose,
  onConfirmComplete,
  onExportFullCsv,
  onExportMissingCsv,
  onStartFollowUp,
}: CompleteSessionModalProps) {
  const [closingNotes, setClosingNotes] = useState(session.notes ?? '');
  const [completedSnapshot, setCompletedSnapshot] = useState<AuditSessionRead | null>(null);

  const activeData = completedSnapshot ?? session;
  const isCompleted = activeData.status?.value === 'completed';
  const projectedMissing = isCompleted
    ? activeData.missing_count
    : activeData.missing_count + activeData.pending_count;
  const followUpCount = projectedMissing + activeData.fail_count;

  const handleConfirm = async () => {
    const updated = await onConfirmComplete(closingNotes.trim());
    if (updated) {
      setCompletedSnapshot(updated);
    }
  };

  const handleClose = () => {
    setCompletedSnapshot(null);
    onClose();
  };

  return (
    <Modal
      title={isCompleted ? 'Audit Session Completed' : 'Complete Audit Session'}
      open={open}
      onCancel={handleClose}
      width={560}
      destroyOnHidden
      footer={
        isCompleted
          ? [
              <Button key="export-full" icon={<Download size={14} />} onClick={onExportFullCsv}>
                Export CSV
              </Button>,
              ...(activeData.missing_count > 0
                ? [
                    <Button key="export-missing" onClick={onExportMissingCsv}>
                      Missing CSV ({activeData.missing_count})
                    </Button>,
                  ]
                : []),
              ...(followUpCount > 0
                ? [
                    <Button
                      key="followup"
                      type="primary"
                      icon={<Play size={14} />}
                      onClick={() => {
                        const sid = activeData.id;
                        handleClose();
                        onStartFollowUp(sid);
                      }}
                    >
                      Follow-up ({followUpCount})
                    </Button>,
                  ]
                : [
                    <Button key="done" type="primary" onClick={handleClose}>
                      Done
                    </Button>,
                  ]),
            ]
          : [
              <Button key="cancel" onClick={handleClose}>
                Keep Scanning
              </Button>,
              <Button
                key="complete"
                type="primary"
                loading={isCompleting}
                onClick={() => void handleConfirm()}
                data-testid="confirm-complete-session"
              >
                {session.pending_count > 0
                  ? `Complete & Mark ${session.pending_count} Missing`
                  : 'Complete Session'}
              </Button>,
            ]
      }
    >
      <div className={styles.completeModalBody}>
        <div className={styles.completeSessionHeader}>
          <span className={styles.completeSessionTitle}>{activeData.title}</span>
          <span className={styles.completeSessionSub}>
            {activeData.expected_count} expected item{activeData.expected_count === 1 ? '' : 's'}
          </span>
        </div>

        <div className={styles.completeStatGrid}>
          <div className={styles.completeStatCard}>
            <span className={`${styles.completeStatNum} ${styles.metricPass}`}>
              {activeData.pass_count}
            </span>
            <span className={styles.completeStatLabel}>Pass</span>
          </div>
          <div className={styles.completeStatCard}>
            <span className={`${styles.completeStatNum} ${activeData.fail_count > 0 ? styles.metricFail : ''}`}>
              {activeData.fail_count}
            </span>
            <span className={styles.completeStatLabel}>Fail</span>
          </div>
          <div className={styles.completeStatCard}>
            <span className={`${styles.completeStatNum} ${projectedMissing > 0 ? styles.metricFail : styles.metricPass}`}>
              {projectedMissing}
            </span>
            <span className={styles.completeStatLabel}>Missing</span>
          </div>
          <div className={styles.completeStatCard}>
            <span className={`${styles.completeStatNum} ${activeData.not_assessed_count > 0 ? styles.metricWarn : ''}`}>
              {activeData.not_assessed_count}
            </span>
            <span className={styles.completeStatLabel}>Not assessed</span>
          </div>
          <div className={styles.completeStatCard}>
            <span className={`${styles.completeStatNum} ${activeData.unexpected_count > 0 ? styles.metricWarn : ''}`}>
              {activeData.unexpected_count}
            </span>
            <span className={styles.completeStatLabel}>Unexpected</span>
          </div>
        </div>

        {!isCompleted ? (
          <>
            {session.pending_count > 0 ? (
              <div className={`${styles.smartAlertRow} ${styles.smartAlertWarning}`}>
                <AlertTriangle size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>
                  <strong>{session.pending_count}</strong> unscanned item
                  {session.pending_count === 1 ? '' : 's'} will be recorded as{' '}
                  <strong>Missing</strong> in the audit log. Equipment status and placements are not changed.
                </span>
              </div>
            ) : (
              <div className={styles.checklistComplete} style={{ margin: 0 }}>
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>All expected items have been audited. Ready to close this session.</span>
              </div>
            )}

            <div className={styles.builderFieldGroup}>
              <span className={styles.builderFieldLabel}>Closing notes (optional)</span>
              <Input.TextArea
                value={closingNotes}
                onChange={(e) => setClosingNotes(e.target.value)}
                maxLength={500}
                autoSize={{ minRows: 2, maxRows: 4 }}
                placeholder="Summary or follow-up notes…"
              />
            </div>
          </>
        ) : (
          <div className={styles.checklistComplete} style={{ margin: 0 }}>
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>
              Session closed. {activeData.missing_count > 0
                ? `${activeData.missing_count} missing audit record${activeData.missing_count === 1 ? '' : 's'} written to Audit Log.`
                : 'Zero missing items.'}
            </span>
          </div>
        )}
      </div>
    </Modal>
  );
}
