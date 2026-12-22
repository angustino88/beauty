import test from 'node:test';
import assert from 'node:assert/strict';
import encodeQR from 'qr';
import { loadBarcodeDetector, type BarcodeDetectorConstructor } from './cameraSupport.ts';

/** A camera picture of a QR label: black modules on white, with a white border. */
function labelPicture(text: string, scale = 6) {
  const modules = encodeQR(text, 'raw', { border: 4 });
  const size = modules.length * scale;
  const data = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (modules[Math.floor(y / scale)][Math.floor(x / scale)]) data.fill(0, (y * size + x) * 4, (y * size + x) * 4 + 3);
    }
  }
  return { width: size, height: size, data };
}

test('a browser without its own reader reads a QR label with the fallback', async () => {
  // Node has no ImageData and DOMRectReadOnly; the reader goes by the type tag of its input.
  (globalThis as Record<string, unknown>).DOMRectReadOnly ??= class {};
  const Detector = await loadBarcodeDetector();
  const detector = new Detector({ formats: ['qr_code', 'code_128', 'code_39', 'ean_13', 'data_matrix'] });
  const read = (picture: object) =>
    detector.detect({ ...picture, [Symbol.toStringTag]: 'ImageData' } as unknown as ImageBitmapSource);

  assert.equal((await read(labelPicture('BCH-ADAS-01')))[0]?.rawValue, 'BCH-ADAS-01');
  const blank = { width: 200, height: 200, data: new Uint8ClampedArray(200 * 200 * 4).fill(255) };
  assert.deepEqual(await read(blank), []);
});

test("the browser's own reader is used when it has one", async () => {
  const globals = globalThis as Record<string, unknown>;
  const Native = class {} as unknown as BarcodeDetectorConstructor;
  globals.window = { BarcodeDetector: Native };
  try {
    assert.equal(await loadBarcodeDetector(), Native);
  } finally {
    delete globals.window;
  }
});
