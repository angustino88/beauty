import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';

/**
 * The filter, search text and page of a list. The filter (`?show=`) is in the address, so other pages can link to it;
 * `?q=` only starts the search. Any change goes back to the first page.
 */
export function useListFilter<F extends string>(filters: readonly F[], fallback: F) {
  const [params, setParams] = useSearchParams();
  const [text, setTextState] = useState(() => params.get('q') ?? '');
  const [page, setPage] = useState(1);
  const search = useDebouncedValue(text.trim(), 300);
  const shown = filters.find((value) => value === params.get('show')) ?? fallback;
  /** The chosen filter until the address has it, which can take a moment: a click shows at once. */
  const [next, setNext] = useState<{ from: F; to: F } | null>(null);
  if (next && next.from !== shown) setNext(null);
  const filter = next?.from === shown ? next.to : shown;

  const write = (values: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(values)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    setParams(next, { replace: true });
    setPage(1);
  };
  return {
    params,
    write,
    filter,
    setFilter: (value: F) => { setNext({ from: shown, to: value }); write({ show: value === fallback ? null : value }); },
    text,
    search,
    setText: (value: string) => { setTextState(value); setPage(1); },
    page,
    setPage,
    /** Everything back to the full list, also filters of the page itself. */
    clear: (...names: string[]) => { setNext(null); setTextState(''); write(Object.fromEntries(['show', 'q', ...names].map((name) => [name, null]))); },
  };
}
