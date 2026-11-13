import { existsSync } from "node:fs";
import { basename, isAbsolute, join, relative } from "node:path";
import chalk from "chalk";
import { SYSTEM } from "../constants/defaults.js";
import { BaseCommand } from "../core/BaseCommand.js";
import { Scanner } from "../core/Scanner.js";
import { AIManager } from "../managers/AIManager.js";
import { ConfigManager } from "../managers/ConfigManager.js";
import type {
  AIDigestSuggestion,
  ScanStats,
  TreeIgnoreMode,
} from "../types/index.js";
import * as UtilFunctions from "../utils/index.js";
import { generateLog } from "../utils/logger.js";
import { Table } from "../utils/table.js";

/**
 * 🔥 FIX NESTED FENCE: fence harus SELALU lebih panjang dari run
 * backtick terpanjang di dalam file. .md berisi ``` jadi aman.
 */
function fenceFor(text: string): string {
  let max = 2;
  for (const m of text.matchAll(/`+/g)) {
    if (m[0].length > max) max = m[0].length;
  }
  return "`".repeat(Math.max(3, max + 1));
}

export class ScanCommand extends BaseCommand {
  public name = "scan";
  public description =
    "Scan directory and generate digest (AI mode: direct file selection)";
  public aliases = [".", "run"];

  public async execute(args: string[]): Promise<void> {
    let targetPaths: string[] = [];

    if (args.length > 0) {
      targetPaths = args;
    } else {
      const mode = await this.promptSelectV2(
        chalk.cyan("🎯  Select Scan Mode:"),
        [
          "Full Scan (Current Directory)",
          "Custom Paths (Specific Folders/Files)",
          "🤖 AI Copilot (Select & Digest Files)", // ← BARU
        ],
        { columns: 1 },
      );

      if (mode.startsWith("🤖 AI Copilot")) {
        await this.runCopilotFlow();
        return;
      }

      if (mode.startsWith("Custom")) {
        const tree = new UtilFunctions.TreeSelect({
          title: "Select paths to scan:",
          rootDir: process.cwd(),
          multiSelect: true,
        });
        const result = await tree.run();

        if (Array.isArray(result) && result.length > 0) {
          targetPaths = result
            .map((p) => relative(process.cwd(), p).replace(/\\/g, "/"))
            .filter(Boolean);
        }

        if (targetPaths.length === 0) {
          this.warn("No paths selected. Defaulting to current directory.");
          targetPaths = ["."];
        }
      } else {
        targetPaths = ["."];
      }
    }

    await this.scanTargets(targetPaths);
  }

  /**
   * 🤖 AI COPILOT FLOW v2: AI + manual pick → digest LANGSUNG.
   * prompter.config.json nggak disentuh sama sekali.
   */
  private async runCopilotFlow(): Promise<void> {
    this.createBox("🤖 AI COPILOT DIGESTER", "Direct File Selection");

    const cwd = process.cwd();
    const targetRoot = await UtilFunctions.findProjectRoot(cwd);
    const auth = await ConfigManager.getAuth();

    if (!auth.apiKey) {
      this.error("❌ API Key missing. Run 'digest set-key <KEY>' first.");
      process.exit(1);
    }

    // 1. Ignore mode — HANYA menentukan tree yang dilihat AI (bukan config!)
    const ignoreModeSelect = await this.promptSelectV2(
      chalk.cyan("🌳 Tree for AI (Ignore Mode):"),
      [
        "Default (Follow .gitignore)",
        "Config Only (prompter.config.json)",
        "Both (Gitignore + Config)",
        "None (Scan Everything)",
      ],
      { columns: 1 },
    );

    let modeKey: TreeIgnoreMode = "gitignore";
    if (ignoreModeSelect.startsWith("Config")) modeKey = "config";
    else if (ignoreModeSelect.startsWith("Both")) modeKey = "both";
    else if (ignoreModeSelect.startsWith("None")) modeKey = "none";

    // 2. Clean tree
    const treeSpinner = this.spinner("Mapping project structure...");
    let tree: string[];
    try {
      tree = await Scanner.getCleanTree(cwd, modeKey);
      if (tree.length === 0) {
        treeSpinner.fail("No files found to analyze based on ignore mode.");
        return;
      }
      treeSpinner.succeed(`Mapped ${tree.length} entries.`);
    } catch (e) {
      treeSpinner.fail(`Failed to map tree: ${(e as Error).message}`);
      return;
    }

    // 3. Keyword
    const keyword = await this.promptText(
      chalk.cyan("🔍 Enter keyword/criteria (e.g. 'manager', 'auth'): "),
      "manager",
    );
    if (!keyword) {
      this.warn("Keyword is required. Aborted.");
      return;
    }

    // 4. AI select FILES (bukan config)
    const aiSpinner = this.spinner(`Consulting ${auth.model || "Gemini"}...`);
    let suggestion: AIDigestSuggestion;
    try {
      suggestion = await AIManager.suggestDigestFiles(tree, keyword, auth);
      aiSpinner.succeed("AI selection ready!");
    } catch (e) {
      aiSpinner.fail(`AI Error: ${(e as Error).message}`);
      return;
    }

    this.createBox(
      suggestion.reasoning || "No reasoning provided.",
      "AI Reasoning",
    );

    // 5. Validate matchedPaths
    const validPaths = suggestion.matchedPaths.filter((p) => tree.includes(p));

    if (validPaths.length === 0) {
      this.warn("⚠️ AI found no matching paths. Add files manually below.");
    } else {
      this.log(chalk.cyan(`\n📂 AI selected ${validPaths.length} files.`));
    }

    // ─── 🛠️ EDIT PHASE: tambah manual + remove ───
    let finalPaths = new Set<string>(validPaths);
    let editing = true;

    while (editing) {
      const action = await this.promptSelectV2(
        chalk.cyan(`🛠️ Edit Selection (${finalPaths.size} files):`),
        [
          "➕ Add files manually (browse file tree)",
          "⌨️ Add file by typing path",
          "➖ Remove files from selection",
          "👀 Preview current selection",
          "✅ Confirm & Digest Now",
          "❌ Abort",
        ],
        { columns: 1 },
      );

      if (action === "❌ Abort") {
        this.dim("Aborted. Nothing digested, config untouched.");
        return;
      }

      if (action === "✅ Confirm & Digest Now") {
        editing = false;
        break;
      }

      if (action === "➕ Add files manually (browse file tree)") {
        const treeSelect = new UtilFunctions.TreeSelect({
          title: "Space = select • Enter = confirm • Esc = cancel",
          rootDir: cwd,
          multiSelect: true,
        });
        const picked = await treeSelect.run();

        if (Array.isArray(picked) && picked.length > 0) {
          let added = 0;
          for (const abs of picked) {
            const rel = relative(cwd, abs).replace(/\\/g, "/");
            if (rel && !finalPaths.has(rel)) {
              finalPaths.add(rel);
              added++;
            }
          }
          this.success(`   ✅ Added ${added} file(s).`);
        } else {
          this.dim("   No files added.");
        }
      }

      if (action === "⌨️ Add file by typing path") {
        const availableToAdd = tree.filter((p) => !finalPaths.has(p));
        if (availableToAdd.length === 0) {
          this.warn("All tree paths are already included.");
          continue;
        }

        const customPath = await this.promptAutoComplete(
          "Type or select path to add:",
          availableToAdd,
          { limit: 15 },
        );

        if (customPath && tree.includes(customPath)) {
          finalPaths.add(customPath);
          this.success(`   ✅ Added: ${chalk.bold(customPath)}`);
        } else if (customPath) {
          this.warn(`   ⚠️ Path "${customPath}" not found in tree. Ignored.`);
        }
      }

      if (action === "➖ Remove files from selection") {
        if (finalPaths.size === 0) {
          this.warn("No files to remove.");
          continue;
        }

        const multiSelect = new UtilFunctions.MultiSelect<string>()
          .title("Uncheck files to REMOVE (Space to toggle, Enter to confirm):")
          .columns(1)
          .pageSize(10);

        Array.from(finalPaths)
          .sort()
          .forEach((p) => multiSelect.add(p, p, { selected: true }));

        const keptPaths = await multiSelect.run();
        const removedCount = finalPaths.size - keptPaths.length;
        finalPaths = new Set(keptPaths);
        this.warn(`   🗑️ Removed ${removedCount} file(s).`);
      }

      if (action === "👀 Preview current selection") {
        this.createBox(
          Array.from(finalPaths)
            .sort()
            .map((p) => `  • ${p}`)
            .join("\n") || "(empty)",
          `Selection (${finalPaths.size})`,
        );
      }
    }

    // ─── 🚀 DIRECT DIGEST — zero config touched ───
    if (finalPaths.size === 0) {
      this.warn("No files selected. Aborted.");
      return;
    }
    await this.digestSelected(Array.from(finalPaths), targetRoot);
  }

  /** Digest daftar file eksplisit → reuse displayReport + writeOutput */
  private async digestSelected(
    paths: string[],
    targetRoot?: string,
  ): Promise<void> {
    const root =
      targetRoot || (await UtilFunctions.findProjectRoot(process.cwd()));
    const projectName = await this.getProjectName(root);

    this.log(chalk.cyan(`\n⚡ PROMPTER v${SYSTEM.VERSION}`));
    this.dim(`   Project: ${chalk.bold(projectName)}`);

    const spinner = this.spinner(
      `Digesting ${paths.length} selected file(s)...`,
    );
    const stats = await Scanner.digestFiles(root, paths);
    spinner.succeed(`Digested ${stats.files.length}/${paths.length} file(s).`);

    if (stats.files.length === 0) {
      this.error(
        "❌ No valid files to digest (missing, binary, or too large).",
      );
      return;
    }
    if (stats.skippedCount > 0) {
      this.warn(
        `   ⚠️ Skipped ${stats.skippedCount} file(s): missing, binary, or oversized.`,
      );
    }

    this.displayReport(stats);

    const shouldWrite = await this.promptYesNo(
      `${chalk.bgCyan.black(" ACTION ")} Write Digest File? ${chalk.dim("(Y/n)")} `,
    );

    if (!shouldWrite) {
      this.dim("Cancelled");
      return;
    }

    await this.writeOutput(stats, projectName, "AI", root);
  }

  private async getProjectName(root: string): Promise<string> {
    return UtilFunctions.getProjectName(root);
  }

  private async scanTargets(paths: string[]) {
    const aggregatedStats: ScanStats = {
      files: [],
      tree: [],
      skippedCount: 0,
      skippedSize: 0,
      totalSize: 0,
      extStats: {},
      duration: 0,
      forceIncludedCount: 0,
    };

    const startTime = performance.now();

    const validTargets: { raw: string; resolved: string }[] = [];
    for (const p of paths) {
      const resolved = UtilFunctions.resolvePath(p);
      if (resolved) {
        validTargets.push({ raw: p, resolved });
      } else {
        this.warn(`⚠️  Skipping invalid path: "${p}"`);
      }
    }

    if (validTargets.length === 0) {
      this.error("❌ No valid files or folders found in selected targets.");
      return;
    }

    // 🎯 Deteksi root project dari target yang ditentukan, bukan mengunci process.cwd()
    const primaryTarget = validTargets[0].resolved;
    const projectRoot = await UtilFunctions.findProjectRoot(primaryTarget);
    const projectName = await this.getProjectName(projectRoot);
    const rootConfig = await ConfigManager.load(projectRoot);

    this.log(chalk.cyan(`\n⚡ PROMPTER v${SYSTEM.VERSION}`));
    this.dim(`   Project: ${chalk.bold(projectName)}`);
    this.dim(`   Root:    ${chalk.dim(projectRoot)}`);

    for (const { resolved: targetDir } of validTargets) {
      // Hitung path relative untuk Tree & Header File
      let dirNameRelativeToRoot = relative(projectRoot, targetDir).replace(
        /\\/g,
        "/",
      );
      if (
        dirNameRelativeToRoot.startsWith("..") ||
        isAbsolute(dirNameRelativeToRoot)
      ) {
        dirNameRelativeToRoot = basename(targetDir);
      }

      const spinner = this.spinner(
        `Scanning ${chalk.bold(dirNameRelativeToRoot || ".")}...`,
      );

      const stats = await Scanner.run(targetDir, rootConfig);
      spinner.succeed(
        `Scanned ${dirNameRelativeToRoot || "Root"} (${
          stats.files.length
        } files)`,
      );

      stats.files.forEach((f) => {
        let rel = relative(projectRoot, f.path).replace(/\\/g, "/");
        if (rel.startsWith("..") || isAbsolute(rel)) {
          rel = relative(targetDir, f.path).replace(/\\/g, "/");
          const targetBase = basename(targetDir);
          rel = `${targetBase}/${rel}`;
        }
        f.relPath = rel;
      });
      aggregatedStats.files.push(...stats.files);

      // 🛠️ Tree Visual Enhancement
      if (dirNameRelativeToRoot && dirNameRelativeToRoot !== ".") {
        aggregatedStats.tree.push(`📂 ${dirNameRelativeToRoot}/`);
      }
      aggregatedStats.tree.push(...stats.tree);

      // Merge Counters
      aggregatedStats.skippedCount += stats.skippedCount;
      aggregatedStats.skippedSize += stats.skippedSize;
      aggregatedStats.totalSize += stats.totalSize;
      aggregatedStats.forceIncludedCount += stats.forceIncludedCount || 0;

      for (const [ext, data] of Object.entries(stats.extStats)) {
        if (!aggregatedStats.extStats[ext]) {
          aggregatedStats.extStats[ext] = { count: 0, size: 0 };
        }
        aggregatedStats.extStats[ext].count += data.count;
        aggregatedStats.extStats[ext].size += data.size;
      }
    }

    aggregatedStats.duration = performance.now() - startTime;

    if (aggregatedStats.files.length === 0) {
      this.error("❌ No valid files found in selected targets.");
      return;
    }

    this.displayReport(aggregatedStats);

    const shouldWrite = await this.promptYesNo(
      `${chalk.bgCyan.black(" ACTION ")} Write Digest File? ${chalk.dim(
        "(Y/n)",
      )} `,
    );

    if (!shouldWrite) {
      this.dim("Cancelled");
      return;
    }

    await this.writeOutput(aggregatedStats, projectName, "", projectRoot);
  }

  private displayReport(stats: ScanStats) {
    generateLog({ type: "info", raw: true }, "");
    const table = new Table({
      head: [chalk.white("Metric"), chalk.white("Value")],
      colWidths: [20, 35],
    });
    table.push(
      [chalk.cyan("Total Files"), stats.files.length],
      [chalk.yellow("Context Size"), UtilFunctions.formatSize(stats.totalSize)],
      [
        chalk.magenta("Est. Tokens"),
        UtilFunctions.estimateTokens(stats.totalSize),
      ],
      [
        chalk.red("Skipped"),
        `${stats.skippedCount} files (${UtilFunctions.formatSize(
          stats.skippedSize,
        )})`,
      ],
      [chalk.dim("Duration"), `${stats.duration.toFixed(0)} ms`],
    );
    generateLog({ type: "info", raw: true }, table.toString());

    if (Object.keys(stats.extStats).length > 0) {
      generateLog(
        { type: "info", raw: true },
        `\n${chalk.dim("Distribution:")}`,
      );
      Object.entries(stats.extStats)
        .sort((a, b) => b[1].size - a[1].size)
        .slice(0, 5)
        .forEach(([ext, d]) => {
          const pct = ((d.size / stats.totalSize) * 100).toFixed(1);
          generateLog(
            { type: "info", raw: true },
            `  ${chalk.cyan(ext.padEnd(8))} : ${d.count
              .toString()
              .padEnd(5)} files | ${chalk.yellow(
              UtilFunctions.formatSize(d.size),
            )} (${pct}%)`,
          );
        });
    }
    generateLog({ type: "info", raw: true }, "");
  }

  private async writeOutput(
    stats: ScanStats,
    projectName: string,
    label = "",
    targetRoot?: string,
  ) {
    const outDir = SYSTEM.getOutDir(targetRoot);
    const outPath = join(
      outDir,
      `DIGEST_${projectName}${label ? `_${label}` : ""}_${Date.now()}.md`,
    );

    if (!(await Bun.file(outDir).exists())) {
      const fs = await import("node:fs/promises");
      if (!existsSync(outDir)) await fs.mkdir(outDir, { recursive: true });
    }

    const writer = Bun.file(outPath).writer({
      highWaterMark: SYSTEM.CHUNK_SIZE,
    });

    writer.write(
      `# Project Digest: ${projectName}${label ? ` (${label})` : ""}\n\n## Structure\n\`\`\`\n${stats.tree.join("\n")}\n\`\`\`\n\n## Code Content\n`,
    );

    const writeSpin = this.spinner("Writing to disk...");
    let done = 0;

    for (let i = 0; i < stats.files.length; i += SYSTEM.CONCURRENCY) {
      const chunk = stats.files.slice(i, i + SYSTEM.CONCURRENCY);

      const contents = await Promise.all(
        chunk.map(async (f) => {
          try {
            const bunFile = Bun.file(f.path);
            // ⚡ NATIVE BUN FAST BINARY GUARD: cek 1024 bytes pertama dengan zero-copy bytes()
            const head = await bunFile.slice(0, 1024).bytes();
            if (head.includes(0)) {
              return `\n// --- ${f.relPath} (Skipped: binary file) ---\n`;
            }

            let text = await bunFile.text();

            // Normalisasi CRLF (Windows) → LF (hemat token)
            if (text.includes("\r")) {
              text = text.replace(/\r\n/g, "\n");
            }

            // Fence adaptif — file .md yang berisi ``` nggak ngerusak struktur
            const fence = fenceFor(text);
            const lang = f.ext.replace(/^\./, "");
            return `\n// --- ${f.relPath} ---\n${fence}${lang}\n${text}\n${fence}\n`;
          } catch {
            return `\n// --- ${f.relPath} (Error Reading File) ---\n`;
          }
        }),
      );

      for (const c of contents) writer.write(c);
      writer.flush();

      done += chunk.length;
      writeSpin.text = `Writing ${Math.round(
        (done / stats.files.length) * 100,
      )}%`;
    }

    await writer.end();
    writeSpin.succeed(chalk.green(`Saved: generated/${basename(outPath)}`));

    this.dim("   📂 Opening output directory...");
    UtilFunctions.smartOpenFolder(outDir);
  }
}
