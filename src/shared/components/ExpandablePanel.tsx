import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, Tooltip } from '@/components/ui/controls';
import { ShrinkOutlined } from '@/shared/icons';
import styles from './ExpandablePanel.module.css';

interface ExpandablePanelProps {
  expanded: boolean;
  onClose: () => void;
  /** Heading of the full-screen editor, such as "Line items". */
  title: React.ReactNode;
  /** A line under the heading, such as the document number. */
  subtitle?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Shows its content in place, or in a full-screen editor when `expanded`. The content is mounted once and its DOM
 * moves between the two places, so editing state (undo history, selection, unsaved cells) survives the switch.
 */
export const ExpandablePanel: React.FC<ExpandablePanelProps> = ({ expanded, onClose, title, subtitle, children }) => {
  const [host] = useState(() => {
    const element = document.createElement('div');
    element.className = styles.host;
    return element;
  });
  const slotRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const target = expanded ? bodyRef.current : slotRef.current;
    if (target && host.parentElement !== target) target.appendChild(host);
    if (expanded) dialogRef.current?.focus();
  }, [expanded, host]);

  useEffect(() => () => host.remove(), [host]);

  // In React the editor still sits inside the page (often a drawer), so Esc would bubble up and close that too.
  // While expanded, Esc that nothing inside used (such as leaving a cell) closes only the editor.
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!expanded || event.key !== 'Escape') return;
    event.stopPropagation();
    if (!event.defaultPrevented) onClose();
  };

  return (
    <>
      <div ref={slotRef} />
      {createPortal(<div onKeyDown={onKeyDown}>{children}</div>, host)}
      {expanded &&
        createPortal(
          <div className={styles.overlay}>
            <div
              ref={dialogRef}
              className={styles.dialog}
              role="dialog"
              data-keeps-escape
              aria-modal="true"
              aria-labelledby="expandable-panel-title"
              tabIndex={-1}
              onKeyDown={onKeyDown}
            >
              <header className={styles.header}>
                <div className={styles.heading}>
                  <h2 id="expandable-panel-title">{title}</h2>
                  {subtitle && <p>{subtitle}</p>}
                </div>
                <Tooltip title="Back to the page (Esc)">
                  <Button icon={<ShrinkOutlined />} onClick={onClose}>
                    Collapse
                  </Button>
                </Tooltip>
              </header>
              <div ref={bodyRef} className={styles.body} />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};
