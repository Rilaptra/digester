import type { AppConfig, ScanStats, TreeIgnoreMode } from "../types/index.js";
import { loadConfigFromFS, parseGitignore } from "./gitignore.js";
import { basename, extname, normalizeRelPath } from "./path.js";
import type { FileSystemAdapter, FSEntry } from "./types.js";

/** Pure Web-standard codebase scanner operating over `FileSystemAdapter`. */
export const ScannerCore = {
  AI_TREE_HIDDEN_DIRS: new Set([".git", "node_modules"]),

  AI_TREE_HIDDEN_EXTS: new Set([
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".ico",
    ".webp",
    ".svg",
    ".woff",
    ".woff2",
    ".ttf",
    ".otf",
    ".eot",
    ".zip",
    ".gz",
    ".tar",
    ".7z",
    ".mp4",
    ".mp3",
    ".wav",
    ".pdf",
    ".exe",
    ".dll",
    ".so",
    ".wasm",
    ".lock",
  ]),

  SENSITIVE_FILES: new Set([
    ".env",
    ".env.local",
    ".netrc",
    ".npmrc",
    ".pypirc",
    "id_rsa",
    "id_ed25519",
    "id_ecdsa",
    "credentials.json",
    "client_secret.json",
    "service-account.json",
    "secrets.json",
    "auth.config.json",
    "keystore.jks",
  ]),

  SENSITIVE_EXTS: new Set([
    ".pem",
    ".key",
    ".pfx",
    ".p12",
    ".crt",
    ".jks",
    ".kdbx",
  ]),

  isSensitivePath(relPath: string): boolean {
    const parts = relPath.replace(/\\/g, "/").split("/");
    const name = (parts[parts.length - 1] ?? "").toLowerCase();
    if (ScannerCore.SENSITIVE_FILES.has(name)) return true;
    if (ScannerCore.SENSITIVE_EXTS.has(extname(name))) return true;
    if (
      name.startsWith(".env.") &&
      !/\.(example|sample|template|md|txt)$/.test(name)
    ) {
      return true;
    }
    return false;
  },

  buildTreeFromPaths(relPaths: string[]): string[] {
    interface Node {
      dirs: Map<string, Node>;
      files: string[];
    }
    const root: Node = { dirs: new Map(), files: [] };

    for (const rel of relPaths) {
      const parts = rel.replace(/\\/g, "/").split("/").filter(Boolean);
      const fileName = parts.pop();
      if (!fileName) continue;
      let cur = root;
      for (const part of parts) {
        let child = cur.dirs.get(part);
        if (!child) {
          child = { dirs: new Map(), files: [] };
          cur.dirs.set(part, child);
        }
        cur = child;
      }
      cur.files.push(fileName);
    }

    const lines: string[] = [];
    const walkNode = (node: Node, prefix: string) => {
      const dirNames = [...node.dirs.keys()].sort();
      const fileNames = [...node.files].sort();
      const total = dirNames.length + fileNames.length;
      let i = 0;
      for (const d of dirNames) {
        const isLast = ++i === total;
        lines.push(`${prefix}${isLast ? "└── " : "├── "}${d}/`);
        const next = node.dirs.get(d);
        if (next) walkNode(next, prefix + (isLast ? "    " : "│   "));
      }
      for (const f of fileNames) {
        const isLast = ++i === total;
        lines.push(`${prefix}${isLast ? "└── " : "├── "}${f}`);
      }
    };
    walkNode(root, "");
    return lines;
  },

  normalizeConfig(config: Partial<AppConfig>): AppConfig {
    return {
      ignoredPatterns: config.ignoredPatterns || new Set(),
      ignoredExts: config.ignoredExts || new Set(),
      maxFileSize: config.maxFileSize || 500,
      forceInclude: config.forceInclude || new Set(),
    };
  },

  isForceIncluded(relPath: string, forceInclude: Set<string>): boolean {
    if (!forceInclude || forceInclude.size === 0) return false;
    const norm = relPath.replace(/\\/g, "/");
    for (const pattern of forceInclude) {
      const normalized = pattern.replace(/\\/g, "/").replace(/^\.\//, "");
      if (
        norm === normalized ||
        norm.startsWith(`${normalized}/`) ||
        normalized.startsWith(`${norm}/`)
      ) {
        return true;
      }
    }
    return false;
  },

  isIgnoredPath(relPath: string, ignoredPatterns: Set<string>): boolean {
    if (!ignoredPatterns || ignoredPatterns.size === 0) return false;
    const norm = relPath.replace(/\\/g, "/");
    const name = basename(norm);
    for (const pattern of ignoredPatterns) {
      const p = pattern.replace(/\\/g, "/");
      if (
        name === p ||
        norm === p ||
        norm.startsWith(`${p}/`) ||
        norm.includes(`/${p}/`)
      ) {
        return true;
      }
    }
    return false;
  },

  shouldRecurseDir(relPath: string, config: AppConfig): boolean {
    if (ScannerCore.isForceIncluded(relPath, config.forceInclude)) return true;
    if (ScannerCore.isIgnoredPath(relPath, config.ignoredPatterns)) {
      const norm = relPath.replace(/\\/g, "/");
      for (const pattern of config.forceInclude) {
        const normalized = pattern.replace(/\\/g, "/").replace(/^\.\//, "");
        if (normalized.startsWith(`${norm}/`) || normalized === norm) {
          return true;
        }
      }
      return false;
    }
    return true;
  },

  shouldIncludeFile(
    relPath: string,
    config: AppConfig,
  ): { include: boolean; reason: string } {
    const ext = extname(relPath);
    if (ScannerCore.isSensitivePath(relPath)) {
      if (!config.forceInclude.has(relPath)) {
        return { include: false, reason: "sensitive" };
      }
    }
    if (ScannerCore.isForceIncluded(relPath, config.forceInclude)) {
      return { include: true, reason: "force-include" };
    }
    if (ScannerCore.isIgnoredPath(relPath, config.ignoredPatterns)) {
      return { include: false, reason: "ignored-pattern" };
    }
    if (config.ignoredExts?.has(ext)) {
      return { include: false, reason: "ignored-ext" };
    }
    return { include: true, reason: "default" };
  },

  async run(
    fs: FileSystemAdapter,
    rawConfig: Partial<AppConfig>,
  ): Promise<ScanStats> {
    const config = ScannerCore.normalizeConfig(rawConfig);
    const start = performance.now();

    const files: ScanStats["files"] = [];
    const tree: string[] = [];
    let totalSize = 0;
    let skippedCount = 0;
    let skippedSize = 0;
    let forceIncludedCount = 0;
    const extStats: Record<string, { count: number; size: number }> = {};

    const walk = async (relDir: string, prefix: string) => {
      let entries: FSEntry[];
      try {
        entries = await fs.readDir(relDir);
      } catch {
        return;
      }

      entries.sort((a, b) => a.name.localeCompare(b.name));
      const visible: FSEntry[] = [];

      for (const entry of entries) {
        const relPath =
          entry.relPath || (relDir ? `${relDir}/${entry.name}` : entry.name);
        if (entry.isDirectory) {
          if (ScannerCore.shouldRecurseDir(relPath, config)) {
            visible.push({ ...entry, relPath });
          }
        } else {
          const { include, reason } = ScannerCore.shouldIncludeFile(
            relPath,
            config,
          );
          if (!include) {
            skippedCount++;
            continue;
          }

          let size = entry.size;
          if (size === undefined) {
            const st = await fs.stat(relPath);
            if (!st || st.isDirectory) {
              skippedCount++;
              continue;
            }
            size = st.size;
          }

          const sizeKB = size / 1024;
          if (reason !== "force-include" && sizeKB > config.maxFileSize) {
            skippedCount++;
            skippedSize += size;
            continue;
          }

          const ext = extname(entry.name);
          files.push({
            path: relPath,
            relPath,
            size,
            ext,
          });
          totalSize += size;
          if (!extStats[ext]) extStats[ext] = { count: 0, size: 0 };
          extStats[ext].count++;
          extStats[ext].size += size;
          if (reason === "force-include") forceIncludedCount++;

          visible.push({ ...entry, relPath, size });
        }
      }

      for (let i = 0; i < visible.length; i++) {
        const item = visible[i];
        const isLast = i === visible.length - 1;
        const connector = isLast ? "└── " : "├── ";
        const childPrefix = prefix + (isLast ? "    " : "│   ");

        if (item.isDirectory) {
          tree.push(`${prefix}${connector}${item.name}/`);
          await walk(item.relPath, childPrefix);
        } else {
          tree.push(`${prefix}${connector}${item.name}`);
        }
      }
    };

    await walk("", "");
    const duration = performance.now() - start;

    return {
      files,
      tree,
      skippedCount,
      skippedSize,
      totalSize,
      forceIncludedCount,
      extStats,
      duration,
    };
  },

  async digestFiles(
    fs: FileSystemAdapter,
    relPaths: string[],
    opts: { maxFileSizeKB?: number } = {},
  ): Promise<ScanStats> {
    const start = performance.now();
    const maxFileSize = opts.maxFileSizeKB ?? 500;

    const files: ScanStats["files"] = [];
    const includedRels: string[] = [];
    const extStats: Record<string, { count: number; size: number }> = {};
    let totalSize = 0;
    let skippedCount = 0;
    let skippedSize = 0;

    const unique = [
      ...new Set(
        relPaths
          .map((p) => p.replace(/\\/g, "/").replace(/^\.\//, "").trim())
          .filter(Boolean),
      ),
    ];

    for (const rawRel of unique) {
      let rel: string;
      try {
        rel = normalizeRelPath(rawRel);
      } catch {
        skippedCount++;
        continue;
      }
      if (!rel) {
        skippedCount++;
        continue;
      }

      if (ScannerCore.isSensitivePath(rel)) {
        const st = await fs.stat(rel);
        skippedCount++;
        skippedSize += st?.size ?? 0;
        continue;
      }

      const st = await fs.stat(rel);
      if (!st || st.isDirectory) {
        skippedCount++;
        continue;
      }

      const size = st.size;
      if (size / 1024 > maxFileSize) {
        skippedCount++;
        skippedSize += size;
        continue;
      }

      const ext = extname(rel);
      files.push({ path: rel, relPath: rel, size, ext });
      includedRels.push(rel);
      totalSize += size;
      if (!extStats[ext]) extStats[ext] = { count: 0, size: 0 };
      extStats[ext].count++;
      extStats[ext].size += size;
    }

    return {
      files,
      tree: ScannerCore.buildTreeFromPaths(includedRels),
      skippedCount,
      skippedSize,
      totalSize,
      extStats,
      duration: performance.now() - start,
    };
  },

  async getCleanTree(
    fs: FileSystemAdapter,
    mode: TreeIgnoreMode,
  ): Promise<string[]> {
    let config: Partial<AppConfig> = {
      ignoredPatterns: new Set(),
      ignoredExts: new Set(),
      maxFileSize: 500,
      forceInclude: new Set(),
    };

    if (mode === "gitignore") {
      if (await fs.exists(".gitignore")) {
        const text = fs.readText
          ? await fs.readText(".gitignore")
          : new TextDecoder().decode(await fs.readBytes(".gitignore"));
        config.ignoredPatterns = new Set(parseGitignore(text));
      }
    } else if (mode === "config") {
      const cfgName = (await fs.exists("rdigest.config.json"))
        ? "rdigest.config.json"
        : (await fs.exists("prompter.config.json"))
          ? "prompter.config.json"
          : null;
      if (cfgName) {
        const text = fs.readText
          ? await fs.readText(cfgName)
          : new TextDecoder().decode(await fs.readBytes(cfgName));
        const raw = JSON.parse(text) as {
          ignoredPatterns?: string[];
          ignoredExts?: string[];
        };
        if (raw.ignoredPatterns) {
          config.ignoredPatterns = new Set(raw.ignoredPatterns);
        }
        if (raw.ignoredExts) {
          config.ignoredExts = new Set(raw.ignoredExts);
        }
      }
    } else if (mode === "both") {
      config = await loadConfigFromFS(fs);
    }

    config.ignoredPatterns = new Set([
      ...(config.ignoredPatterns ?? []),
      ...ScannerCore.AI_TREE_HIDDEN_DIRS,
    ]);
    config.ignoredExts = new Set([
      ...(config.ignoredExts ?? []),
      ...ScannerCore.AI_TREE_HIDDEN_EXTS,
    ]);

    const stats = await ScannerCore.run(fs, config);
    return stats.files.map((f) => f.relPath.replace(/\\/g, "/"));
  },
};
