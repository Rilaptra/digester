import chalk from "chalk";
import { SYSTEM } from "../constants/defaults.js";
import { BaseCommand } from "../core/BaseCommand.js";
import type { CommandLoader } from "../core/CommandLoader.js";
import { Table } from "../utils/table.js";

export class HelpCommand extends BaseCommand {
  public name = "help";
  public description = "Show help information";
  public aliases = ["h", "-h", "--help"];

  public async execute(
    _args: string[],
    context: { loader: CommandLoader },
  ): Promise<void> {
    const loader = context.loader;

    this.log(
      chalk.cyan(`
  ____  ____  __  ___  ____  ____  ____ 
 (  _ \\(  _ \\(  )/ __)(  __)/ ___)(_  _)
  )   / )(_) ))(( (_ \\ ) _) \\___ \\  )(  
 (__\\_)(____/(__)\\___/(____)(____/ (__) v${SYSTEM.VERSION}
    `),
    );

    this.createBox(
      chalk.white(
        `Codebase Context Generator (Rilaptra Dev Suite)\nMade by ${chalk.bold(
          "Rilaptra",
        )}`,
      ),
      "rdigest CLI",
    );

    const table = new Table({
      head: [
        chalk.cyan("Command"),
        chalk.cyan("Description"),
        chalk.cyan("Aliases"),
      ],
      colWidths: [20, 40, 20],
      style: { head: [], border: [] },
    });

    if (loader) {
      const commands: BaseCommand[] = loader
        .getAllCommands()
        .sort((a, b) => a.name.localeCompare(b.name));
      commands.forEach((cmd) => {
        table.push([
          chalk.bold(cmd.name),
          cmd.description,
          chalk.dim(cmd.aliases.join(", ")),
        ]);
      });
    } else {
      table.push(["...", "Commands not loaded."]);
    }

    this.log(table.toString());
    this.dim(
      "Run 'rdigest <command>', 'rdigest <path>' to scan a folder, or 'rdigest --version' (alias: 'digest').",
    );
  }
}
