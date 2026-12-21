import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useRef, useState } from 'react';
import { cn } from '@/shared/lib/utils';

interface FullTextSearchProps {
  /** Controlled value from parent — used to sync when parent resets (e.g. clearAllFilters) */
  value: string;
  /** Submit on Enter or Search. Clearing resets results immediately. */
  onSearch: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function FullTextSearch({ value, onSearch, placeholder, className }: FullTextSearchProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Keep the input mounted when a search is applied, including keyboard focus and selection.
  const [draft, setDraft] = useState(value);
  const [previousValue, setPreviousValue] = useState(value);
  if (value !== previousValue) {
    setPreviousValue(value);
    setDraft(value);
  }

  function clear() {
    setDraft('');
    inputRef.current?.focus();
    if (value) onSearch('');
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
            setDraft(event.target.value);
            if (!event.target.value && value) onSearch('');
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'Enter') {
              event.preventDefault();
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
      <Button variant="outline" onClick={() => onSearch(draft)}>Search</Button>
    </div>
  );
}
