import {
  memo,
  useDeferredValue,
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
import { searchCatalogTypeahead } from '../utils/parseScanPayload';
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
  flashTick: number;
  isLookingUp: boolean;
  cameraSupported: boolean;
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
  flashTick,
  isLookingUp,
  cameraSupported,
  onSubmit,
  onPick,
  onEscape,
  onOpenCamera,
}: ScanOmnibarProps) {
  const [value, setValue] = useState('');
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  useImperativeHandle(handle, () => ({
    clear: () => {
      setValue('');
      setActiveIndex(-1);
    },
  }), []);

  // Suggestions are computed at lower priority so typing stays responsive.
  const deferredValue = useDeferredValue(value);
  const matches = useMemo(
    () => (focused ? searchCatalogTypeahead(catalog, deferredValue, 6) : []),
    [catalog, deferredValue, focused],
  );

  const pick = (item: CatalogResource) => {
    setActiveIndex(-1);
    onPick(item);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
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
        onSubmit(value);
      }}
    >
      <div className={styles.scanInputContainer}>
        <div
          key={flashTick > 0 ? `flash-${flashTick}` : 'idle'}
          className={`${styles.scanInputBox} ${flashTick > 0 ? styles.scanInputFlash : ''}`}
        >
          <Input
            id={inputId}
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
              setValue(event.target.value);
              setActiveIndex(-1);
            }}
            onKeyDown={handleKeyDown}
            prefix={(
              <span className={styles.scanPrefixIcon}>
                <ScanBarcode size={17} aria-hidden="true" />
              </span>
            )}
            suffix={!value && !focused ? <span className={styles.kbd} aria-hidden="true">/</span> : undefined}
            placeholder={placeholder}
            aria-label="Scan barcode or search by SKU, serial number, or name"
          />
        </div>
      </div>

      <Button
        type="primary"
        size="large"
        htmlType="submit"
        className={styles.scanActionBtn}
        icon={<Search size={15} />}
        loading={isLookingUp}
      >
        Lookup
      </Button>

      <Tooltip title={cameraSupported ? 'Camera scanner' : 'Requires Chrome or Edge'}>
        <Button size="large" className={styles.scanActionBtn} icon={<Camera size={15} />} onClick={onOpenCamera}>
          Camera
        </Button>
      </Tooltip>

      {matches.length > 0 && (
        <div className={styles.typeaheadMenu} role="listbox" aria-label="Suggestions">
          {matches.map((item, idx) => (
            <button
              key={item.uid}
              type="button"
              role="option"
              aria-selected={idx === activeIndex}
              className={`${styles.typeaheadItem} ${idx === activeIndex ? styles.typeaheadItemActive : ''}`}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(item);
              }}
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
    </form>
  );
});
