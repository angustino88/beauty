import { formatFileSize } from '../service-desk/attachments.ts';
import type { AssistantDocument, AssistantLibrary } from './types.ts';

/** Why `file` cannot be uploaded, checked before sending it; null when it can. The server checks again. */
export function uploadProblem(file: Pick<File, 'name' | 'size'>, library: AssistantLibrary): string | null {
  const dot = file.name.lastIndexOf('.');
  const extension = dot > 0 ? file.name.slice(dot).toLowerCase() : '';
  if (!library.accepted_extensions.includes(extension)) {
    return `This file type is not supported. Use ${library.accepted_extensions.join(', ')}.`;
  }
  if (file.size > library.max_file_bytes) return `The file is larger than ${formatFileSize(library.max_file_bytes)}.`;
  return null;
}

/** Whether an uploaded document has this name. The server stores names in composed (NFC) form; macOS sends others. */
export function isUploaded(name: string, documents: readonly AssistantDocument[]): boolean {
  const wanted = name.normalize('NFC');
  return documents.some((document) => document.source === 'upload' && document.name === wanted);
}

/** The server's answer when a document of this name was added in the meantime. */
export function isDocumentExists(error: unknown): boolean {
  const data = (error as { data?: { error?: { code?: unknown } } } | null)?.data;
  return data?.error?.code === 'document_exists';
}

/** A server message as a sentence: "no text" → "No text." */
export function asSentence(text: string): string {
  const trimmed = text.trim();
  return trimmed && `${trimmed[0].toUpperCase()}${trimmed.slice(1)}${/[.!?]$/.test(trimmed) ? '' : '.'}`;
}
