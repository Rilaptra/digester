import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ConfigManager } from "../src/managers/ConfigManager.js";

let root: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "digester-config-"));
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("ConfigManager.load", () => {
  test("gitignore: negation & glob patterns are handled sanely", async () => {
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

  test("prompter.config.json overrides defaults", async () => {
    await writeFile(
      join(root, "prompter.config.json"),
      JSON.stringify({ maxFileSize: 123, ignoredPatterns: ["custom-dir"] }),
    );

    const cfg = await ConfigManager.load(root);
    expect(cfg.maxFileSize).toBe(123);
    expect(cfg.ignoredPatterns.has("custom-dir")).toBe(true);
  });

  test("corrupt JSON falls back to defaults", async () => {
    await writeFile(join(root, "prompter.config.json"), "{not json,,,");

    const cfg = await ConfigManager.load(root);
    expect(cfg.maxFileSize).toBe(500); // DEFAULT_CONFIG.maxFileSize
  });
});
