import { Button, Tooltip } from '@/components/ui/controls';
import type { SoftwareComputerRead } from '@/shared/api/generated/api';
import { LoadError } from '@/shared/components/LoadError';
import { CloseOutlined, DesktopOutlined, EditOutlined, ExclamationCircleFilled, PlusOutlined } from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import { countLabel } from '@/shared/utils/countLabel';
import { computerNote } from './softwareModel';
import styles from './Software.module.css';

/** The chosen computers as chips: online or not, and why one of them is left out. */
export function ComputerBar({ computers, query, isEmpty, onChoose, onRemove }: {
  computers: readonly SoftwareComputerRead[];
  query: { isFetching: boolean; isError: boolean; error?: unknown; refetch: () => unknown };
  isEmpty: boolean;
  onChoose: () => void;
  onRemove: (agentId: number) => void;
}) {
  if (isEmpty) {
    return (
      <section className={cn(styles.card, styles.computersEmpty)} aria-label="Computers">
        <span className={styles.emptyIcon} aria-hidden="true"><DesktopOutlined /></span>
        <div className={styles.computersEmptyText}>
          <strong>Which computers?</strong>
          <span className={styles.muted}>Choose one or more. The list then shows what they have and what has an update.</span>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={onChoose}>Choose computers</Button>
      </section>
    );
  }
  const leftOut = computers.filter((row) => computerNote(row)?.isLeftOut).length;
  const online = computers.filter((row) => computerNote(row) === null).length;
  const away = computers.length - online - leftOut;
  return (
    <section className={cn(styles.card, styles.computers)} aria-label="Computers">
      <span className={styles.emptyIcon} aria-hidden="true"><DesktopOutlined /></span>
      <div className={styles.computersLabel}>
        <strong>{countLabel(computers.length, 'computer')}</strong>
        <span className={styles.meta}>{[online && `${online} online`, away && `${away} away`, leftOut && `${leftOut} not ready`].filter(Boolean).join(' · ')}</span>
      </div>
      {query.isError && computers.length === 0 ? (
        <LoadError what="the computers" error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <ul className={styles.chips}>
          {computers.map((computer) => {
            const note = computerNote(computer);
            const name = computer.equipment.name;
            return (
              <li key={computer.agent_id} className={cn(styles.chip, note?.isLeftOut && styles.chipLeftOut)}>
                <Tooltip title={note?.text ?? 'Online and ready'}>
                  <span className={styles.chipName}>
                    {note?.isLeftOut
                      ? <ExclamationCircleFilled className={styles.chipWarning} />
                      : <span className={cn(styles.dot, computer.health.value === 'online' && styles.dotOnline)} aria-hidden="true" />}
                    {name}
                    {note && <span className="tw:sr-only">{note.text}</span>}
                  </span>
                </Tooltip>
                <button type="button" className={styles.chipRemove} aria-label={`Leave out ${name}`} onClick={() => onRemove(computer.agent_id)}>
                  <CloseOutlined />
                </button>
              </li>
            );
          })}
          {computers.length === 0 && <li className={styles.muted}>{query.isFetching ? 'Loading…' : 'These computers have no active agent any more.'}</li>}
        </ul>
      )}
      <Button icon={<EditOutlined />} onClick={onChoose}>Change</Button>
    </section>
  );
}
