import { useState } from 'react';
import { Button, Tooltip } from '@/components/ui/controls';
import { ExpandOutlined } from '@/shared/icons';
import { SpreadsheetDialog, type SpreadsheetDialogProps } from './SpreadsheetDialog';

export type ExpandTableButtonProps<T extends object> = Omit<SpreadsheetDialogProps<T>, 'open' | 'onOpenChange'> & {
  /** Show only the icon, for a crowded toolbar. */
  iconOnly?: boolean;
};

/** A toolbar button that opens a table in the spreadsheet view. */
export function ExpandTableButton<T extends object>({ iconOnly = false, ...sheet }: ExpandTableButtonProps<T>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tooltip title="Open this table in a large spreadsheet view">
        <Button
          icon={<ExpandOutlined aria-hidden />}
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-label={iconOnly ? `Expand ${sheet.title.toLowerCase()} table` : undefined}
        >
          {iconOnly ? undefined : 'Expand'}
        </Button>
      </Tooltip>
      <SpreadsheetDialog<T> {...sheet} open={open} onOpenChange={setOpen} />
    </>
  );
}
