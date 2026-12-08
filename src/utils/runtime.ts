import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream, readdirSync, statSync } from "node:fs";
import { mkdir, open, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";

const NAMED_COLORS: Record<string, [number, number, number]> = {
  black: [0, 0, 0],
  white: [255, 255, 255],
  red: [255, 0, 0],
  green: [0, 128, 0],
  blue: [0, 0, 255],
  yellow: [255, 255, 0],
  orange: [255, 165, 0],
  purple: [128, 0, 128],
  pink: [255, 192, 203],
  cyan: [0, 255, 255],
  magenta: [255, 0, 255],
  gray: [128, 128, 128],
  grey: [128, 128, 128],
  lime: [0, 255, 0],
  navy: [0, 0, 128],
  teal: [0, 128, 128],
  silver: [192, 192, 192],
  maroon: [128, 0, 0],
  olive: [128, 128, 0],
  aqua: [0, 255, 255],
  fuchsia: [255, 0, 255],
};

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function toPathString(input: string | URL): string {
  return input instanceof URL ? fileURLToPath(input) : input;
}

function isWideCodePoint(cp: number): boolean {
  if (cp < 0x1100) return false;
  return (
    cp <= 0x115f ||
    cp === 0x2329 ||
    cp === 0x232a ||
    (cp >= 0x2600 && cp <= 0x27bf) ||
    cp === 0x2b50 ||
    cp === 0x2b55 ||
    (cp >= 0x2e80 && cp <= 0x3247 && cp !== 0x303f) ||
    (cp >= 0x3250 && cp <= 0x4dbf) ||
    (cp >= 0x4e00 && cp <= 0xa4c6) ||
    (cp >= 0xa960 && cp <= 0xa97c) ||
    (cp >= 0xac00 && cp <= 0xd7a3) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0xfe10 && cp <= 0xfe19) ||
    (cp >= 0xfe30 && cp <= 0xfe6b) ||
    (cp >= 0xff01 && cp <= 0xff60) ||
    (cp >= 0xffe0 && cp <= 0xffe6) ||
    (cp >= 0x1b000 && cp <= 0x1b001) ||
    (cp >= 0x1f200 && cp <= 0x1f251) ||
    (cp >= 0x1f300 && cp <= 0x1f9ff) ||
    (cp >= 0x1fa00 && cp <= 0x1faff) ||
    (cp >= 0x20000 && cp <= 0x3fffd)
  );
}

function isZeroWidthCodePoint(cp: number): boolean {
  if (cp <= 0x1f || (cp >= 0x7f && cp <= 0x9f)) return true;
  return (
    (cp >= 0x0300 && cp <= 0x036f) ||
    (cp >= 0x1ab0 && cp <= 0x1aff) ||
    (cp >= 0x1dc0 && cp <= 0x1dff) ||
    (cp >= 0x200b && cp <= 0x200f) ||
    (cp >= 0x202a && cp <= 0x202e) ||
    (cp >= 0x20d0 && cp <= 0x20ff) ||
    (cp >= 0xfe00 && cp <= 0xfe0f) ||
    (cp >= 0xfe20 && cp <= 0xfe2f) ||
    cp === 0xfeff
  );
}

function globToRegex(pattern: string): RegExp {
  const normalized = pattern.replace(/\\/g, "/");
  let regex = "^";
  let i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];
    if (ch === "*") {
      if (normalized[i + 1] === "*") {
        if (normalized[i + 2] === "/") {
          regex += "(?:.*/)?";
          i += 3;
          continue;
        }
        regex += ".*";
        i += 2;
        continue;
      }
      regex += "[^/]*";
    } else if (ch === "?") {
      regex += "[^/]";
    } else if ("^$.|+()[]{}".includes(ch)) {
      regex += `\\${ch}`;
    } else {
      regex += ch;
    }
    i++;
  }
  regex += "$";
  return new RegExp(regex);
}

