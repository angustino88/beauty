import { useSyncExternalStore } from 'react';

/** The currency the user picked to view amounts in; null shows each amount in its own currency. Per browser. */
const STORAGE_KEY = 'lm.displayCurrency';
const listeners = new Set<() => void>();

function read(): string | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value && /^[A-Z]{3}$/.test(value) ? value : null;
  } catch {
    return null;
  }
}

let current: string | null = typeof window === 'undefined' ? null : read();

export function setDisplayCurrency(code: string | null): void {
  current = code;
  try {
    if (code) window.localStorage.setItem(STORAGE_KEY, code);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage unavailable (private mode): the choice lasts for this tab only.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      current = read();
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function useDisplayCurrency(): [string | null, (code: string | null) => void] {
  const value = useSyncExternalStore(subscribe, () => current, () => null);
  return [value, setDisplayCurrency];
}
