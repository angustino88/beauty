import {
  memo,
  useDeferredValue,
  useEffect,
  useRef,
  useImperativeHandle,
  useMemo,
  useState,
  type KeyboardEvent,
  type Ref,
  type RefObject,
} from 'react';
import { Button, Input, Tooltip, type InputRef } from 'antd';
import { Camera, ScanBarcode, Search } from 'lucide-react';
import type { CatalogResource } from '../types';
import { isUnambiguousCatalogCode, searchCatalogTypeahead } from '../utils/parseScanPayload';

/** Keys this close together come from a scanner (or a paste), not a person typing. */
const SCANNER_KEY_GAP_MS = 50;
/** A burst at least this long, then a pause, is treated as a finished scan. */
const SCANNER_MIN_BURST = 4;
/** Pause after a scanner burst before looking it up when the scanner sends no Enter. */
const SCANNER_IDLE_MS = 150;
/** Pause after manual typing before opening a code that matches exactly one item. */
const TYPED_CODE_IDLE_MS = 600;
import { AuditResourceBadge } from './AuditBadges';
import styles from '../pages/ResourceAuditPage.module.css';

export interface ScanOmnibarHandle {
  /** Empty the input and close suggestions. */
  clear: () => void;
}

export interface ScanOmnibarProps {
  handle: Ref<ScanOmnibarHandle>;
  inputRef: RefObject<InputRef | null>;
  inputId: string;
  catalog: readonly CatalogResource[];
  placeholder: string;
  /** Last code looked up; shown in the empty box and recalled with ArrowUp. */
  lastScan: string;
  flashTick: number;
  isLookingUp: boolean;
  cameraSupported: boolean;
  busy: boolean;
  onSubmit: (value: string) => void;
  onPick: (item: CatalogResource) => void;
  /** Escape pressed while no suggestions are open. */
  onEscape: () => boolean;
  onOpenCamera: () => void;
}

/**
 * Scan / search box with catalog typeahead. It owns the typed text, so a keystroke re-renders
 * only this box, not the whole audit page.
 */
