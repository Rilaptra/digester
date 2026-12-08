import { randomBytes } from "node:crypto";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import { basename } from "node:path";
import { NodeFSAdapter } from "../adapters/NodeFSAdapter.js";
import { SYSTEM } from "../constants/defaults.js";
import { DigestBuilder } from "../core/DigestBuilder.js";
import { formatSize } from "../core/formatting.js";
import { loadConfigFromFS } from "../core/gitignore.js";
import { ScannerCore } from "../core/ScannerCore.js";

export interface BridgeServerOptions {
  rootDir: string;
  port?: number;
  allowedOrigins?: string[];
  token?: string;
}

export interface BridgeServerHandle {
  server: Server;
  port: number;
  token: string;
  url: string;
  close: () => Promise<void>;
}

async function readJsonBody(
  req: IncomingMessage,
): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  corsOrigin?: string,
): void {
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
  };
  if (corsOrigin) {
    headers["Access-Control-Allow-Origin"] = corsOrigin;
    headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type";
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers.Vary = "Origin";
  }
  res.writeHead(status, headers);
  res.end(JSON.stringify(body));
}

function resolveCorsOrigin(
  reqOrigin: string | undefined,
  allowedOrigins: string[],
): string | undefined {
  if (!reqOrigin) return undefined;
  if (allowedOrigins.includes(reqOrigin)) return reqOrigin;
  if (
    allowedOrigins.length === 0 &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(reqOrigin)
  ) {
    return reqOrigin;
  }
  return undefined;
}

/** Starts a local `127.0.0.1` HTTP bridge for Browser UI / DevTools integration. */
export async function startBridgeServer(
  options: BridgeServerOptions,
): Promise<BridgeServerHandle> {
  const host = "127.0.0.1";
  const requestedPort = options.port ?? 4789;
  const token = options.token || randomBytes(24).toString("hex");
  const allowedOrigins = options.allowedOrigins ?? [];

  const server = createServer(async (req, res) => {
    const corsOrigin = resolveCorsOrigin(req.headers.origin, allowedOrigins);

    if (req.method === "OPTIONS") {
      if (req.headers.origin && !corsOrigin) {
        sendJson(res, 403, { error: "Origin not allowed" });
        return;
      }
      sendJson(res, 204, {}, corsOrigin);
      return;
    }

    const url = new URL(req.url || "/", `http://${host}:${requestedPort}`);

    if (req.method === "GET" && url.pathname === "/health") {
      sendJson(
        res,
        200,
        {
          ok: true,
          version: SYSTEM.VERSION,
          runtime: process.versions.bun ? "bun" : "node",
          capabilities: ["scan", "digest"],
        },
        corsOrigin,
      );
      return;
    }

    const authHeader = req.headers.authorization || "";
    if (authHeader !== `Bearer ${token}`) {
      sendJson(res, 401, { error: "Unauthorized" }, corsOrigin);
      return;
    }

    try {
      if (req.method === "POST" && url.pathname === "/api/scan") {
        const body = await readJsonBody(req);
        const targetDir =
          typeof body.rootDir === "string" && body.rootDir.trim()
            ? body.rootDir
            : options.rootDir;
        const fs = new NodeFSAdapter(targetDir);
        const config = await loadConfigFromFS(fs);
        const stats = await ScannerCore.run(fs, config);
        sendJson(res, 200, { rootDir: targetDir, stats }, corsOrigin);
        return;
      }

      if (req.method === "POST" && url.pathname === "/api/digest") {
        const body = await readJsonBody(req);
        const targetDir =
          typeof body.rootDir === "string" && body.rootDir.trim()
            ? body.rootDir
            : options.rootDir;
        const fs = new NodeFSAdapter(targetDir);
        const config = await loadConfigFromFS(fs);
        const stats = await ScannerCore.run(fs, config);
        const projectName = basename(targetDir) || "project";
        const header = [
          `# Project Digest: ${projectName}`,
          "",
          `- Files: ${stats.files.length}`,
          `- Total Size: ${formatSize(stats.totalSize)}`,
          "",
          "```text",
          ...stats.tree,
          "```",
          "",
        ].join("\n");
        const markdown = await DigestBuilder.toString({
          fs,
          files: stats.files,
          header,
          concurrency: SYSTEM.CONCURRENCY,
        });
        sendJson(res, 200, { rootDir: targetDir, stats, markdown }, corsOrigin);
        return;
      }

      sendJson(res, 404, { error: "Not found" }, corsOrigin);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      sendJson(res, 500, { error: message }, corsOrigin);
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(requestedPort, host, () => resolve());
  });

  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : requestedPort;
  const url = `http://${host}:${port}`;

  return {
    server,
    port,
    token,
    url,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}
