import { useState } from 'react';
import { Button, Checkbox, Input, Modal } from '@/components/ui/controls';
import { ContentLoader } from '@/shared/components/ContentLoader';
import { LoadError } from '@/shared/components/LoadError';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { countLabel } from '@/shared/utils/countLabel';
import type { SoftwareComputerRead } from '@/shared/api/generated/api';
import { useGetSoftwareComputersQuery } from './agentApi';
import { BATCH_LIMITS, computerNote, isReady } from './softwareModel';
import { shortTime } from './useDeployments';
import styles from './Software.module.css';

const PAGE_SIZE = 100;
const HEALTH_TONE: Record<string, 'success' | 'warning' | 'neutral'> = { online: 'success', delayed: 'warning' };

/**
 * Choose computers. Those that cannot install software are listed with the reason; `allowNotReady` lets them be chosen
 * too, for a rule that reaches them once they can.
 */
export function ComputerPicker({ title = 'Choose computers', limit = BATCH_LIMITS.computers, allowNotReady = false, chosen, onChoose, onClose }: {
  title?: string;
  limit?: number;
  allowNotReady?: boolean;
  chosen: readonly number[];
  onChoose: (agentIds: number[]) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const search = useDebouncedValue(text.trim(), 300);
  const [picked, setPicked] = useState<number[]>([...chosen]);
  const { data, currentData, error, isFetching, refetch } = useGetSoftwareComputersQuery(
    { search, pageSize: PAGE_SIZE },
    { refetchOnMountOrArgChange: true },
  );
  const rows = data?.data ?? [];
  const total = data?.meta.pagination.count ?? 0;
  const canUse = (row: SoftwareComputerRead) => allowNotReady || isReady(row);
  const usable = rows.filter(canUse).map((row) => row.agent_id);
  const allPicked = usable.length > 0 && usable.every((id) => picked.includes(id));
  const isFull = picked.length >= limit;

  const toggle = (id: number, on: boolean) => setPicked((ids) => (on ? [...ids, id] : ids.filter((row) => row !== id)));
  const toggleAll = (on: boolean) => setPicked((ids) => {
    const others = ids.filter((id) => !usable.includes(id));
    return on ? [...others, ...usable].slice(0, limit) : others;
  });

  return (
    <Modal
      open
      title={title}
      width={640}
      okText={picked.length ? `Use ${countLabel(picked.length, 'computer')}` : 'Use computers'}
      okButtonProps={{ disabled: picked.length === 0 }}
      onOk={() => onChoose(picked)}
      onCancel={onClose}
      destroyOnHidden
    >
      <div className={styles.picker}>
        <Input.Search
          allowClear
          aria-label="Search computers"
          placeholder="Search by name or SKU"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <div className={styles.pickerHead}>
          <Checkbox
            checked={allPicked}
            indeterminate={!allPicked && usable.some((id) => picked.includes(id))}
            disabled={usable.length === 0}
            onChange={(event) => toggleAll(event.target.checked)}
          >
            {search ? 'All that match' : 'All computers'}
          </Checkbox>
          <span className={styles.muted} role="status">
            {picked.length} chosen{isFull ? ', the most at once' : ''}{' '}
            {picked.length > 0 && <Button type="link" size="small" onClick={() => setPicked([])}>Clear</Button>}
          </span>
        </div>
        {!data ? (
          error && !isFetching
            ? <LoadError what="the computers" error={error} onRetry={() => void refetch()} />
            : <ContentLoader label="Loading computers" />
        ) : rows.length === 0 ? (
          <TableEmpty
            title={search ? 'No matching computers' : 'No computers yet'}
            description={search ? 'Try another name, or clear the search.' : 'Only computers with an active Lab Mango agent are listed here.'}
            action={search ? <Button onClick={() => setText('')}>Clear search</Button> : undefined}
          />
        ) : (
          <ul className={styles.pickerList} aria-label="Computers" aria-busy={isFetching && !currentData}>
            {rows.map((row) => {
              const isPicked = picked.includes(row.agent_id);
              const note = computerNote(row, shortTime);
              return (
                <li key={row.agent_id}>
                  <Checkbox
                    className={styles.pickerRow}
                    checked={isPicked}
                    disabled={!isPicked && (!canUse(row) || isFull)}
                    onChange={(event) => toggle(row.agent_id, event.target.checked)}
                  >
                    <span className={styles.pickerText}>
                      <span className={styles.name}>{row.equipment.name}</span>
                      <span className={styles.meta}>{note && !isReady(row) ? note : row.sku}</span>
                    </span>
                  </Checkbox>
                  <StatusBadge tone={HEALTH_TONE[row.health.value] ?? 'neutral'} label={row.health.label} fit />
                </li>
              );
            })}
          </ul>
        )}
        {total > rows.length && <p className={styles.muted}>The first {rows.length} of {total}. Search to find the others.</p>}
      </div>
    </Modal>
  );
}
