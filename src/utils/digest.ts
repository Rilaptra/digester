import { join } from "node:path";
import chalk from "chalk";
import { SYSTEM } from "../constants/defaults.js";
import type { ScanStats } from "../types/index.js";
import { estimateTokens, formatSize } from "./formatting.js";
import { generateLog } from "./logger.js";
import { Table } from "./table.js";

/** Ukuran head yang dibaca untuk mendeteksi file biner. */
const BINARY_SNIFF_BYTES = 4096;

/**
 * 🔥 FIX NESTED FENCE: fence harus SELALU lebih panjang dari run
 * backtick terpanjang di dalam file. .md berisi ``` jadi aman.
 */
export function fenceFor(text: string): string {
  let max = 2;
  for (const m of text.matchAll(/`+/g)) {
    if (m[0].length > max) max = m[0].length;
  }
  return "`".repeat(Math.max(3, max + 1));
}

/** Ekstensi → label bahasa untuk fence markdown (tanpa titik). */
export function langLabel(ext: string): string {
  return ext.replace(/^\./, "") || "txt";
}

export function isBinaryHead(head: Uint8Array): boolean {
  return head.includes(0);
}

/** Baca head file untuk binary guard; null kalau gagal dibaca. */
export async function readBinaryHead(path: string): Promise<Uint8Array | null> {
  try {
    return await Bun.file(path).slice(0, BINARY_SNIFF_BYTES).bytes();
  } catch {
    return null;
  }
}

/**
 * Satu blok file untuk digest markdown: normalisasi CRLF → LF
 * (hemat token), fence adaptif, dan label bahasa yang konsisten.
 */
export function formatFileSection(
  relPath: string,
  ext: string,
  text: string,
): string {
  let normalized = text;
  if (normalized.includes("\r")) {
    normalized = normalized.replace(/\r\n/g, "\n");
  }
  const fence = fenceFor(normalized);
  return `\n// --- ${relPath} ---\n${fence}${langLabel(ext)}\n${normalized}\n${fence}\n`;
}

export interface DigestWriterOptions {
  outDir: string;
  fileName: string;
  header: string;
  files: ScanStats["files"];
  concurrency?: number;
  onProgress?: (done: number, total: number) => void;
}

/**
 * Writer digest yang dipakai bersama (scan / src / git / trace):
 * binary guard → normalisasi → chunked write dengan flush per chunk.
 *
 * @returns Path absolut file digest yang ditulis.
 */
export async function writeDigestFile(
  options: DigestWriterOptions,
): Promise<string> {
  const { outDir, fileName, header, files } = options;
  const concurrency = options.concurrency ?? SYSTEM.CONCURRENCY;
  const outPath = join(outDir, fileName);

  const { mkdir } = await import("node:fs/promises");
  await mkdir(outDir, { recursive: true });

  const writer = Bun.file(outPath).writer({
    highWaterMark: SYSTEM.CHUNK_SIZE,
  });
  writer.write(header);

  let done = 0;
  for (let i = 0; i < files.length; i += concurrency) {
    const chunk = files.slice(i, i + concurrency);

    const sections = await Promise.all(
      chunk.map(async (f) => {
        const head = await readBinaryHead(f.path);
        if (head && isBinaryHead(head)) {
          return `\n// --- ${f.relPath} (Skipped: binary file) ---\n`;
        }
        try {
          const text = await Bun.file(f.path).text();
          return formatFileSection(f.relPath, f.ext, text);
        } catch {
          return `\n// --- ${f.relPath} (Error Reading File) ---\n`;
        }
      }),
    );

    for (const section of sections) writer.write(section);
    writer.flush();

    done += chunk.length;
    options.onProgress?.(done, files.length);
  }

  await writer.end();
  return outPath;
}

/** Tabel metrik scan yang seragam untuk semua command. */
export function buildStatsTable(
  stats: ScanStats,
  includeDuration = true,
): string {
  const table = new Table({
    head: ["Metric", "Value"],
    colWidths: [20, 35],
  });
  table.push(
    ["Total Files", stats.files.length],
    ["Context Size", formatSize(stats.totalSize)],
    ["Est. Tokens", estimateTokens(stats.totalSize)],
    [
      "Skipped",
      `${stats.skippedCount} files (${formatSize(stats.skippedSize)})`,
    ],
  );
  if (includeDuration) {
    table.push(["Duration", `${stats.duration.toFixed(0)} ms`]);
  }
  if (stats.forceIncludedCount) {
    table.push(["Force-Included", stats.forceIncludedCount]);
  }
  return table.toString();
}

/** Distribusi ekstensi (top 5 by size) yang seragam untuk semua command. */
export function renderExtDistribution(stats: ScanStats): void {
  if (Object.keys(stats.extStats).length === 0) return;
  generateLog({ type: "info", raw: true }, `\n${chalk.dim("Distribution:")}`);
  Object.entries(stats.extStats)
    .sort((a, b) => b[1].size - a[1].size)
    .slice(0, 5)
    .forEach(([ext, d]) => {
      const pct = ((d.size / Math.max(stats.totalSize, 1)) * 100).toFixed(1);
      generateLog(
        { type: "info", raw: true },
        `  ${chalk.cyan(ext.padEnd(8))} : ${d.count
          .toString()
          .padEnd(5)} files | ${chalk.yellow(formatSize(d.size))} (${pct}%)`,
      );
    });
}
