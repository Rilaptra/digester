import { describe, expect, test } from "bun:test";
import {
  GitHubFetchAdapter,
  parseGitHubTarget,
} from "../src/adapters/GitHubFetchAdapter.js";
import {
  DEFAULT_CONFIG,
  DependencyTracerCore,
  DigestBuilder,
  MemoryFSAdapter,
  ScannerCore,
} from "../src/core/index.js";

describe("MemoryFSAdapter & ScannerCore", () => {
  test("scans files, skips ignored/sensitive/binary, and builds tree", async () => {
    const fs = new MemoryFSAdapter({
      "src/index.ts": "export const hello = 'world';\n",
      "src/utils/math.ts":
        "export const add = (a: number, b: number) => a + b;\n",
      ".env": "SECRET_KEY=supersecret",
      "node_modules/pkg/index.js": "module.exports = {};",
      "assets/logo.png": new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00]),
      "README.md": "# Demo\n",
    });

    const stats = await ScannerCore.run(fs, DEFAULT_CONFIG);
    const rels = stats.files.map((f) => f.relPath).sort();

    expect(rels).toEqual(["README.md", "src/index.ts", "src/utils/math.ts"]);
    expect(stats.tree.join("\n")).toContain("src/");
    expect(stats.tree.join("\n")).toContain("index.ts");
    expect(stats.skippedCount).toBe(1);
  });
});

describe("DigestBuilder", () => {
  test("streams and formats markdown with adaptive fences and binary guard", async () => {
    const fs = new MemoryFSAdapter({
      "src/app.ts": "console.log('hi');\r\n",
      "docs/guide.md": "```ts\nconst x = 1;\n```",
      "bin/data.dat": new Uint8Array([1, 2, 0, 3, 4]),
    });

    const stats = await ScannerCore.digestFiles(fs, [
      "src/app.ts",
      "docs/guide.md",
      "bin/data.dat",
    ]);

    const stream = DigestBuilder.stream({
      fs,
      files: stats.files,
      header: "# Header\n",
    });

    const reader = stream.getReader();
    const streamedChunks: string[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      streamedChunks.push(value);
    }
    const streamed = streamedChunks.join("");
    const asString = await DigestBuilder.toString({
      fs,
      files: stats.files,
      header: "# Header\n",
    });

    expect(streamed).toBe(asString);
    expect(asString).toContain("# Header\n");
    expect(asString).toContain("console.log('hi');\n");
    expect(asString).not.toContain("\r\n");
    expect(asString).toContain("````md");
    expect(asString).toContain("(Skipped: binary file)");
  });
});

describe("DependencyTracerCore", () => {
  test("traces relative imports and resolves .js to .ts within root", async () => {
    const fs = new MemoryFSAdapter({
      "src/entry.ts":
        "import { helper } from './helper.js';\nimport 'chalk';\nconsole.log(helper());\n",
      "src/helper.ts":
        "import { leaf } from './sub';\nexport const helper = () => leaf;\n",
      "src/sub/index.ts": "export const leaf = 42;\n",
      "src/unused.ts": "export const unused = true;\n",
    });

    const traced = await DependencyTracerCore.trace(fs, "src/entry.ts");
    expect([...traced].sort()).toEqual([
      "src/entry.ts",
      "src/helper.ts",
      "src/sub/index.ts",
    ]);
  });
});

describe("GitHubFetchAdapter", () => {
  test("parseGitHubTarget supports URLs and owner/repo shorthand", () => {
    expect(parseGitHubTarget("Rilaptra/digester")).toEqual({
      owner: "Rilaptra",
      repo: "digester",
    });
    expect(
      parseGitHubTarget("https://github.com/Rilaptra/digester/tree/main/src"),
    ).toEqual({
      owner: "Rilaptra",
      repo: "digester",
      branch: "main",
      subpath: "src",
    });
  });

  test("fetches tree and raw file contents via mocked fetch", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "https://api.github.com/repos/acme/demo") {
        return new Response(JSON.stringify({ default_branch: "main" }), {
          status: 200,
        });
      }
      if (
        url ===
        "https://api.github.com/repos/acme/demo/git/trees/main?recursive=1"
      ) {
        return new Response(
          JSON.stringify({
            tree: [
              { path: "src/index.ts", type: "blob", size: 22 },
              { path: ".env", type: "blob", size: 10 },
            ],
          }),
          { status: 200 },
        );
      }
      if (
        url === "https://raw.githubusercontent.com/acme/demo/main/src/index.ts"
      ) {
        return new Response("export const ok = 1;\n", { status: 200 });
      }
      return new Response("Not Found", { status: 404 });
    }) as typeof fetch;

    try {
      const adapter = new GitHubFetchAdapter("acme/demo");
      const stats = await ScannerCore.run(adapter, DEFAULT_CONFIG);
      expect(stats.files.map((f) => f.relPath)).toEqual(["src/index.ts"]);
      expect(await adapter.readText("src/index.ts")).toBe(
        "export const ok = 1;\n",
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
