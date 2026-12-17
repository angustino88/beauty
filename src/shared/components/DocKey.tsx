import type React from 'react';
import { Link } from 'react-router-dom';
import styles from './DocKey.module.css';

type DocKeyProps = {
  value: string;
  /** The document's own page. Rendered as a real link, so open in a new tab and copy link work. */
  to?: string;
  state?: unknown;
  /**
   * Opens the document in place (a drawer). With `to`, only a plain left click does this; a modified or
   * middle click still follows the link. Without `to`, the key renders as a button.
   */
  onClick?: () => void;
  title?: string;
  /** Struck through, for a voided document. */
  voided?: boolean;
};

const plainClick = (event: React.MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * A document number shown the way Service Desk shows ticket keys: a small monospace pill.
 * Use it for every ticket, requisition and receipt number, so they all read alike.
 */
export const DocKey: React.FC<DocKeyProps> = ({ value, to, state, onClick, title, voided }) => {
  const className = voided ? `${styles.key} ${styles.voided}` : styles.key;
  if (to) {
    return (
      <Link
        className={className}
        to={to}
        state={state}
        title={title}
        onClick={(event) => {
          // Inside a clickable table row: open this document, not the row's.
          event.stopPropagation();
          if (onClick && plainClick(event)) {
            event.preventDefault();
            onClick();
          }
        }}
      >
        {value}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button
        type="button"
        className={className}
        title={title}
        onClick={(event) => {
          event.stopPropagation();
          onClick();
        }}
      >
        {value}
      </button>
    );
  }
  return <span className={className} title={title}>{value}</span>;
};
