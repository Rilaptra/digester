import { normalizeRelPath } from "../core/path.js";
import type { FileSystemAdapter, FSEntry } from "../core/types.js";

export interface GitHubFetchOptions {
  branch?: string;
  subpath?: string;
  token?: string;
}

interface GitHubTreeItem {
  path: string;
  type: "blob" | "tree" | string;
  size?: number;
}

export function parseGitHubTarget(input: string): {
  owner: string;
  repo: string;
  branch?: string;
  subpath?: string;
} {
  const trimmed = input.trim().replace(/\.git$/, "");
  const urlMatch = trimmed.match(
    /^https?:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\/tree\/([^/]+)(?:\/(.*))?)?\/?$/,
  );
  if (urlMatch) {
    return {
      owner: urlMatch[1],
      repo: urlMatch[2],
      branch: urlMatch[3],
      subpath: urlMatch[4] ? normalizeRelPath(urlMatch[4]) : undefined,
    };
  }

  const shortMatch = trimmed.match(/^([^/]+)\/([^/]+)$/);
  if (shortMatch) {
    return { owner: shortMatch[1], repo: shortMatch[2] };
  }

  throw new Error(`Invalid GitHub repository target: "${input}"`);
}

/** Remote GitHub repository `FileSystemAdapter` using Trees API + raw.githubusercontent.com. */
export class GitHubFetchAdapter implements FileSystemAdapter {
  public readonly name = "github-fetch";
  public readonly owner: string;
  public readonly repo: string;
  public branch: string;
  public readonly subpath: string;
  private readonly token?: string;
  private readonly blobs = new Map<string, number>();
  private readonly dirs = new Set<string>([""]);
  private readonly contentCache = new Map<string, Uint8Array>();
  private initialized = false;

  constructor(repoOrUrl: string, options: GitHubFetchOptions = {}) {
    const parsed = parseGitHubTarget(repoOrUrl);
    this.owner = parsed.owner;
    this.repo = parsed.repo;
    this.branch = options.branch || parsed.branch || "";
    this.subpath = options.subpath
      ? normalizeRelPath(options.subpath)
      : parsed.subpath || "";
    this.token = options.token;
  }

  private apiHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
    };
    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }
    return headers;
  }

  public async init(): Promise<void> {
    if (this.initialized) return;

    if (!this.branch) {
      const repoRes = await fetch(
        `https://api.github.com/repos/${this.owner}/${this.repo}`,
        { headers: this.apiHeaders() },
      );
      if (!repoRes.ok) {
        throw new Error(
          `GitHub repo lookup failed (${repoRes.status}): ${repoRes.statusText}`,
        );
      }
      const repoJson = (await repoRes.json()) as { default_branch?: string };
      this.branch = repoJson.default_branch || "main";
    }

    const treeRes = await fetch(
      `https://api.github.com/repos/${this.owner}/${this.repo}/git/trees/${encodeURIComponent(this.branch)}?recursive=1`,
      { headers: this.apiHeaders() },
    );
    if (!treeRes.ok) {
      throw new Error(
        `GitHub tree fetch failed (${treeRes.status}): ${treeRes.statusText}`,
      );
    }

    const treeJson = (await treeRes.json()) as { tree?: GitHubTreeItem[] };
    const prefix = this.subpath ? `${this.subpath}/` : "";

    for (const item of treeJson.tree ?? []) {
      if (item.type !== "blob") continue;
      let rel = normalizeRelPath(item.path);
      if (prefix) {
        if (!rel.startsWith(prefix)) continue;
        rel = rel.slice(prefix.length);
      }
      if (!rel) continue;

      this.blobs.set(rel, item.size ?? 0);
      const parts = rel.split("/");
      parts.pop();
      let cur = "";
      for (const part of parts) {
        cur = cur ? `${cur}/${part}` : part;
        this.dirs.add(cur);
      }
    }

    this.initialized = true;
  }

  async readDir(relDir: string): Promise<FSEntry[]> {
    await this.init();
    const norm = normalizeRelPath(relDir);
    const prefix = norm ? `${norm}/` : "";
    const entries: FSEntry[] = [];

    for (const dir of this.dirs) {
      if (!dir || (norm && !dir.startsWith(prefix))) continue;
      const rest = norm ? dir.slice(prefix.length) : dir;
      if (!rest || rest.includes("/")) continue;
      entries.push({ name: rest, relPath: dir, isDirectory: true });
    }

    for (const [filePath, size] of this.blobs) {
      if (norm && !filePath.startsWith(prefix)) continue;
      const rest = norm ? filePath.slice(prefix.length) : filePath;
      if (!rest || rest.includes("/")) continue;
      entries.push({
        name: rest,
        relPath: filePath,
        isDirectory: false,
        size,
      });
    }

    return entries;
  }

  async exists(relPath: string): Promise<boolean> {
    await this.init();
    const norm = normalizeRelPath(relPath);
    return this.blobs.has(norm) || this.dirs.has(norm);
  }

  async stat(
    relPath: string,
  ): Promise<{ size: number; isDirectory: boolean } | null> {
    await this.init();
    const norm = normalizeRelPath(relPath);
    const size = this.blobs.get(norm);
    if (size !== undefined) return { size, isDirectory: false };
    if (this.dirs.has(norm)) return { size: 0, isDirectory: true };
    return null;
  }

  async readBytes(
    relPath: string,
    start = 0,
    end?: number,
  ): Promise<Uint8Array> {
    await this.init();
    const norm = normalizeRelPath(relPath);
    if (!this.blobs.has(norm)) throw new Error(`File not found: ${relPath}`);

    let bytes = this.contentCache.get(norm);
    if (!bytes) {
      const repoPath = this.subpath ? `${this.subpath}/${norm}` : norm;
      const encodedPath = repoPath
        .split("/")
        .map((s) => encodeURIComponent(s))
        .join("/");
      const rawUrl = `https://raw.githubusercontent.com/${this.owner}/${this.repo}/${encodeURIComponent(this.branch)}/${encodedPath}`;
      const res = await fetch(rawUrl);
      if (!res.ok) {
        throw new Error(`Failed to fetch ${rawUrl}: ${res.status}`);
      }
      bytes = new Uint8Array(await res.arrayBuffer());
      this.contentCache.set(norm, bytes);
    }

    return bytes.subarray(start, end);
  }

  async readText(relPath: string): Promise<string> {
    return new TextDecoder("utf-8", { fatal: false }).decode(
      await this.readBytes(relPath),
    );
  }
}
