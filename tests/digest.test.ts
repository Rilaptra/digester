import { describe, expect, test } from "bun:test";
import { Scanner } from "../src/core/Scanner.js";
import {
  fenceFor,
  formatFileSection,
  isBinaryHead,
  langLabel,
} from "../src/utils/digest.js";

describe("fenceFor", () => {
  test("plain text → standard 3 backticks", () => {
    expect(fenceFor("const a = 1;")).toBe("```");
  });
  test("text containing ``` → 4 backticks", () => {
    expect(fenceFor("md with ``` inside")).toBe("````");
  });
  test("nested ```` → 5 backticks", () => {
    expect(fenceFor("x ```` y")).toBe("`````");
  });
});

describe("langLabel", () => {
  test("strips leading dot", () => {
    expect(langLabel(".ts")).toBe("ts");
    expect(langLabel("tsx")).toBe("tsx");
  });
  test("extensionless → txt", () => {
    expect(langLabel("")).toBe("txt");
  });
});

describe("formatFileSection", () => {
  test("normalizes CRLF to LF", () => {
    const out = formatFileSection("a.ts", ".ts", "line1\r\nline2\r\n");
    expect(out).not.toContain("\r");
    expect(out).toContain("line1\nline2");
  });
  test("adaptive fence keeps .md content intact", () => {
    const md = "# Heading\n```js\nconsole.log(1);\n```\n";
    const out = formatFileSection("doc.md", ".md", md);
    // Fence luar harus lebih panjang dari fence dalam
    expect(out).toContain("````md");
    expect(out).toContain("```js");
  });
});

describe("isBinaryHead", () => {
  test("NUL byte → binary", () => {
    expect(isBinaryHead(new Uint8Array([0, 1, 2]))).toBe(true);
  });
  test("plain ASCII → text", () => {
    expect(isBinaryHead(new Uint8Array([65, 66, 67]))).toBe(false);
  });
});

describe("Scanner.isSensitivePath", () => {
  test.each([
    ".env",
    ".env.production",
    ".env.local",
    "id_rsa",
    "id_ed25519",
    "credentials.json",
    "auth.config.json",
    "certs/server.pem",
    "keys/app.key",
    "keystore.pfx",
  ])("%s → sensitive", (p) => {
    expect(Scanner.isSensitivePath(p)).toBe(true);
  });

  test.each([
    "src/index.ts",
    "README.md",
    "package.json",
    "env-template.txt",
    "docs/.env.example.md",
    ".env.example",
    ".env.sample",
  ])("%s → not sensitive", (p) => {
    expect(Scanner.isSensitivePath(p)).toBe(false);
  });
});
