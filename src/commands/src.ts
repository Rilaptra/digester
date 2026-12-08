import { basename } from "node:path";
import chalk from "chalk";
import { SYSTEM } from "../constants/defaults.js";
import { BaseCommand } from "../core/BaseCommand.js";
import { Scanner } from "../core/Scanner.js";
import { ConfigManager } from "../managers/ConfigManager.js";
import type { ScanStats } from "../types/index.js";
import {
  buildStatsTable,
  renderExtDistribution,
  writeDigestFile,
} from "../utils/digest.js";
import * as UtilFunctions from "../utils/index.js";
import { generateLog } from "../utils/logger.js";

export class SrcCommand extends BaseCommand {
  public name = "source";
  public description = "Digest the source code of this tool";
  public aliases: string[] = ["srccode", "self"];

  public async execute(): Promise<void> {
    const srcPath = SYSTEM.ROOT_DIR;
    const projectRoot = SYSTEM.ROOT_DIR;
    const projectName = `${await UtilFunctions.getProjectName(projectRoot)} (Self-Digest)`;

    this.log(chalk.cyan(`\n⚡ DIGESTER v${SYSTEM.VERSION}`));
    this.dim(`   Project: ${chalk.bold(projectName)}`);

    const startTime = performance.now();
    const rootConfig = await ConfigManager.load(projectRoot);

    const spinner = this.spinner("Scanning digester source...");
    const stats: ScanStats = await Scanner.run(srcPath, rootConfig);
    stats.duration = performance.now() - startTime;
    spinner.succeed(`Scanned source root (${stats.files.length} files)`);

    if (stats.files.length === 0) {
      this.error("❌ No files found in source directory.");
      return;
    }

    this.displayReport(stats);

    const shouldWrite = await this.promptYesNo(
      `${chalk.bgCyan.black(" ACTION ")} Write Digest File? ${chalk.dim("(Y/n)")} `,
    );

    if (!shouldWrite) {
      this.dim("Cancelled");
      return;
    }

    await this.writeOutput(stats, projectName);
  }

  private displayReport(stats: ScanStats) {
    generateLog({ type: "info", raw: true }, "");
    generateLog({ type: "info", raw: true }, buildStatsTable(stats, true));
    renderExtDistribution(stats);
    generateLog({ type: "info", raw: true }, "");
  }

  private async writeOutput(stats: ScanStats, projectName: string) {
    const outDir = SYSTEM.getOutDir(SYSTEM.ROOT_DIR);
    const writeSpin = this.spinner("Writing to disk...");

    const outPath = await writeDigestFile({
      outDir,
      fileName: `DIGEST_${projectName.replace(/\s+/g, "")}_SRC_${Date.now()}.md`,
      header: `# Project Source Digest: ${projectName}\n\n## Structure\n\`\`\`\n${stats.tree.join("\n")}\n\`\`\`\n\n## Code Content\n`,
      files: stats.files,
      onProgress: (done, total) => {
        writeSpin.text = `Writing ${Math.round((done / Math.max(total, 1)) * 100)}%`;
      },
    });

    writeSpin.succeed(chalk.green(`Saved: ${basename(outPath)}`));

    this.dim("   📂 Opening output directory...");
    UtilFunctions.openFile(outDir);
  }
}
