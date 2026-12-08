import { normalizeRelPath } from "../core/path.js";
import type { FileSystemAdapter, FSEntry } from "../core/types.js";

/** Universal in-memory `FileSystemAdapter` backed by a `Map<string, Uint8Array>`. */
export class MemoryFSAdapter implements FileSystemAdapter {
  public readonly name = "memory";
  private readonly files = new Map<string, Uint8Array>();
  private readonly dirs = new Set<string>([""]);
  private readonly encoder = new TextEncoder();
  private readonly decoder = new TextDecoder("utf-8", { fatal: false });

  constructor(initialFiles: Record<string, string | Uint8Array> = {}) {
    for (const [path, content] of Object.entries(initialFiles)) {
      this.setFile(path, content);
    }
  }

  public setFile(relPath: string, content: string | Uint8Array): void {
    const norm = normalizeRelPath(relPath);
    if (!norm) return;
    const bytes =
      typeof content === "string" ? this.encoder.encode(content) : content;
    this.files.set(norm, bytes);

    const parts = norm.split("/");
    parts.pop();
    let cur = "";
    for (const part of parts) {
      cur = cur ? `${cur}/${part}` : part;
      this.dirs.add(cur);
    }
  }

  async readDir(relDir: string): Promise<FSEntry[]> {
    const normDir = normalizeRelPath(relDir);
    const prefix = normDir ? `${normDir}/` : "";
    const seenDirs = new Set<string>();
    const entries: FSEntry[] = [];

    for (const dir of this.dirs) {
      if (!dir || (normDir && !dir.startsWith(prefix))) continue;
      const rest = normDir ? dir.slice(prefix.length) : dir;
      if (!rest || rest.includes("/")) continue;
      if (!seenDirs.has(rest)) {
        seenDirs.add(rest);
        entries.push({
          name: rest,
          relPath: dir,
          isDirectory: true,
        });
      }
    }

    for (const [filePath, bytes] of this.files) {
      if (normDir && !filePath.startsWith(prefix)) continue;
      const rest = normDir ? filePath.slice(prefix.length) : filePath;
      if (!rest || rest.includes("/")) continue;
      entries.push({
        name: rest,
        relPath: filePath,
        isDirectory: false,
        size: bytes.byteLength,
      });
    }

    return entries;
  }

  async exists(relPath: string): Promise<boolean> {
    const norm = normalizeRelPath(relPath);
    return this.files.has(norm) || this.dirs.has(norm);
  }

  async stat(
    relPath: string,
  ): Promise<{ size: number; isDirectory: boolean } | null> {
    const norm = normalizeRelPath(relPath);
    const file = this.files.get(norm);
    if (file) return { size: file.byteLength, isDirectory: false };
    if (this.dirs.has(norm)) return { size: 0, isDirectory: true };
    return null;
  }

  async readBytes(
    relPath: string,
    start = 0,
    end?: number,
  ): Promise<Uint8Array> {
    const norm = normalizeRelPath(relPath);
    const file = this.files.get(norm);
    if (!file) throw new Error(`File not found: ${relPath}`);
    return file.subarray(start, end);
  }

  async readText(relPath: string): Promise<string> {
    return this.decoder.decode(await this.readBytes(relPath));
  }
}
