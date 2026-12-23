import { existsSync } from "node:fs";
import { join } from "node:path";
import chalk from "chalk";
import { SYSTEM } from "../constants/defaults.js";
import { BaseCommand } from "../core/BaseCommand.js";
import { generateLog } from "../utils/logger.js";

export class SetupCommand extends BaseCommand {
  public name = "setup";
  public description = "Install 'rdigest' command to system (Windows only)";
  public aliases = [];

  public async execute(_args: string[]): Promise<void> {
    this.createBox("RDIGEST SETUP WIZARD");

    if (process.platform !== "win32") {
      this.warn("Automatic setup is optimized for Windows.");
      return;
    }

    const spinner = this.spinner("Configuring environment...");
    try {
      const fs = await import("node:fs/promises");
      // 🔥 FIX: Bun.file(dir).exists() selalu false untuk direktori,
      // pakai existsSync yang benar
      if (!existsSync(SYSTEM.BIN_DIR)) {
        await fs.mkdir(SYSTEM.BIN_DIR, { recursive: true });
      }

      const batPath = join(SYSTEM.BIN_DIR, "rdigest.bat");
      const ps1Path = join(SYSTEM.BIN_DIR, "rdigest.ps1");
      const distFile = join(SYSTEM.ROOT_DIR, "dist", "index.js");

      // Ensure dist exists (since it's gitignored now)
      if (!(await Bun.file(distFile).exists())) {
        spinner.text = "Compiling source code...";
        try {
          const buildProc = Bun.spawn(["bun", "run", "build"], {
            cwd: SYSTEM.ROOT_DIR,
            stderr: "pipe",
          });
          await buildProc.exited;
        } catch (_e) {
          // Ignore build errors
        }
      }

      const entryFile = distFile;
      const batContent = `@echo off\nbun "${entryFile}" %*`;
      const ps1Content = `& bun "${entryFile}" @args`;

      await Bun.write(batPath, batContent);
      await Bun.write(ps1Path, ps1Content);

      spinner.succeed(
        `Created shims: ${chalk.green("bin/rdigest.bat")} & ${chalk.green("bin/rdigest.ps1")}`,
      );

      spinner.start("Updating System PATH...");
      const psCommand = `
        $target = "${SYSTEM.BIN_DIR}";
        $current = [Environment]::GetEnvironmentVariable("Path", "User");
        if ($current -notlike "*$target*") {
            [Environment]::SetEnvironmentVariable("Path", $current + ";$target", "User");
            Write-Output "UPDATED";
        } else {
            Write-Output "SKIPPED";
        }
        `;
      const proc = Bun.spawn(["powershell", "-Command", psCommand]);
      const text = await new Response(proc.stdout).text();

      if (text.trim() === "UPDATED") {
        spinner.succeed(chalk.green("Added ./bin to User PATH!"));
        generateLog(
          { type: "warn", raw: true },
          chalk.bgRed.white.bold("\n ⚠️  RESTART REQUIRED ") +
            " Please restart terminal.",
        );
      } else {
        spinner.succeed(chalk.green("PATH is already configured."));
      }
    } catch (error) {
      spinner.fail(chalk.red(`Setup failed: ${(error as Error).message}`));
      process.exit(1);
    }
  }
}
