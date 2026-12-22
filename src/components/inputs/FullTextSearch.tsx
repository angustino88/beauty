import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/shared/lib/utils';

interface FullTextSearchProps {
  /** Controlled value from parent — used to sync when parent resets (e.g. clearAllFilters) */
  value: string;
  /** Called as the user types (once typing pauses), at once on Enter, and at once when cleared. */
  onSearch: (value: string) => void;
  placeholder?: string;
  className?: string;
}

/** How long typing has to pause before the search runs. */
const SEARCH_DELAY_MS = 400;

export function FullTextSearch({ value, onSearch, placeholder, className }: FullTextSearchProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Keep the input mounted when a search is applied, including keyboard focus and selection.
  const [draft, setDraft] = useState(value);
  const [previousValue, setPreviousValue] = useState(value);
  if (value !== previousValue) {
    setPreviousValue(value);
    setDraft(value);
  }

  /** Run the search now, or once typing pauses; skip it when the text hasn't changed. */
  function submit(text: string, now: boolean) {
    window.clearTimeout(timer.current);
    if (now) {
      if (text !== value) onSearch(text);
      return;
    }
    timer.current = window.setTimeout(() => {
      if (text !== value) onSearch(text);
    }, SEARCH_DELAY_MS);
  }

  function clear() {
    setDraft('');
    inputRef.current?.focus();
    submit('', true);
  }

  return (
    <div role="search" aria-label={placeholder ?? 'Search'} className={cn('tw:flex tw:w-full tw:min-w-0 tw:items-center tw:gap-2', className)}>
      <div className="full-text-search-input tw:relative tw:min-w-0 tw:flex-1">
        <Search aria-hidden="true" className="tw:pointer-events-none tw:absolute tw:left-3 tw:top-1/2 tw:size-icon-md tw:-translate-y-1/2 tw:text-muted-foreground" />
        <Input
          ref={inputRef}
          className="tw:pl-9 tw:pr-9"
          value={draft}
          enterKeyHint="search"
          onChange={(event) => {
            const next = event.target.value;
            setDraft(next);
            submit(next, !next);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'Enter') {
              event.preventDefault();
              window.clearTimeout(timer.current);
              onSearch(draft);
            } else if (event.key === 'Escape' && draft) {
              event.preventDefault();
              event.stopPropagation();
              clear();
            }
          }}
          placeholder={placeholder ?? 'Search'}
          aria-label={placeholder ?? 'Search'}
        />
        {draft && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="tw:absolute tw:right-1 tw:top-1/2 tw:-translate-y-1/2"
            aria-label="Clear search"
            onClick={clear}
          ><X /></Button>
        )}
      </div>
    </div>
  );
}
