import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import styles from './RequisitionSheet.module.css';
import type { ILineCellChange } from '../types';
import { describeChange } from '../sheet';

export interface CellHoverCardHandle {
  show: (target: HTMLElement, key: string) => void;
  hide: () => void;
}

interface CellHoverCardProps {
  history: ReadonlyMap<string, ILineCellChange>;
  currentUserId: number | null | undefined;
}

const HOVER_DELAY_MS = 600;

/**
 * "Who changed this cell" on hover. It holds its own state and is driven imperatively, so hovering does not
 * re-render the whole sheet.
 */
export const CellHoverCard = forwardRef<CellHoverCardHandle, CellHoverCardProps>(({ history, currentUserId }, ref) => {
  const [shown, setShown] = useState<{ key: string; top: number; left: number } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useImperativeHandle(ref, () => ({
    show: (target, key) => {
      window.clearTimeout(timer.current);
      setShown(null);
      timer.current = window.setTimeout(() => {
        const rect = target.getBoundingClientRect();
        setShown({ key, top: rect.bottom + 4, left: rect.left });
      }, HOVER_DELAY_MS);
    },
    hide: () => {
      window.clearTimeout(timer.current);
      setShown(null);
    },
  }));
  const change = shown ? history.get(shown.key) : undefined;
  if (!shown || !change) return null;
  return (
    <div className={styles.hoverCard} style={{ top: shown.top, left: shown.left }} role="tooltip">
      {describeChange(change, currentUserId)}
    </div>
  );
});
CellHoverCard.displayName = 'CellHoverCard';
