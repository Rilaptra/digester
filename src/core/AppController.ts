// src/core/AppController.ts
import chalk from "chalk";
import * as Commands from "../commands/index.js";
import { SYSTEM } from "../constants/defaults.js";
import { SystemManager } from "../managers/SystemManager.js";
import { resolvePath } from "../utils/filesystem.js";
import { generateLog } from "../utils/logger.js";
import { CommandLoader } from "./CommandLoader.js";

export class AppController {
  private loader: CommandLoader;

  constructor() {
    this.loader = new CommandLoader();
  }

  public async run() {
    const args = Bun.argv.slice(2);
    const commandName = args[0] || ".";

    // 🆙 --version / -v: langsung print & keluar, tanpa health check
    if (commandName === "--version" || commandName === "-v") {
      const runtimeLabel = process.versions.bun
        ? `bun ${Bun.version ?? "unknown"}`
        : `node ${process.versions.node}`;
      generateLog(
        { type: "info", raw: true },
        chalk.bold(`digester v${SYSTEM.VERSION}`) +
          chalk.dim(` (${runtimeLabel})`),
      );
      return;
    }

    SystemManager.init();

    console.clear();

    // Load commands
    this.loader.registerCommands(Object.values(Commands));

    let command = this.loader.getCommand(commandName);
    let commandArgs = args.slice(1);

    if (!command) {
      if (commandName.startsWith("-")) {
        generateLog(
          { type: "error" },
          chalk.red(`Unknown option: ${commandName}`),
        );
        process.exit(1);
      }

      // Fallback: treat as path target for scan
      if (!resolvePath(commandName)) {
        generateLog(
          { type: "error" },
          chalk.red(
            `Unknown command or path: "${commandName}". Run 'digest help' for the command list.`,
          ),
        );
        process.exit(1);
      }

      command = this.loader.getCommand("scan");
      commandArgs = [commandName, ...commandArgs];
    }

    if (command) {
      try {
        await command.execute(commandArgs, { loader: this.loader });
      } catch (error) {
        generateLog(
          { type: "error" },
          chalk.red("Command execution failed:"),
          (error as Error).message,
        );
        process.exit(1);
      } finally {
        await SystemManager.notify();
      }
    } else {
      generateLog(
        { type: "error" },
        chalk.red("Critical Error: Command not found."),
      );
      process.exit(1);
    }
  }
}
