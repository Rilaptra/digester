import { normalizeRelPath } from "../core/path.js";
import type { FileSystemAdapter, FSEntry } from "../core/types.js";

/** Adapter for `<input type="file" webkitdirectory>` (`FileList` or `File[]`). */
export class BrowserFileListAdapter implements FileSystemAdapter {
  public readonly name = "browser-filelist";
  private readonly files = new Map<string, File>();
  private readonly dirs = new Set<string>([""]);

  constructor(fileList: FileList | File[]) {
    const list = Array.from(fileList);
    // Strip common top-level folder prefix from webkitRelativePath when present
    const rels = list.map((f) => {
      const raw =
        (f as File & { webkitRelativePath?: string }).webkitRelativePath ||
        f.name;
      return raw.replace(/\\/g, "/");
    });

    const firstSegs = new Set(rels.map((r) => r.split("/")[0]).filter(Boolean));
    const stripRoot =
      firstSegs.size === 1 && rels.every((r) => r.includes("/"));

    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      let rel = rels[i];
      if (stripRoot) {
        rel = rel.slice(rel.indexOf("/") + 1);
      }
      const norm = normalizeRelPath(rel);
      if (!norm) continue;
      this.files.set(norm, file);

      const parts = norm.split("/");
      parts.pop();
      let cur = "";
      for (const part of parts) {
        cur = cur ? `${cur}/${part}` : part;
        this.dirs.add(cur);
      }
    }
  }

  async readDir(relDir: string): Promise<FSEntry[]> {
    const norm = normalizeRelPath(relDir);
    const prefix = norm ? `${norm}/` : "";
    const entries: FSEntry[] = [];

    for (const dir of this.dirs) {
      if (!dir || (norm && !dir.startsWith(prefix))) continue;
      const rest = norm ? dir.slice(prefix.length) : dir;
      if (!rest || rest.includes("/")) continue;
      entries.push({ name: rest, relPath: dir, isDirectory: true });
    }

    for (const [filePath, file] of this.files) {
      if (norm && !filePath.startsWith(prefix)) continue;
      const rest = norm ? filePath.slice(prefix.length) : filePath;
      if (!rest || rest.includes("/")) continue;
      entries.push({
        name: rest,
        relPath: filePath,
        isDirectory: false,
        size: file.size,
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
    if (file) return { size: file.size, isDirectory: false };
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
    const slice =
      end === undefined ? file.slice(start) : file.slice(start, end);
    return new Uint8Array(await slice.arrayBuffer());
  }

  async readText(relPath: string): Promise<string> {
    const norm = normalizeRelPath(relPath);
    const file = this.files.get(norm);
    if (!file) throw new Error(`File not found: ${relPath}`);
    return file.text();
  }
}
