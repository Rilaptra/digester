import { open, readdir, readFile, stat } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";
import { normalizeRelPath } from "../core/path.js";
import type { FileSystemAdapter, FSEntry } from "../core/types.js";

/** Node/Bun/Deno filesystem adapter backed by `node:fs/promises`. */
export class NodeFSAdapter implements FileSystemAdapter {
  public readonly name = "node-fs";
  private readonly absRoot: string;

  constructor(rootDir: string) {
    this.absRoot = resolve(rootDir);
  }

  private resolveSafe(relPath: string): string {
    const norm = normalizeRelPath(relPath);
    const full = norm ? join(this.absRoot, norm) : this.absRoot;
    const back = relative(this.absRoot, full);
    if (back.startsWith("..") || isAbsolute(back)) {
      throw new Error(`Path escapes root: "${relPath}"`);
    }
    return full;
  }

  async readDir(relDir: string): Promise<FSEntry[]> {
    const normDir = normalizeRelPath(relDir);
    const fullDir = this.resolveSafe(normDir);
    const dirents = await readdir(fullDir, { withFileTypes: true });
    const entries: FSEntry[] = [];

    for (const d of dirents) {
      const relPath = normDir ? `${normDir}/${d.name}` : d.name;
      if (d.isDirectory()) {
        entries.push({ name: d.name, relPath, isDirectory: true });
      } else {
        let size: number | undefined;
        try {
          size = (await stat(join(fullDir, d.name))).size;
        } catch {
          size = 0;
        }
        entries.push({ name: d.name, relPath, isDirectory: false, size });
      }
    }
    return entries;
  }

  async exists(relPath: string): Promise<boolean> {
    try {
      await stat(this.resolveSafe(relPath));
      return true;
    } catch {
      return false;
    }
  }

  async stat(
    relPath: string,
  ): Promise<{ size: number; isDirectory: boolean } | null> {
    try {
      const info = await stat(this.resolveSafe(relPath));
      return { size: info.size, isDirectory: info.isDirectory() };
    } catch {
      return null;
    }
  }

  async readBytes(
    relPath: string,
    start = 0,
    end?: number,
  ): Promise<Uint8Array> {
    const full = this.resolveSafe(relPath);
    if (start === 0 && end === undefined) {
      const buf = await readFile(full);
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
    const fh = await open(full, "r");
    try {
      const info = await fh.stat();
      const actualEnd =
        end === undefined ? info.size : Math.min(end, info.size);
      const length = Math.max(0, actualEnd - start);
      if (length === 0) return new Uint8Array(0);
      const buf = Buffer.allocUnsafe(length);
      const { bytesRead } = await fh.read(buf, 0, length, start);
      return new Uint8Array(buf.buffer, buf.byteOffset, bytesRead);
    } finally {
      await fh.close();
    }
  }

  async readText(relPath: string): Promise<string> {
    return readFile(this.resolveSafe(relPath), "utf8");
  }
}
