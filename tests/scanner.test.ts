import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Scanner } from "../src/core/Scanner.js";
import type { AppConfig } from "../src/types/index.js";

let root: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "digester-scanner-"));

  await mkdir(join(root, "src"), { recursive: true });
  await mkdir(join(root, "skipme"), { recursive: true });
  await mkdir(join(root, "keepme"), { recursive: true });

  await writeFile(join(root, "src", "a.ts"), "export const a = 1;\n");
  await writeFile(join(root, "keepme", "hidden.env"), "X=1\n");
  await writeFile(join(root, "keepme", "code.ts"), "export {};\n");
  await writeFile(join(root, ".env"), "SECRET=1\n");
  await writeFile(join(root, "cert.key"), "-----BEGIN KEY-----\n");
  await writeFile(join(root, "notes.log"), "log\n");
  await writeFile(join(root, "skipme", "inside.ts"), "export {};\n");
  await writeFile(
    join(root, "big.txt"),
    "x".repeat(600 * 1024), // > maxFileSize default 500 KB
  );
  await writeFile(join(root, "blob.bin"), new Uint8Array([0, 1, 2, 0]));
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

const makeConfig = (overrides: Partial<AppConfig> = {}): AppConfig => ({
  ignoredPatterns: new Set(),
  ignoredExts: new Set(),
  maxFileSize: 500,
  forceInclude: new Set(),
  ...overrides,
});

describe("Scanner.run", () => {
  test("includes normal files and renders a tree", async () => {
    const stats = await Scanner.run(root, makeConfig());
    const rels = stats.files.map((f) => f.relPath.replace(/\\/g, "/"));

    expect(rels).toContain("src/a.ts");
    expect(stats.tree.length).toBeGreaterThan(0);
    expect(stats.tree.some((l) => l.includes("a.ts"))).toBe(true);
  });

  test("skips ignored dirs, ignored exts, sensitive and oversized files", async () => {
    const stats = await Scanner.run(
      root,
      makeConfig({
        ignoredPatterns: new Set(["skipme"]),
        ignoredExts: new Set([".log"]),
      }),
    );
    const rels = stats.files.map((f) => f.relPath.replace(/\\/g, "/"));

    expect(rels).not.toContain("skipme/inside.ts");
    expect(rels).not.toContain("notes.log");
    // 🛡️ sensitive guard
    expect(rels).not.toContain(".env");
    expect(rels).not.toContain("cert.key");
    // oversized (600 KB > 500 KB)
    expect(rels).not.toContain("big.txt");

    expect(stats.skippedCount).toBeGreaterThanOrEqual(4);
    expect(stats.skippedSize).toBeGreaterThan(0);
  });

  test("exact forceInclude still bypasses the sensitive guard", async () => {
    const stats = await Scanner.run(
      root,
      makeConfig({
        forceInclude: new Set(["keepme/hidden.env"]),
      }),
    );
    const rels = stats.files.map((f) => f.relPath.replace(/\\/g, "/"));

    expect(rels).toContain("keepme/hidden.env");
    expect(stats.forceIncludedCount).toBe(1);
    // tapi .env di root tetap terkunci (tidak di-force-include eksplisit)
    expect(rels).not.toContain(".env");
  });
});

describe("Scanner.digestFiles", () => {
  test("digests explicit files only", async () => {
    const stats = await Scanner.digestFiles(root, [
      "src/a.ts",
      "src/a.ts", // duplikat
    ]);
    expect(stats.files.length).toBe(1);
    expect(stats.files[0].relPath.replace(/\\/g, "/")).toBe("src/a.ts");
  });

  test("blocks path traversal outside root", async () => {
    const stats = await Scanner.digestFiles(root, [
      "../../outside-secret.txt",
      "..\\..\\windows\\system.ini",
    ]);
    expect(stats.files.length).toBe(0);
    expect(stats.skippedCount).toBe(2);
  });

  test("never digests sensitive files", async () => {
    const stats = await Scanner.digestFiles(root, [".env", "cert.key"]);
    expect(stats.files.length).toBe(0);
    expect(stats.skippedCount).toBe(2);
  });

  test("skips binary content via head sniffing", async () => {
    const stats = await Scanner.digestFiles(root, ["blob.bin"]);
    expect(stats.files.length).toBe(0);
    expect(stats.skippedCount).toBe(1);
  });
});
