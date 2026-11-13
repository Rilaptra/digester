import { resolve } from "node:path";
import chalk from "chalk";
import { BaseCommand } from "../core/BaseCommand.js";
import * as Utils from "../utils/index.js";

export class OpenCommand extends BaseCommand {
  public name = "open";
  public description =
    "Open source code or specific files in your preferred editor or file manager.";
  public aliases = ["o"];

  public async execute(args: string[]): Promise<void> {
    let app = args[0];
    const targetPath = args[1] ? resolve(args[1]) : process.cwd();

    if (!app) {
      const selection = await this.promptSelectV2(
        "Where do you want to open the source code?",
        ["Visual Studio Code", "Explorer", "System Default", "Cancel"],
        { columns: 2 },
      );

      if (selection === "Cancel") {
        this.info("Operation canceled.");
        return;
      }

      // Map selection to app keyword
      const map: Record<string, string> = {
        "Visual Studio Code": "vscode",
        Explorer: "explorer",
        "System Default": "system",
      };
      app = map[selection];
    }

    const lowerApp = app.toLowerCase();

    const apps = {
      vscode: ["code", "vscode", "code.exe", "vscode.exe"],
      explorer: [
        "explorer",
        "explorer.exe",
        "xp",
        "file",
        "files",
        "native",
        "windows",
        "win",
        "dir",
        ".",
      ],
    };

    if (apps.vscode.includes(lowerApp)) {
      const spinner = this.spinner(
        chalk.cyan(`📂 Opening ${targetPath} using Visual Studio Code...`),
      );
      try {
        // Native Bun: Open in VS Code
        Bun.spawn(["code", targetPath], {
          stdio: ["ignore", "ignore", "ignore"],
        }).unref();
        spinner.succeed(`Opened in Visual Studio Code: ${targetPath}`);
      } catch {
        spinner.fail(chalk.red("Failed to open VS Code. Is it installed?"));
      }
      return;
    }

    if (apps.explorer.includes(lowerApp)) {
      const spinner = this.spinner(
        chalk.cyan(`📂 Opening folder in Explorer: ${targetPath}...`),
      );
      Utils.smartOpenFolder(targetPath);
      spinner.succeed(`Opened folder in Explorer: ${targetPath}`);
      return;
    }

    // Default / System Open (matches "system" from map or unknown args)
    if (lowerApp === "system" || !app) {
      this.log(chalk.cyan(`📂 Opening ${targetPath}...`));
      Utils.openFile(targetPath);
      return;
    }

    this.warn(`Unknown application: ${app}. Trying to system open...`);
    Utils.smartOpenFolder(targetPath);
  }
}
