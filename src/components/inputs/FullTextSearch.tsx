import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useRef } from 'react';

interface FullTextSearchProps {
  /** Controlled value from parent — used to sync when parent resets (e.g. clearAllFilters) */
  value: string;
  /** Called only on Search button click or Enter — NOT on every keystroke */
  onSearch: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function FullTextSearch({ value, onSearch, placeholder, className }: FullTextSearchProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const readInputValue = () => inputRef.current?.value ?? '';

  return (
    <div className={className} style={{ display: 'flex', alignItems: 'stretch', gap: 8, width: '100%', minWidth: 0 }}>
      <div className="full-text-search-input tw:relative" style={{ flex: '1 1 0', minWidth: 0 }}>
        <Input
          ref={inputRef}
          className="tw:peer tw:pr-9"
          key={value}
          defaultValue={value}
          onChange={(e) => {
            const val = e.target.value;
            if (val === '') onSearch('');
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault();
              onSearch(readInputValue());
            }
          }}
          placeholder={placeholder ?? 'Search'}
          aria-label={placeholder ?? 'Search'}
        />
        <Button
          variant="ghost"
          size="icon-sm"
          className="tw:absolute tw:right-1 tw:top-1 tw:peer-placeholder-shown:hidden"
          aria-label="Clear search"
          onClick={() => {
            if (inputRef.current) inputRef.current.value = '';
            inputRef.current?.focus();
            onSearch('');
          }}
        ><X /></Button>
      </div>
      <div className="full-text-search-action" style={{ flex: '0 0 auto' }}>
        {/* A default button: the page's create or confirm action stays the one
            filled primary in the toolbar. */}
        <Button
          variant="outline"
          onClick={() => onSearch(readInputValue())}
          aria-label="Search"
        >
          <Search /> Search
        </Button>
      </div>
    </div>
  );
}
