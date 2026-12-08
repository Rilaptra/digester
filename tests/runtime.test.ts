import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createBunPolyfill } from "../src/utils/runtime.js";

const polyfill = createBunPolyfill();
const tempRoot = mkdtempSync(join(tmpdir(), "digester-runtime-test-"));

afterAll(() => {
  rmSync(tempRoot, { recursive: true, force: true });
});

describe("createBunPolyfill", () => {
  test("file() and write() handle text, json, bytes, size, slice, and writer", async () => {
    const nestedFile = join(tempRoot, "nested", "sample.json");
    const payload = JSON.stringify({ hello: "world", count: 42 });
    await polyfill.write(nestedFile, payload);

    const f = polyfill.file(nestedFile);
    expect(await f.exists()).toBe(true);
    expect(await polyfill.file(tempRoot).exists()).toBe(false);
    expect(f.size).toBe(Buffer.byteLength(payload));
    expect(await f.text()).toBe(payload);
    expect(await f.json()).toEqual({ hello: "world", count: 42 });
    expect(Buffer.from(await f.bytes()).toString("utf8")).toBe(payload);
    expect(Buffer.from(await f.slice(0, 8).bytes()).toString("utf8")).toBe(
      payload.slice(0, 8),
    );

    const streamFile = join(tempRoot, "streamed.txt");
    const writer = polyfill.file(streamFile).writer({ highWaterMark: 64 });
    writer.write("line1\n");
    writer.write("line2\n");
    writer.flush();
    await writer.end();
    expect(await polyfill.file(streamFile).text()).toBe("line1\nline2\n");
  });

  test("stripANSI and stringWidth handle ANSI and wide characters", () => {
    const colored = "\x1b[32mhello\x1b[0m";
    expect(polyfill.stripANSI(colored)).toBe("hello");
    expect(polyfill.stringWidth(colored)).toBe(5);
    expect(polyfill.stringWidth("中文")).toBe(4);
    expect(polyfill.stringWidth("⚡")).toBe(2);
  });

  test("color() converts hex, named colors, and rgb objects", () => {
    expect(polyfill.color("#ff520d", "rgb")).toBe("rgb(255, 82, 13)");
    expect(polyfill.color("red", "rgb")).toBe("rgb(255, 0, 0)");
    expect(polyfill.color({ r: 10, g: 20, b: 30 }, "ansi")).toBe(
      "\x1b[38;2;10;20;30m",
    );
    expect(polyfill.color("not-a-color", "rgb")).toBeNull();
  });

  test("Glob.scanSync finds matching files and respects dot option", async () => {
    const globDir = join(tempRoot, "glob-test");
    await polyfill.write(join(globDir, "a.ts"), "export const a = 1;");
    await polyfill.write(join(globDir, "sub", "b.ts"), "export const b = 2;");
    await polyfill.write(join(globDir, ".hidden.ts"), "export const h = 3;");
    await polyfill.write(join(globDir, "readme.md"), "# ignore");

    const glob = new polyfill.Glob("**/*.ts");
    const found = Array.from(
      glob.scanSync({ cwd: globDir, onlyFiles: true, dot: false }),
    ).sort();
    expect(found).toEqual(["a.ts", "sub/b.ts"]);
  });

  test("hash.crc32 and hash.rapidhash return expected types", () => {
    const crc = polyfill.hash.crc32("hello");
    expect(typeof crc).toBe("number");
    expect(crc).toBe(0x3610a686);

    const rapid = polyfill.hash.rapidhash("hello");
    expect(typeof rapid).toBe("bigint");
    expect(rapid.toString(16).length).toBeGreaterThan(0);
  });

  test("spawn and spawnSync execute commands", async () => {
    const syncRes = polyfill.spawnSync([
      process.execPath,
      "-e",
      "console.log('sync-ok')",
    ]);
    expect(syncRes.success).toBe(true);
    expect(syncRes.exitCode).toBe(0);
    expect(syncRes.stdout.toString().trim()).toBe("sync-ok");

    const proc = polyfill.spawn(
      [process.execPath, "-e", "console.log('async-ok')"],
      { stdout: "pipe", stderr: "pipe" },
    );
    const out = await new Response(proc.stdout).text();
    const code = await proc.exited;
    expect(code).toBe(0);
    expect(out.trim()).toBe("async-ok");
  });
});
