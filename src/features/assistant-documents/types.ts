/**
 * Documents the chat assistant answers from. The chatbot serves these, not lab-mango, so they are not in the
 * generated client; its README ("Document endpoints") describes them.
 */
export interface AssistantDocument {
  /** File name; for a file in the server's folder, its path there. */
  name: string;
  /** The title the assistant cites; null when the file is not used. */
  title: string | null;
  source: 'upload' | 'folder' | 'example';
  size_bytes: number;
  modified_at: string;
  page_count: number | null;
  is_used: boolean;
  /** Why it is not used, or what is missing from it. */
  problem: string | null;
}

export interface AssistantLibrary {
  documents: AssistantDocument[];
  can_upload: boolean;
  max_file_bytes: number;
  accepted_extensions: string[];
}