function parseColorRgb(
  input: string | { r: number; g: number; b: number },
): [number, number, number] | null {
  if (typeof input === "object" && input !== null) {
    return [input.r, input.g, input.b];
  }
  const trimmed = input.trim().toLowerCase();
  if (trimmed in NAMED_COLORS) {
    return NAMED_COLORS[trimmed];
  }
  if (trimmed.startsWith("#")) {
    const hex = trimmed.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = Number.parseInt(hex[0] + hex[0], 16);
      const g = Number.parseInt(hex[1] + hex[1], 16);
      const b = Number.parseInt(hex[2] + hex[2], 16);
      if ([r, g, b].some(Number.isNaN)) return null;
      return [r, g, b];
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = Number.parseInt(hex.slice(0, 2), 16);
      const g = Number.parseInt(hex.slice(2, 4), 16);
      const b = Number.parseInt(hex.slice(4, 6), 16);
      if ([r, g, b].some(Number.isNaN)) return null;
      return [r, g, b];
    }
  }
  return null;
}

class NodeGlob {
  private readonly matcher: RegExp;

  constructor(pattern: string) {
    this.matcher = globToRegex(pattern);
  }

  *scanSync(
    options: { cwd?: string; onlyFiles?: boolean; dot?: boolean } = {},
  ): Generator<string> {
    const cwd = options.cwd ?? process.cwd();
    const onlyFiles = options.onlyFiles ?? true;
    const includeDot = options.dot ?? false;

    const walk = function* (
      dir: string,
      relPrefix: string,
      matcher: RegExp,
    ): Generator<string> {
      const entries = readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (!includeDot && entry.name.startsWith(".")) continue;
        const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          if (!onlyFiles && matcher.test(rel)) {
            yield rel;
          }
          yield* walk(full, rel, matcher);
        } else if (entry.isFile() || entry.isSymbolicLink()) {
          if (matcher.test(rel)) {
            yield rel;
          }
        }
      }
    };

    yield* walk(cwd, "", this.matcher);
  }
}

function createBunFile(filePath: string | URL) {
  const resolved = toPathString(filePath);

  const sliceView = (start: number, end?: number) => ({
    async bytes(): Promise<Uint8Array> {
      const fh = await open(resolved, "r");
      try {
        const info = await fh.stat();
        const actualEnd =
          end === undefined ? info.size : Math.min(end, info.size);
        const length = Math.max(0, actualEnd - start);
        if (length === 0) return new Uint8Array(0);
        const buf = Buffer.allocUnsafe(length);
        const { bytesRead } = await fh.read(buf, 0, length, start);
        return new Uint8Array(buf.buffer, buf.byteOffset, bytesRead);
      } finally {
        await fh.close();
      }
    },
    async text(): Promise<string> {
      const bytes = await this.bytes();
      return Buffer.from(bytes).toString("utf8");
    },
  });

  return {
    get size(): number {
      try {
        return statSync(resolved).size;
      } catch {
        return 0;
      }
    },
    async exists(): Promise<boolean> {
      try {
        const info = await stat(resolved);
        return info.isFile();
      } catch {
        return false;
      }
    },
    async text(): Promise<string> {
      return readFile(resolved, "utf8");
    },
    async json(): Promise<unknown> {
      return JSON.parse(await readFile(resolved, "utf8"));
    },
    async bytes(): Promise<Uint8Array> {
      const buf = await readFile(resolved);
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    },
    slice(start = 0, end?: number) {
      return sliceView(start, end);
    },
    writer(options?: { highWaterMark?: number }) {
      const stream = createWriteStream(resolved, {
        highWaterMark: options?.highWaterMark,
      });
      let totalBytes = 0;
      let streamError: Error | null = null;
      stream.on("error", (err) => {
        streamError = err;
      });
      return {
        write(chunk: string | Uint8Array): number {
          const byteLen =
            typeof chunk === "string"
              ? Buffer.byteLength(chunk)
              : chunk.byteLength;
          totalBytes += byteLen;
          stream.write(chunk);
          return byteLen;
        },
        flush(): number {
          return 0;
        },
        end(): Promise<number> {
          if (streamError) return Promise.reject(streamError);
          return new Promise<number>((resolve, reject) => {
            stream.once("error", reject);
            stream.end(() => resolve(totalBytes));
          });
        },
      };
    },
  };
}

