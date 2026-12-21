/** Paper entry: the P-numbers auditors write on the sheet, and the order photos are numbered in. */

/** "3, 4", "P3 P4", "p3;5" -> [3, 4] / [3, 5]. Unknown bits are ignored; duplicates dropped; order kept. */
export function parsePhotoNumbers(text: string): number[] {
  const seen = new Set<number>();
  const numbers: number[] = [];
  for (const match of text.matchAll(/p?\s*(\d{1,4})/gi)) {
    const value = Number(match[1]);
    if (value > 0 && !seen.has(value)) {
      seen.add(value);
      numbers.push(value);
    }
  }
  return numbers;
}

export function formatPhotoNumbers(numbers: readonly number[]): string {
  return numbers.map((n) => `P${n}`).join(', ');
}

export interface DroppedFile {
  name: string;
  lastModified: number;
}

/**
 * Upload order for a dropped batch: file time, then name, like the server numbers by capture time, then file name.
 * The server's EXIF time decides the final P-number; this only keeps the tray steady while uploads run.
 */
export function sortDroppedFiles<T extends DroppedFile>(files: readonly T[]): T[] {
  return [...files].sort((a, b) => a.lastModified - b.lastModified || a.name.localeCompare(b.name));
}

/** Files the server accepts by name or type (it checks the content itself). */
export function isAcceptedPhotoFile(file: { name: string; type: string }): boolean {
  if (/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type)) return true;
  return /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
}
