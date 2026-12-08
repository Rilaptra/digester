import chalk from "chalk";
import { BaseCommand } from "../core/BaseCommand.js";
import { startBridgeServer } from "../server/BridgeServer.js";

export class ServeCommand extends BaseCommand {
  public name = "serve";
  public description =
    "Start local 127.0.0.1 HTTP bridge for Browser UI / DevTools";
  public aliases = ["bridge"];

  public async execute(args: string[]): Promise<void> {
    let port = 4789;
    const allowedOrigins: string[] = [];

    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === "--port" && args[i + 1]) {
        const parsed = Number.parseInt(args[++i], 10);
        if (!Number.isNaN(parsed) && parsed > 0) port = parsed;
      } else if (arg.startsWith("--port=")) {
        const parsed = Number.parseInt(arg.split("=")[1], 10);
        if (!Number.isNaN(parsed) && parsed > 0) port = parsed;
      } else if (arg === "--origin" && args[i + 1]) {
        allowedOrigins.push(
          ...args[++i]
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        );
      } else if (arg.startsWith("--origin=")) {
        allowedOrigins.push(
          ...arg
            .split("=")[1]
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        );
      }
    }

    const handle = await startBridgeServer({
      rootDir: process.cwd(),
      port,
      allowedOrigins,
    });

    this.createBox(
      `Digester Local Bridge\nURL:   ${handle.url}\nToken: ${handle.token}`,
      "Bridge Server",
    );
    this.info(
      chalk.dim(
        "Endpoints: GET /health, POST /api/scan, POST /api/digest (Authorization: Bearer <token>)",
      ),
    );
    this.info(chalk.dim("Press Ctrl+C to stop."));

    await new Promise<void>((resolve) => {
      const shutdown = async () => {
        await handle.close();
        resolve();
      };
      process.once("SIGINT", () => void shutdown());
      process.once("SIGTERM", () => void shutdown());
    });
  }
}
