import { useEffect, useRef } from 'react';
import {
  feedUsbScannerKey,
  USB_SCANNER_MAX_GAP_MS,
  USB_SCANNER_MIN_LENGTH,
  type UsbBurstState,
} from '../utils/parseScanPayload';

interface UseUsbBarcodeScannerOptions {
  enabled: boolean;
  onScan: (rawValue: string) => void;
  /** Optional element ID of the dedicated scan input so bursts typed there are handled cleanly by the input's own submit. */
  dedicatedInputId?: string;
}

function isUserTypingTarget(target: EventTarget | null, dedicatedInputId?: string): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (dedicatedInputId && target.id === dedicatedInputId) return true;
  const tag = target.tagName;
  return (
    tag === 'INPUT'
    || tag === 'TEXTAREA'
    || tag === 'SELECT'
    || target.isContentEditable
    || Boolean(target.closest('.lm-ui-modal, .lm-ui-drawer'))
  );
}

/**
 * Listens globally for USB / Bluetooth HID keyboard-wedge barcode & QR scanners.
 * Hardware scanners emit keystrokes rapidly (< 110ms apart) followed by Enter/Tab.
 * Captures scans even when focus has moved away from the dedicated scan bar (e.g. after clicking Pass).
 */
export function useUsbBarcodeScanner({
  enabled,
  onScan,
  dedicatedInputId,
}: UseUsbBarcodeScannerOptions): void {
  const onScanRef = useRef(onScan);
  const burstRef = useRef<UsbBurstState>({ buffer: '', lastKeyTime: 0 });

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    if (!enabled) {
      burstRef.current = { buffer: '', lastKeyTime: 0 };
      return () => undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isUserTypingTarget(event.target, dedicatedInputId)) {
        burstRef.current = { buffer: '', lastKeyTime: 0 };
        return;
      }

      const now = performance.now();
      const { nextState, scannedValue } = feedUsbScannerKey(
        burstRef.current,
        event.key,
        now,
        {
          maxGapMs: USB_SCANNER_MAX_GAP_MS,
          minLength: USB_SCANNER_MIN_LENGTH,
        },
      );
      burstRef.current = nextState;

      if (scannedValue) {
        event.preventDefault();
        event.stopPropagation();
        onScanRef.current(scannedValue);
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      burstRef.current = { buffer: '', lastKeyTime: 0 };
    };
  }, [enabled, dedicatedInputId]);
}
