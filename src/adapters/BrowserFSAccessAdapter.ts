import { normalizeRelPath } from "../core/path.js";
import type { FileSystemAdapter, FSEntry } from "../core/types.js";

export interface BrowserFileHandleLike {
  kind: "file";
  name: string;
  getFile(): Promise<File>;
}

export interface BrowserDirHandleLike {
  kind: "directory";
  name: string;
  values(): AsyncIterable<BrowserFileHandleLike | BrowserDirHandleLike>;
}

/** Browser File System Access API (`FileSystemDirectoryHandle`) adapter. */
export class BrowserFSAccessAdapter implements FileSystemAdapter {
  public readonly name = "browser-fs-access";
  private readonly dirCache = new Map<string, BrowserDirHandleLike>();
  private readonly fileCache = new Map<string, BrowserFileHandleLike>();

  constructor(private readonly rootHandle: BrowserDirHandleLike) {
    this.dirCache.set("", rootHandle);
  }

  private async resolveDir(
    relDir: string,
  ): Promise<BrowserDirHandleLike | null> {
    const norm = normalizeRelPath(relDir);
    const cached = this.dirCache.get(norm);
    if (cached) return cached;

    const parts = norm.split("/").filter(Boolean);
    let cur: BrowserDirHandleLike = this.rootHandle;
    let built = "";

    for (const part of parts) {
      built = built ? `${built}/${part}` : part;
      const hit = this.dirCache.get(built);
      if (hit) {
        cur = hit;
        continue;
      }
      let found: BrowserDirHandleLike | null = null;
      for await (const entry of cur.values()) {
        const entryRel = built.includes("/")
          ? `${built.slice(0, built.lastIndexOf("/"))}/${entry.name}`
          : entry.name;
        if (entry.kind === "directory") {
          this.dirCache.set(entryRel, entry);
          if (entry.name === part) found = entry;
        } else {
          this.fileCache.set(entryRel, entry);
        }
      }
      if (!found) return null;
      cur = found;
    }

    return cur;
  }

  private async resolveFile(
    relPath: string,
  ): Promise<BrowserFileHandleLike | null> {
    const norm = normalizeRelPath(relPath);
    if (!norm) return null;
    const cached = this.fileCache.get(norm);
    if (cached) return cached;

    const slash = norm.lastIndexOf("/");
    const parentRel = slash === -1 ? "" : norm.slice(0, slash);
    const targetName = slash === -1 ? norm : norm.slice(slash + 1);
    const parent = await this.resolveDir(parentRel);
    if (!parent) return null;

    for await (const entry of parent.values()) {
      const entryRel = parentRel ? `${parentRel}/${entry.name}` : entry.name;
      if (entry.kind === "directory") {
        this.dirCache.set(entryRel, entry);
      } else {
        this.fileCache.set(entryRel, entry);
        if (entry.name === targetName) return entry;
      }
    }
    return null;
  }

  async readDir(relDir: string): Promise<FSEntry[]> {
    const norm = normalizeRelPath(relDir);
    const dir = await this.resolveDir(norm);
    if (!dir) return [];

    const entries: FSEntry[] = [];
    for await (const handle of dir.values()) {
      const relPath = norm ? `${norm}/${handle.name}` : handle.name;
      if (handle.kind === "directory") {
        this.dirCache.set(relPath, handle);
        entries.push({
          name: handle.name,
          relPath,
          isDirectory: true,
        });
      } else {
        this.fileCache.set(relPath, handle);
        const file = await handle.getFile();
        entries.push({
          name: handle.name,
          relPath,
          isDirectory: false,
          size: file.size,
        });
      }
    }
    return entries;
  }

  async exists(relPath: string): Promise<boolean> {
    return (await this.stat(relPath)) !== null;
  }

  async stat(
    relPath: string,
  ): Promise<{ size: number; isDirectory: boolean } | null> {
    const norm = normalizeRelPath(relPath);
    if (!norm) return { size: 0, isDirectory: true };
    const fileHandle = await this.resolveFile(norm);
    if (fileHandle) {
      const file = await fileHandle.getFile();
      return { size: file.size, isDirectory: false };
    }
    const dirHandle = await this.resolveDir(norm);
    if (dirHandle) return { size: 0, isDirectory: true };
    return null;
  }

  async readBytes(
    relPath: string,
    start = 0,
    end?: number,
  ): Promise<Uint8Array> {
    const fileHandle = await this.resolveFile(relPath);
    if (!fileHandle) throw new Error(`File not found: ${relPath}`);
    const file = await fileHandle.getFile();
    const slice =
      end === undefined ? file.slice(start) : file.slice(start, end);
    return new Uint8Array(await slice.arrayBuffer());
  }

  async readText(relPath: string): Promise<string> {
    const fileHandle = await this.resolveFile(relPath);
    if (!fileHandle) throw new Error(`File not found: ${relPath}`);
    const file = await fileHandle.getFile();
    return file.text();
  }
}
