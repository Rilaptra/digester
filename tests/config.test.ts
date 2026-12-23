import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ConfigManager } from "../src/managers/ConfigManager.js";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "digester-config-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) await rm(dir, { recursive: true, force: true });
  }
});

describe("ConfigManager.load", () => {
  test("gitignore: negation & glob patterns are handled sanely", async () => {
    const root = await makeTempDir();
    await writeFile(
      join(root, ".gitignore"),
      [
        "node_modules",
        "# comment",
        "!",
        "!keep-this",
        "*.log",
        "/build/*",
        "dist/",
        "",
      ].join("\n"),
    );

    const cfg = await ConfigManager.load(root);
    const pats = cfg.ignoredPatterns;

    expect(pats.has("node_modules")).toBe(true);
    expect(pats.has("build")).toBe(true); // /build/* → build
    expect(pats.has("dist")).toBe(true); // dist/ → dist
    // negation tidak boleh jadi ignore pattern
    expect(pats.has("!keep-this")).toBe(false);
    // pola glob murni tidak berguna untuk matcher literal
    expect(pats.has("*.log")).toBe(false);
  });

  test("rdigest.config.json overrides defaults", async () => {
    const root = await makeTempDir();
    await writeFile(
      join(root, "rdigest.config.json"),
      JSON.stringify({ maxFileSize: 123, ignoredPatterns: ["custom-dir"] }),
    );

    const cfg = await ConfigManager.load(root);
    expect(cfg.maxFileSize).toBe(123);
    expect(cfg.ignoredPatterns.has("custom-dir")).toBe(true);
  });

  test("prompter.config.json works as legacy fallback", async () => {
    const root = await makeTempDir();
    await writeFile(
      join(root, "prompter.config.json"),
      JSON.stringify({ maxFileSize: 222, ignoredPatterns: ["legacy-dir"] }),
    );

    const cfg = await ConfigManager.load(root);
    expect(cfg.maxFileSize).toBe(222);
    expect(cfg.ignoredPatterns.has("legacy-dir")).toBe(true);
  });

  test("rdigest.config.json takes precedence over prompter.config.json", async () => {
    const root = await makeTempDir();
    await writeFile(
      join(root, "prompter.config.json"),
      JSON.stringify({ maxFileSize: 222, ignoredPatterns: ["legacy-dir"] }),
    );
    await writeFile(
      join(root, "rdigest.config.json"),
      JSON.stringify({ maxFileSize: 333, ignoredPatterns: ["primary-dir"] }),
    );

    const cfg = await ConfigManager.load(root);
    expect(cfg.maxFileSize).toBe(333);
    expect(cfg.ignoredPatterns.has("primary-dir")).toBe(true);
    expect(cfg.ignoredPatterns.has("legacy-dir")).toBe(false);
  });

  test("corrupt JSON falls back to defaults", async () => {
    const root = await makeTempDir();
    await writeFile(join(root, "rdigest.config.json"), "{not json,,,");

    const cfg = await ConfigManager.load(root);
    expect(cfg.maxFileSize).toBe(500); // DEFAULT_CONFIG.maxFileSize
  });
});
