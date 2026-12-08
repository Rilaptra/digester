import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DependencyTracer } from "../src/core/DependencyTracer.js";

let root: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "digester-tracer-"));
  await mkdir(join(root, "proj"), { recursive: true });
  await mkdir(join(root, "outside"), { recursive: true });

  await writeFile(
    join(root, "proj", "a.ts"),
    'import { b } from "./b";\nimport { leak } from "../../outside/leak";\nexport const a = b + leak;\n',
  );
  // .js specifier yang aslinya .ts (Bun/ESM style)
  await writeFile(
    join(root, "proj", "b.ts"),
    'import { c } from "./c.js";\nexport const b = c;\n',
  );
  // bare import (package) tidak di-trace
  await writeFile(
    join(root, "proj", "c.ts"),
    'import something from "external-pkg";\nexport const c = something;\n',
  );
  await writeFile(join(root, "outside", "leak.ts"), "export const leak = 1;\n");
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("DependencyTracer.trace", () => {
  // Root yang ditrace adalah folder proj/ — di luar itu tidak boleh terjangkau
  const projRoot = () => join(root, "proj");

  test("follows relative imports incl. .js→.ts fix", async () => {
    const traced = await DependencyTracer.trace(
      join(root, "proj", "a.ts"),
      projRoot(),
    );
    const names = [...traced].map((p) => p.split(/[\\/]/).pop());

    expect(traced.has(join(root, "proj", "a.ts"))).toBe(true);
    expect(names).toContain("a.ts");
    expect(names).toContain("b.ts");
    expect(names).toContain("c.ts");
  });

  test("never escapes the project root", async () => {
    const traced = await DependencyTracer.trace(
      join(root, "proj", "a.ts"),
      projRoot(),
    );
    expect(traced.has(join(root, "outside", "leak.ts"))).toBe(false);
  });
});
