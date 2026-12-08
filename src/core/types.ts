import type { ScanStats } from "../types/index.js";

export type {
  AICommitResponse,
  AIDigestSuggestion,
  AppConfig,
  AuthConfig,
  ScanStats,
  SecretCheckResult,
  TreeIgnoreMode,
} from "../types/index.js";

export interface FSEntry {
  name: string;
  /** POSIX relative path from root, e.g. "src/index.ts" */
  relPath: string;
  isDirectory: boolean;
  size?: number;
}

export interface FileSystemAdapter {
  readonly name: string;

  /** List immediate children of a directory ("" or "." for root). */
  readDir(relDir: string): Promise<FSEntry[]>;

  /** Check if a file or directory exists. */
  exists(relPath: string): Promise<boolean>;

  /** Return file metadata, or null if not found. */
  stat(relPath: string): Promise<{ size: number; isDirectory: boolean } | null>;

  /** Read raw bytes (full file or byte slice [start, end) for binary sniffing). */
  readBytes(relPath: string, start?: number, end?: number): Promise<Uint8Array>;

  /** Read UTF-8 text (defaults to TextDecoder over readBytes if omitted). */
  readText?(relPath: string): Promise<string>;
}

export interface DigestStreamOptions {
  fs: FileSystemAdapter;
  files: ScanStats["files"];
  header: string;
  concurrency?: number;
  onProgress?: (done: number, total: number, currentPath?: string) => void;
}

export interface DigestResult {
  markdown: string;
  stats: ScanStats;
  /** Copy result to clipboard (browser/supported env) */
  copy: () => Promise<boolean>;
  /** Trigger browser .md file download */
  download: (fileName?: string) => void;
}
