import type React from 'react';
import { Link } from 'react-router-dom';
import styles from './DocKey.module.css';

type DocKeyProps = {
  value: string;
  /** Opens the document at this route. */
  to?: string;
  state?: unknown;
  /** Opens the document in place (a drawer); renders a button. */
  onClick?: () => void;
  title?: string;
};

/**
 * A document number shown the way Service Desk shows ticket keys: a small monospace pill.
 * Use it for every ticket, requisition and receipt number in tables, so they all read alike.
 */
export const DocKey: React.FC<DocKeyProps> = ({ value, to, state, onClick, title }) => {
  if (to) {
    return <Link className={styles.key} to={to} state={state} title={title}>{value}</Link>;
  }
  if (onClick) {
    return (
      <button
        type="button"
        className={styles.key}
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
  return <span className={styles.key} title={title}>{value}</span>;
};
