import React, { useState } from 'react';
import { Button, Input, Popover } from '@/components/ui/controls';
import { countLabel } from '@/shared/utils/countLabel';
import styles from './RequisitionSheet.module.css';

interface FillEmptyProps {
  /** The column being filled, such as "Purpose". */
  label: string;
  /** Lines that would be filled. */
  count: number;
  maxLength?: number;
  /** Fills the cells; returns the problem when the value does not fit the column. */
  onFill: (text: string) => string | null;
}

/** One value for every line whose cell is still empty. */
export const FillEmptyFields: React.FC<FillEmptyProps & { onDone: () => void }> = ({ label, count, maxLength, onFill, onDone }) => {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const fill = () => {
    const problem = onFill(text);
    setError(problem);
    if (!problem) onDone();
  };
  return (
    <div className={styles.fillForm}>
      <Input
        size="small"
        autoFocus
        placeholder={`${label} for the empty lines`}
        aria-label={`${label} for the empty lines`}
        aria-invalid={Boolean(error)}
        maxLength={maxLength}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          fill();
        }}
      />
      {error ? <p className={styles.fillError} role="alert">{error}</p> : <p>Lines that already have one keep it. You can undo this.</p>}
      <Button size="small" type="primary" disabled={!text.trim()} onClick={fill}>
        Fill {countLabel(count, 'line')}
      </Button>
    </div>
  );
};

/** The same in a popover behind a button. */
export const FillEmptyForm: React.FC<FillEmptyProps & { children: React.ReactElement }> = ({ children, ...fields }) => {
  const [open, setOpen] = useState(false);
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger="click"
      placement="bottomLeft"
      title={`Same ${fields.label.toLowerCase()} for ${countLabel(fields.count, 'line')}`}
      content={open ? <FillEmptyFields {...fields} onDone={() => setOpen(false)} /> : null}
    >
      {children}
    </Popover>
  );
};
