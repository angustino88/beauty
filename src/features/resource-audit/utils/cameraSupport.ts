export interface DetectedBarcode {
  rawValue?: string;
}

export interface BarcodeDetectorLike {
  detect: (source: ImageBitmapSource) => Promise<DetectedBarcode[]>;
}

export interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
}

/** What the browser's own reader scans, and what the fallback reader does. */
export const NATIVE_FORMATS = ['QR Code', 'Code 128', 'Code 39', 'Data Matrix', 'EAN-13'] as const;
export const FALLBACK_FORMATS = ['QR Code'] as const;

export function getNativeBarcodeDetector(): BarcodeDetectorConstructor | null {
  if (typeof window === 'undefined') return null;
  const ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
  return typeof ctor === 'function' ? ctor : null;
}

/**
 * The browser's reader, or for browsers without one (Chrome and Edge on Windows, Safari, Firefox) the `qr` package,
 * which has the same interface but reads QR codes only. It is downloaded when the camera first opens.
 */
export async function loadBarcodeDetector(): Promise<BarcodeDetectorConstructor> {
  const native = getNativeBarcodeDetector();
  if (native) return native;
  const { BarcodeDetector } = await import('qr/decode.js');
  return BarcodeDetector as unknown as BarcodeDetectorConstructor;
}

/** Browsers offer the camera on https (and localhost) only. */
export function isCameraScannerSupported(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
}
