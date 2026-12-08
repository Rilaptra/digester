/** Number of leading bytes inspected to detect binary files. */
export const BINARY_SNIFF_BYTES = 4096;

/** Formats byte counts into human-readable units (B, KB, MB, GB). */
export function formatSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const value = bytes / k ** i;
  return `${i === 0 ? value : value.toFixed(2)} ${sizes[i]}`;
}

/** Estimates LLM token count from byte size (~4 chars per token). */
export function estimateTokens(bytes: number): string {
  const tokens = Math.ceil(bytes / 4);
  if (tokens < 1000) return `${tokens}`;
  return `${(tokens / 1000).toFixed(1)}k`;
}

/** Returns a markdown backtick fence longer than any backtick run inside `text`. */
export function fenceFor(text: string): string {
  let max = 2;
  for (const m of text.matchAll(/`+/g)) {
    if (m[0].length > max) max = m[0].length;
  }
  return "`".repeat(Math.max(3, max + 1));
}

/** Maps a file extension (with or without leading dot) to a markdown fence label. */
export function langLabel(ext: string): string {
  return ext.replace(/^\./, "") || "txt";
}

/** Returns true if a file head contains a NUL byte. */
export function isBinaryHead(head: Uint8Array): boolean {
  return head.includes(0);
}

/** Formats a single file section with CRLF->LF normalization and adaptive fence. */
export function formatFileSection(
  relPath: string,
  ext: string,
  text: string,
): string {
  let normalized = text;
  if (normalized.includes("\r")) {
    normalized = normalized.replace(/\r\n/g, "\n");
  }
  const fence = fenceFor(normalized);
  return `\n// --- ${relPath} ---\n${fence}${langLabel(ext)}\n${normalized}\n${fence}\n`;
}