export const ScanOmnibar = memo(function ScanOmnibar({
  handle,
  inputRef,
  inputId,
  catalog,
  placeholder,
  lastScan,
  flashTick,
  isLookingUp,
  cameraSupported,
  busy,
  onSubmit,
  onPick,
  onEscape,
  onOpenCamera,
}: ScanOmnibarProps) {
  const [value, setValue] = useState('');
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  // Timing of the keystrokes that produced the current value (scanner bursts vs typing).
  const lastKeyAtRef = useRef(0);
  const burstLengthRef = useRef(0);

  useImperativeHandle(handle, () => ({
    clear: () => {
      burstLengthRef.current = 0;
      setValue('');
      setActiveIndex(-1);
    },
  }), []);

  // Suggestions are computed at lower priority so typing stays responsive.
  const deferredValue = useDeferredValue(value);
  const matches = useMemo(
    () => (focused && !busy && deferredValue === value ? searchCatalogTypeahead(catalog, deferredValue, 6) : []),
    [busy, catalog, deferredValue, focused, value],
  );

  useEffect(() => {
    if (activeIndex >= 0) {
      document.getElementById(inputId + '-match-' + activeIndex)?.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, inputId]);

  // Look the value up without waiting for Enter / Lookup when it is clearly complete:
  // a scanner burst that ended without Enter, or a typed code matching exactly one item.
  useEffect(() => {
    const trimmed = value.trim();
    if (busy || !trimmed || activeIndex >= 0) return undefined;
    const fromScanner = burstLengthRef.current >= SCANNER_MIN_BURST
      && burstLengthRef.current >= trimmed.length;
    const delay = fromScanner ? SCANNER_IDLE_MS : TYPED_CODE_IDLE_MS;
    const timer = window.setTimeout(() => {
      if (fromScanner || isUnambiguousCatalogCode(catalog, trimmed)) onSubmit(value);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [activeIndex, busy, catalog, onSubmit, value]);

  const trackKeyTiming = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
    const now = performance.now();
    const isFast = now - lastKeyAtRef.current <= SCANNER_KEY_GAP_MS;
    const inputEl = event.currentTarget;
    const startsFresh = inputEl.value.length === 0 || inputEl.selectionStart === 0;
    burstLengthRef.current = isFast ? burstLengthRef.current + 1 : startsFresh ? 1 : 0;
    lastKeyAtRef.current = now;
  };

  const pick = (item: CatalogResource) => {
    setActiveIndex(-1);
    onPick(item);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    trackKeyTiming(event);
    if (event.key === 'Escape') {
      if (matches.length > 0) {
        event.preventDefault();
        setValue('');
        setActiveIndex(-1);
        return;
      }
      if (onEscape()) event.preventDefault();
      return;
    }
    // Shell-style recall: ArrowUp in the empty box brings back the last scanned code to edit.
    if (event.key === 'ArrowUp' && !value && lastScan) {
      event.preventDefault();
      burstLengthRef.current = 0;
      setValue(lastScan);
      return;
    }
    if (matches.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % matches.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? matches.length - 1 : prev - 1));
    } else if (event.key === 'Enter' && activeIndex >= 0 && activeIndex < matches.length) {
      event.preventDefault();
      pick(matches[activeIndex]);
    }
  };

  return (
    <form
      className={styles.scanForm}
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy && value.trim()) onSubmit(value);
      }}
    >
      <div className={styles.scanInputContainer}>
        <div className={styles.scanInputBox}>
          {flashTick > 0 && <span key={flashTick} className={styles.scanInputFlash} aria-hidden="true" />}
          <Input
            id={inputId}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={matches.length > 0}
            aria-controls={matches.length ? inputId + '-matches' : undefined}
            aria-activedescendant={matches[activeIndex] ? inputId + '-match-' + activeIndex : undefined}
            enterKeyHint="search"
            ref={inputRef}
            size="large"
            allowClear
            autoComplete="off"
            value={value}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              window.setTimeout(() => setFocused(false), 140);
            }}
            onChange={(event) => {
              const next = event.target.value;
              // A paste (or a scanner writing the whole code at once) counts as a burst.
              if (next.length - value.length >= SCANNER_MIN_BURST) burstLengthRef.current = next.length;
              else if (!next) burstLengthRef.current = 0;
              setValue(next);
              setActiveIndex(-1);
            }}
            onKeyDown={handleKeyDown}
            prefix={(
              <span className={styles.scanPrefixIcon}>
                <ScanBarcode size={17} aria-hidden="true" />
              </span>
            )}
            suffix={!value && !focused ? <span className={styles.kbd} aria-hidden="true">/</span> : undefined}
            placeholder={lastScan ? `Last: ${lastScan} · ↑ to edit` : placeholder}
            aria-label="Scan barcode or search by SKU, serial number, or name"
          />
        </div>
        {matches.length > 0 && (
          <div className={styles.typeaheadMenu} role="listbox" id={inputId + '-matches'} aria-label="Suggestions">
            {matches.map((item, idx) => (
              <button
                key={item.uid}
                type="button"
                id={inputId + '-match-' + idx}
                role="option"
                tabIndex={-1}
                aria-selected={idx === activeIndex}
                className={`${styles.typeaheadItem} ${idx === activeIndex ? styles.typeaheadItemActive : ''}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => pick(item)}
              >
                <div className={styles.typeaheadItemMain}>
                  <span className={styles.typeaheadItemTitle}>{item.name || item.sku}</span>
                  <span className={styles.typeaheadItemMeta}>
                    <span className={styles.mono}>{item.sku || item.uid.slice(0, 8)}</span>
                    {item.location ? ` · ${item.location}` : ''}
                  </span>
                </div>
                <AuditResourceBadge type={item.resourceType} compact />
              </button>
            ))}
          </div>
        )}
      </div>

      <Button
        type="primary"
        size="large"
        htmlType="submit"
        className={styles.scanActionBtn}
        icon={<Search size={15} />}
        disabled={busy || !value.trim()}
        loading={isLookingUp}
      >
        Lookup
      </Button>

      <Tooltip title={cameraSupported ? 'Camera scanner' : 'Camera unavailable · View alternatives'}>
        <Button size="large" disabled={busy} className={styles.scanActionBtn} icon={<Camera size={18} />} onClick={onOpenCamera}>
          Camera
        </Button>
      </Tooltip>
    </form>
  );
});
