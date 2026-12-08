#!/usr/bin/env node
import { spawn } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_DIR = dirname(__dirname);
const DIST_BUN = join(ROOT_DIR, "dist", "index.js");
const DIST_NODE = join(ROOT_DIR, "dist", "index.node.js");

const rawArgs = process.argv.slice(2);
const forceNode =
  rawArgs.includes("--node") || process.env.DIGESTER_RUNTIME === "node";
const passArgs = rawArgs.filter((arg) => arg !== "--node");

function isExecutableFile(filePath) {
  try {
    return existsSync(filePath) && statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function findBunBinary() {
  const isWin = process.platform === "win32";
  const binNames = isWin ? ["bun.exe", "bun.cmd", "bun"] : ["bun"];

  const pathEnv = process.env.PATH || "";
  for (const dir of pathEnv.split(delimiter)) {
    if (!dir) continue;
    for (const name of binNames) {
      const candidate = join(dir, name);
      if (isExecutableFile(candidate)) return candidate;
    }
  }

  const home = isWin ? process.env.USERPROFILE || homedir() : homedir();
  const defaultBin = isWin
    ? join(home, ".bun", "bin", "bun.exe")
    : join(home, ".bun", "bin", "bun");

  return isExecutableFile(defaultBin) ? defaultBin : null;
}

function runWithProcess(command, args) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio: "inherit" });
    child.on("error", () => resolve(1));
    child.on("close", (code, signal) => {
      if (signal) {
        process.kill(process.pid, signal);
        return;
      }
      resolve(code ?? 1);
    });
  });
}

async function runNodeFallback() {
  process.argv = [process.argv[0], process.argv[1], ...passArgs];
  await import(pathToFileURL(DIST_NODE).href);
}

async function installBun() {
  if (process.platform === "win32") {
    return runWithProcess("powershell", [
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-c",
      "irm bun.sh/install.ps1 | iex",
    ]);
  }
  return runWithProcess("sh", [
    "-c",
    "curl -fsSL https://bun.sh/install | bash",
  ]);
}

async function main() {
  if (process.versions.bun) {
    process.argv = [process.argv[0], process.argv[1], ...passArgs];
    await import(pathToFileURL(DIST_BUN).href);
    return;
  }

  const bunPath = forceNode ? null : findBunBinary();
  if (bunPath) {
    const code = await runWithProcess(bunPath, [DIST_BUN, ...passArgs]);
    process.exit(code);
  }

  if (forceNode || !process.stdin.isTTY) {
    await runNodeFallback();
    return;
  }

  console.log("");
  console.log("Digester runs fastest on Bun (not detected on this machine).");
  console.log("  [1] Auto-download & setup Bun (recommended)");
  console.log(
    "  [2] Keep running with plain Node.js (use --node or DIGESTER_RUNTIME=node to skip)",
  );
  console.log("");

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  let answer = "";
  try {
    answer = (
      await rl.question("Select an option [1/2] (default: 1): ")
    ).trim();
  } finally {
    rl.close();
  }

  if (answer === "" || answer === "1") {
    console.log("\nInstalling Bun...");
    const installCode = await installBun();
    const installedBun = findBunBinary();
    if (installCode === 0 && installedBun) {
      const code = await runWithProcess(installedBun, [DIST_BUN, ...passArgs]);
      process.exit(code);
    }
    console.error(
      "\nBun installation did not complete. Falling back to Node.js...",
    );
  } else {
    console.log(
      "\nTip: Pass --node or set DIGESTER_RUNTIME=node to skip this prompt next time.\n",
    );
  }

  await runNodeFallback();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