/** Creates a Node.js-backed polyfill object matching the Bun APIs used in digester. */
export function createBunPolyfill() {
  const stdoutSentinel = process.stdout;

  return {
    argv: process.argv,
    version: "0.0.0",
    stdout: stdoutSentinel,
    file: createBunFile,
    async write(
      destination: string | URL | typeof stdoutSentinel,
      input: string | Uint8Array,
    ): Promise<number> {
      const byteLen =
        typeof input === "string" ? Buffer.byteLength(input) : input.byteLength;
      if (
        destination === stdoutSentinel ||
        (typeof destination !== "string" && !(destination instanceof URL))
      ) {
        process.stdout.write(input);
        return byteLen;
      }
      const targetPath = toPathString(destination);
      await mkdir(dirname(targetPath), { recursive: true });
      await writeFile(targetPath, input);
      return byteLen;
    },
    stripANSI(text: string): string {
      return stripVTControlCharacters(text);
    },
    stringWidth(
      text: string,
      options?: { countAnsiEscapeCodes?: boolean },
    ): number {
      const source = options?.countAnsiEscapeCodes
        ? text
        : stripVTControlCharacters(text);
      let width = 0;
      for (const ch of source) {
        const cp = ch.codePointAt(0);
        if (cp === undefined || isZeroWidthCodePoint(cp)) continue;
        width += isWideCodePoint(cp) ? 2 : 1;
      }
      return width;
    },
    color(
      input: string | { r: number; g: number; b: number },
      format: "rgb" | "ansi",
    ): string | null {
      const rgb = parseColorRgb(input);
      if (!rgb) return null;
      const [r, g, b] = rgb;
      if (format === "ansi") {
        return `\x1b[38;2;${r};${g};${b}m`;
      }
      if (format === "rgb") {
        return `rgb(${r}, ${g}, ${b})`;
      }
      return null;
    },
    Glob: NodeGlob,
    hash: {
      rapidhash(data: string | Uint8Array): bigint {
        const digest = createHash("sha256").update(data).digest();
        return digest.readBigUInt64BE(0);
      },
      crc32(data: string | Uint8Array): number {
        const buf = typeof data === "string" ? Buffer.from(data, "utf8") : data;
        let crc = 0xffffffff;
        for (let i = 0; i < buf.length; i++) {
          crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
        }
        return (crc ^ 0xffffffff) >>> 0;
      },
    },
    spawn(
      cmd: string[],
      options?: {
        cwd?: string;
        env?: NodeJS.ProcessEnv;
        stdio?: ("pipe" | "inherit" | "ignore")[];
        stdin?: "pipe" | "inherit" | "ignore";
        stdout?: "pipe" | "inherit" | "ignore";
        stderr?: "pipe" | "inherit" | "ignore";
      },
    ) {
      const [command, ...args] = cmd;
      const stdio = options?.stdio ?? [
        options?.stdin ?? "ignore",
        options?.stdout ?? "pipe",
        options?.stderr ?? "inherit",
      ];
      const child = spawn(command, args, {
        cwd: options?.cwd,
        env: options?.env,
        stdio,
        shell: process.platform === "win32" && command === "code",
      });
      const exited = new Promise<number>((resolve, reject) => {
        child.on("error", reject);
        child.on("close", (code) => resolve(code ?? 1));
      });
      return {
        stdout: child.stdout
          ? (Readable.toWeb(
              child.stdout,
            ) as unknown as ReadableStream<Uint8Array>)
          : null,
        stderr: child.stderr
          ? (Readable.toWeb(
              child.stderr,
            ) as unknown as ReadableStream<Uint8Array>)
          : null,
        exited,
        unref() {
          child.unref();
        },
      };
    },
    spawnSync(
      cmd: string[],
      options?: {
        cwd?: string;
        env?: NodeJS.ProcessEnv;
        stdio?: ("pipe" | "inherit" | "ignore")[];
      },
    ) {
      const [command, ...args] = cmd;
      const result = spawnSync(command, args, {
        cwd: options?.cwd,
        env: options?.env,
        stdio: options?.stdio ?? ["ignore", "pipe", "pipe"],
      });
      const exitCode = result.status ?? 1;
      return {
        exitCode,
        success: exitCode === 0,
        stdout: result.stdout ?? Buffer.alloc(0),
        stderr: result.stderr ?? Buffer.alloc(0),
      };
    },
  };
}

/** Installs the Bun compatibility polyfill on globalThis when running outside Bun. */
export function installBunPolyfill(): void {
  if (typeof globalThis.Bun === "undefined") {
    (
      globalThis as unknown as { Bun: ReturnType<typeof createBunPolyfill> }
    ).Bun = createBunPolyfill();
  }
}

installBunPolyfill();
