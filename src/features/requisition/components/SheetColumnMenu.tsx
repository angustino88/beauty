import React, { useState } from 'react';
import { Button, Input, Popover } from '@/components/ui/controls';
import { FilterFilled, FilterOutlined, SortAscendingOutlined, SortDescendingOutlined } from '@/shared/icons';
import { FillEmptyFields } from './FillEmptyForm';
import styles from './RequisitionSheet.module.css';
import type { SheetField } from '../types';
import type { SheetView } from '../sheet';

interface SheetColumnMenuProps {
  field: SheetField;
  label: string;
  numeric: boolean;
  view: SheetView;
  onChange: (view: SheetView) => void;
  /** Filling the empty cells of this column; omitted where every cell has a value or the caller only reads. */
  empty?: { count: number; maxLength?: number; onFill: (text: string) => string | null };
}

/** Sort and filter one column for this person only; others keep their own view. */
export const SheetColumnMenu: React.FC<SheetColumnMenuProps> = ({ field, label, numeric, view, onChange, empty }) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const sorted = view.sort?.field === field ? view.sort.direction : null;
  const filter = view.filters[field]?.trim() ?? '';
  const sortBy = (direction: 'asc' | 'desc' | null) => {
    onChange({ ...view, sort: direction ? { field, direction } : null });
    setOpen(false);
  };
  const applyFilter = (text: string) => {
    onChange({ ...view, filters: { ...view.filters, [field]: text } });
    setOpen(false);
  };
  const [ascending, descending] = numeric ? ['Smallest first', 'Largest first'] : ['A → Z', 'Z → A'];
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setDraft(filter);
      }}
      trigger="click"
      placement="bottomLeft"
      arrow={false}
      content={
        <div className={styles.columnMenu} role="menu" aria-label={`${label} sort and filter`}>
          <Button type={sorted === 'asc' ? 'primary' : 'text'} size="small" block icon={<SortAscendingOutlined />} onClick={() => sortBy('asc')}>
            Sort {ascending}
          </Button>
          <Button type={sorted === 'desc' ? 'primary' : 'text'} size="small" block icon={<SortDescendingOutlined />} onClick={() => sortBy('desc')}>
            Sort {descending}
          </Button>
          {sorted && (
            <Button type="text" size="small" block onClick={() => sortBy(null)}>
              Clear sort
            </Button>
          )}
          <div className={styles.columnMenuDivider} />
          <Input.Search
            size="small"
            allowClear
            autoFocus
            placeholder={`${label} contains…`}
            aria-label={`Filter ${label}`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onSearch={applyFilter}
            enterButton={<Button size="small">Filter</Button>}
          />
          {empty && empty.count > 0 && (
            <>
              <div className={styles.columnMenuDivider} />
              <FillEmptyFields label={label} count={empty.count} maxLength={empty.maxLength} onFill={empty.onFill} onDone={() => setOpen(false)} />
              <div className={styles.columnMenuDivider} />
            </>
          )}
          <p className={styles.columnMenuNote}>Only you see this sort and filter.</p>
        </div>
      }
    >
      <button
        type="button"
        className={`${styles.columnButton} ${sorted || filter ? styles.columnButtonOn : ''}`}
        aria-label={`Sort or filter ${label}${sorted ? `, sorted ${sorted === 'asc' ? 'ascending' : 'descending'}` : ''}${filter ? `, filtered by “${filter}”` : ''}`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        {sorted === 'asc' ? <SortAscendingOutlined /> : sorted === 'desc' ? <SortDescendingOutlined /> : null}
        {filter ? <FilterFilled /> : !sorted ? <FilterOutlined /> : null}
      </button>
    </Popover>
  );
};
