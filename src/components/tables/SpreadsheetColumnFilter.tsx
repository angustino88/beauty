import { useMemo, useState } from 'react';
import { ArrowDownAZ, ArrowDownZA, Funnel, Search } from 'lucide-react';
import { Button } from '@/components/ui/controls';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { normalizeText } from './spreadsheet';
import styles from './SpreadsheetDialog.module.css';

export type FilterValue = { text: string; count: number };

const BLANK_LABEL = '(Blanks)';

/** Excel's AutoFilter for one column: sort, then tick the values to keep. */
export function SpreadsheetColumnFilter({
  label,
  selected,
  readValues,
  onApply,
  onSort,
}: {
  label: string;
  /** The values kept, or undefined when the column isn't filtered. */
  selected: ReadonlySet<string> | undefined;
  /** The column's values on screen, read when the menu opens. */
  readValues: () => FilterValue[];
  onApply: (keep: Set<string> | undefined) => void;
  onSort: (direction: 'asc' | 'desc') => void;
}) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<FilterValue[]>([]);
  const [draft, setDraft] = useState<Set<string>>(new Set());
  const [find, setFind] = useState('');

  const shown = useMemo(() => {
    const term = normalizeText(find);
    return term ? values.filter((value) => normalizeText(value.text || BLANK_LABEL).includes(term)) : values;
  }, [values, find]);
  const shownChecked = shown.filter((value) => draft.has(value.text)).length;
  const allState = shownChecked === 0 ? false : shownChecked === shown.length ? true : 'indeterminate';

  const openChange = (next: boolean) => {
    if (next) {
      const current = readValues();
      setValues(current);
      setDraft(new Set(selected ?? current.map((value) => value.text)));
      setFind('');
    }
    setOpen(next);
  };

  const toggle = (text: string, checked: boolean) => {
    setDraft((current) => {
      const next = new Set(current);
      if (checked) next.add(text);
      else next.delete(text);
      return next;
    });
  };

  const toggleShown = (checked: boolean) => {
    setDraft((current) => {
      const next = new Set(current);
      for (const value of shown) {
        if (checked) next.add(value.text);
        else next.delete(value.text);
      }
      return next;
    });
  };

  const apply = () => {
    const keepsAll = values.every((value) => draft.has(value.text));
    onApply(keepsAll ? undefined : new Set(draft));
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={openChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={styles.filterButton}
          data-active={selected ? 'true' : undefined}
          aria-label={selected ? `Filter ${label} (on)` : `Filter ${label}`}
          title={selected ? 'Filtered. Click to change' : 'Filter this column'}
        >
          <Funnel aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className={`${styles.filterMenu} tw:w-72 tw:p-0`} onOpenAutoFocus={(event) => event.preventDefault()}>
        <div className={styles.filterSort}>
          <button type="button" onClick={() => { onSort('asc'); setOpen(false); }}>
            <ArrowDownAZ aria-hidden />Sort A to Z
          </button>
          <button type="button" onClick={() => { onSort('desc'); setOpen(false); }}>
            <ArrowDownZA aria-hidden />Sort Z to A
          </button>
        </div>
        <div className={styles.filterBody}>
          <label className={styles.filterFind}>
            <Search aria-hidden />
            <input
              type="text"
              value={find}
              placeholder="Search values"
              aria-label={`Search ${label} values`}
              onChange={(event) => setFind(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  apply();
                }
              }}
            />
          </label>
          <div className={styles.filterList} role="group" aria-label={`${label} values`}>
            {shown.length > 0 && (
              <label className={styles.filterOption}>
                <Checkbox checked={allState} onCheckedChange={(checked) => toggleShown(checked === true)} />
                <span className={styles.filterOptionText}>{find ? 'Select all search results' : 'Select all'}</span>
              </label>
            )}
            {shown.map((value) => (
              <label key={value.text} className={styles.filterOption}>
                <Checkbox checked={draft.has(value.text)} onCheckedChange={(checked) => toggle(value.text, checked === true)} />
                <span className={styles.filterOptionText} data-blank={value.text ? undefined : 'true'}>{value.text || BLANK_LABEL}</span>
                <span className={styles.filterCount}>{value.count}</span>
              </label>
            ))}
            {shown.length === 0 && <p className={styles.filterEmpty}>No values match.</p>}
          </div>
        </div>
        <div className={styles.filterFooter}>
          <Button type="text" size="small" disabled={!selected} onClick={() => { onApply(undefined); setOpen(false); }}>
            Clear filter
          </Button>
          <Button type="primary" size="small" disabled={draft.size === 0} onClick={apply}>
            Apply
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
