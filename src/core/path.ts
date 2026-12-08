/**
 * Pure POSIX relative-path helpers (zero node:path dependency).
 */

/** Normalizes slashes and resolves `.` / `..` segments; throws on root traversal. */
export function normalizeRelPath(input: string): string {
  const replaced = input.replace(/\\/g, "/").trim();
  if (!replaced || replaced === ".") return "";
  const stripped = replaced.replace(/^\/+/, "");
  const parts = stripped.split("/");
  const stack: string[] = [];

  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (stack.length === 0) {
        throw new Error(`Path escapes root: "${input}"`);
      }
      stack.pop();
    } else {
      stack.push(part);
    }
  }
  return stack.join("/");
}

/** Joins relative path segments safely into a normalized POSIX relative path. */
export function joinRel(...parts: string[]): string {
  const raw = parts.filter((p) => p && p !== ".").join("/");
  return normalizeRelPath(raw);
}

export function basename(relPath: string): string {
  const norm = relPath.replace(/\\/g, "/").replace(/\/+$/, "");
  if (!norm) return "";
  const idx = norm.lastIndexOf("/");
  return idx === -1 ? norm : norm.slice(idx + 1);
}

export function dirname(relPath: string): string {
  const norm = relPath.replace(/\\/g, "/").replace(/\/+$/, "");
  const idx = norm.lastIndexOf("/");
  return idx === -1 ? "" : norm.slice(0, idx);
}

export function extname(relPath: string): string {
  const base = basename(relPath);
  const idx = base.lastIndexOf(".");
  if (idx <= 0) return "";
  return base.slice(idx);
}
