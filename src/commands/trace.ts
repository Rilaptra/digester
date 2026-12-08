/** biome-ignore-all lint/suspicious/noControlCharactersInRegex: <explanation: Biome> */
import { basename, extname, relative } from "node:path";
import chalk from "chalk";
import { SYSTEM } from "../constants/defaults.js";
import { BaseCommand } from "../core/BaseCommand.js";
import { DependencyTracer } from "../core/DependencyTracer.js";
import { ConfigManager } from "../managers/ConfigManager.js";
import type { ScanStats } from "../types/index.js";
import { buildStatsTable, writeDigestFile } from "../utils/digest.js";
import { promptFileExplorer } from "../utils/explorer.js";
import * as Utils from "../utils/index.js";
import { generateLog } from "../utils/logger.js";

export class TraceCommand extends BaseCommand {
  public name = "trace";
  public description = "Digest dependency graph starting from an entry point";
  public aliases = ["deps", "graph"];

  public async execute(args: string[]): Promise<void> {
    const cwd = process.cwd();
    let entryFile = args[0];

    this.createBox("🕸️ DEPENDENCY TRACER");

    // 1. Interactive File Explorer if no arg provided
    if (!entryFile) {
      this.info("Select the entry point file (e.g., src/index.ts):");
      const selected = await promptFileExplorer(cwd, cwd);

      if (!selected || Array.isArray(selected)) {
        this.warn("Operation cancelled.");
        return;
      }
      entryFile = selected;
    } else {
      entryFile = Utils.resolvePath(entryFile) || "";
    }

    if (!entryFile || !(await Bun.file(entryFile).exists())) {
      this.error("❌ Invalid entry file.");
      return;
    }

    // 🔥 FIX: DETECT REAL PROJECT ROOT
    // Jangan pake CWD digester, tapi cari root dari file target
    const targetRoot = await Utils.findProjectRoot(entryFile);

    // Relative path buat display
    const relEntry = relative(targetRoot, entryFile).replace(/\\/g, "/");

    this.success(`Context Root: ${chalk.dim(targetRoot)}`);
    this.success(`Target File: ${chalk.bold(relEntry)}`);

    // 2. Trace Dependencies
    const spinner = this.spinner("Tracing imports recursively...");
    const filesToDigest = new Set<string>();

    try {
      // Pass 'targetRoot' supaya security check di Tracer valid untuk project seberang
      const tracedFiles = await DependencyTracer.trace(entryFile, targetRoot);
      tracedFiles.forEach((f) => {
        filesToDigest.add(f);
      });
      spinner.succeed(
        `Trace complete! Found ${filesToDigest.size} related files.`,
      );
    } catch (e) {
      spinner.fail(`Trace failed: ${(e as Error).message}`);
      return;
    }

    // 3. Collect Data & Digest
    // Pass targetRoot biar path relative di output Markdown bener
    await this.processFiles(filesToDigest, targetRoot, relEntry);
  }

  private async processFiles(
    filePaths: Set<string>,
    root: string,
    entryLabel: string,
  ) {
    const config = await ConfigManager.load(root);
    const stats: ScanStats = {
      files: [],
      tree: [],
      skippedCount: 0,
      skippedSize: 0,
      totalSize: 0,
      extStats: {},
      duration: 0,
    };

    const start = performance.now();
    const processSpinner = this.spinner("Reading & digesting files...");

    const sortedPaths = Array.from(filePaths).sort();

    for (const fullPath of sortedPaths) {
      const relPath = relative(root, fullPath).replace(/\\/g, "/"); // Path relative terhadap targetRoot
      const filename = basename(fullPath); // 🔥 FIX: Windows pakai backslash, split("/") tidak reliable

      if (config.ignoredPatterns.has(filename)) continue;

      try {
        const bunFile = Bun.file(fullPath);
        const size = bunFile.size;

        if (size > config.maxFileSize * 1024) {
          stats.skippedCount++;
          stats.skippedSize += size;
          continue;
        }

        const ext = extname(filename);

        stats.files.push({
          path: fullPath,
          relPath: relPath,
          size,
          ext,
        });

        stats.totalSize += size;

        if (!stats.extStats[ext]) stats.extStats[ext] = { count: 0, size: 0 };
        stats.extStats[ext].count++;
        stats.extStats[ext].size += size;

        const isEntry = fullPath.endsWith(entryLabel) || relPath === entryLabel;
        const icon = isEntry ? "🎯" : "🔗";
        stats.tree.push(`${icon} ${chalk.green(relPath)}`);
      } catch {}
    }

    stats.duration = performance.now() - start;
    processSpinner.succeed("Digest ready.");

    this.displayReport(stats);
    await this.writeOutput(stats, entryLabel, root);
  }

  private displayReport(stats: ScanStats) {
    generateLog({ type: "info", raw: true }, "");
    generateLog({ type: "info", raw: true }, buildStatsTable(stats, false));
  }

  private async writeOutput(
    stats: ScanStats,
    entryLabel: string,
    targetRoot?: string,
  ) {
    const outDir = SYSTEM.getOutDir(targetRoot);
    const safeLabel = entryLabel.replace(/[/\\]/g, "-");
    const writeSpin = this.spinner("Writing digest...");

    const outPath = await writeDigestFile({
      outDir,
      fileName: `DIGEST_TRACE_${safeLabel}_${Date.now()}.md`,
      header:
        `# Dependency Trace: ${entryLabel}\n\n` +
        `> **Method:** Recursive Import Trace\n` +
        `> **Entry Point:** \`${entryLabel}\`\n\n` +
        `## Graph Structure\n\`\`\`\n${stats.tree
          .map((line) => Bun.stripANSI(line))
          .join("\n")}\n\`\`\`\n\n`,
      files: stats.files,
    });

    writeSpin.succeed(chalk.green(`Saved: generated/${basename(outPath)}`));

    Utils.openFile(outDir);
  }
}
