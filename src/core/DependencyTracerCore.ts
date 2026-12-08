import { dirname, joinRel, normalizeRelPath } from "./path.js";
import type { FileSystemAdapter } from "./types.js";

const IMPORT_RE =
  /(?:import|export)(?:.+?from\s+|(?:\s+))['"]([^'"]+)['"]|require\(['"]([^'"]+)['"]\)/g;

const EXTS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".json"];

/** Pure Web-standard dependency graph tracer operating over `FileSystemAdapter`. */
export const DependencyTracerCore = {
  extractImports(content: string): string[] {
    const paths: string[] = [];
    IMPORT_RE.lastIndex = 0;
    let match: RegExpExecArray | null = IMPORT_RE.exec(content);
    while (match !== null) {
      const p = match[1] || match[2];
      if (p && (p.startsWith("./") || p.startsWith("../"))) {
        paths.push(p);
      }
      match = IMPORT_RE.exec(content);
    }
    return paths;
  },

  async resolveIndex(
    fs: FileSystemAdapter,
    relDir: string,
  ): Promise<string | null> {
    for (const ext of EXTS) {
      const candidate = joinRel(relDir, `index${ext}`);
      const st = await fs.stat(candidate);
      if (st && !st.isDirectory) return candidate;
    }
    return null;
  },

  async resolveModule(
    fs: FileSystemAdapter,
    importPath: string,
    baseRelDir: string,
  ): Promise<string | null> {
    let targetRel: string;
    try {
      const joined = baseRelDir ? `${baseRelDir}/${importPath}` : importPath;
      targetRel = normalizeRelPath(joined);
    } catch {
      return null;
    }

    if (!targetRel || targetRel.split("/").includes("node_modules")) {
      return null;
    }

    const directStat = await fs.stat(targetRel);
    if (directStat) {
      if (!directStat.isDirectory) return targetRel;
      return DependencyTracerCore.resolveIndex(fs, targetRel);
    }

    if (targetRel.endsWith(".js")) {
      const tsPath = targetRel.replace(/\.js$/, ".ts");
      const tsStat = await fs.stat(tsPath);
      if (tsStat && !tsStat.isDirectory) return tsPath;

      const tsxPath = targetRel.replace(/\.js$/, ".tsx");
      const tsxStat = await fs.stat(tsxPath);
      if (tsxStat && !tsxStat.isDirectory) return tsxPath;
    }

    for (const ext of EXTS) {
      const withExt = targetRel + ext;
      const st = await fs.stat(withExt);
      if (st && !st.isDirectory) return withExt;
    }

    return DependencyTracerCore.resolveIndex(fs, targetRel);
  },

  async trace(
    fs: FileSystemAdapter,
    entryRelPath: string,
  ): Promise<Set<string>> {
    const visited = new Set<string>();
    const start = normalizeRelPath(entryRelPath);
    if (!start) return visited;

    const queue = [start];
    const decoder = new TextDecoder("utf-8", { fatal: false });

    while (queue.length > 0) {
      const current = queue.shift();
      if (!current || visited.has(current)) continue;
      visited.add(current);

      try {
        const content = fs.readText
          ? await fs.readText(current)
          : decoder.decode(await fs.readBytes(current));
        const imports = DependencyTracerCore.extractImports(content);

        for (const imp of imports) {
          const resolved = await DependencyTracerCore.resolveModule(
            fs,
            imp,
            dirname(current),
          );
          if (resolved && !visited.has(resolved)) {
            queue.push(resolved);
          }
        }
      } catch {
        // Skip unreadable files
      }
    }

    return visited;
  },
};
