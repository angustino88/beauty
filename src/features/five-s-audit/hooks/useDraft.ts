import { useState } from 'react';

/**
 * A local draft of a value the server owns (a remark, the P-numbers of a row). The draft follows the server value
 * whenever that changes, and otherwise keeps what the user typed until they commit it.
 */
export function useDraft<T>(source: T) {
  const [draft, setDraft] = useState(source);
  const [seen, setSeen] = useState(source);
  if (!Object.is(seen, source)) {
    setSeen(source);
    setDraft(source);
  }
  return [draft, setDraft] as const;
}
