import chalk from "chalk";
import { generateLog } from "../utils/logger.js";
import { BaseCommand } from "./BaseCommand.js";

/**
 * Static command loader: instances diambil dari registry auto-generated
 * (src/commands/index.ts) supaya kompatibel dengan bundling.
 */
export class CommandLoader {
  private commands = new Map<string, BaseCommand>();
  private aliases = new Map<string, string>();

  /**
   * Register a manual list of commands (Static Loading for Bundling)
   */
  public registerCommands(candidates: unknown[]) {
    for (const candidate of candidates) {
      try {
        if (typeof candidate !== "function") continue;
        const CmdClass = candidate as unknown as new () => BaseCommand;
        if (!(CmdClass.prototype instanceof BaseCommand)) continue;

        const instance = new CmdClass();
        this.commands.set(instance.name, instance);
        for (const alias of instance.aliases) {
          this.aliases.set(alias, instance.name);
        }
      } catch (_e) {
        generateLog(
          { type: "warn" },
          chalk.yellow(`Failed to register command`),
        );
      }
    }
  }

  public getCommand(name: string): BaseCommand | undefined {
    const direct = this.commands.get(name);
    if (direct) return direct;

    const aliasTarget = this.aliases.get(name);
    return aliasTarget ? this.commands.get(aliasTarget) : undefined;
  }

  public getAllCommands(): BaseCommand[] {
    return Array.from(this.commands.values());
  }
}
