import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pkg from "../../package.json";

// Helper to simulate __dirname in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const isBuilt = __filename.includes("\\dist");
// Going up one level from src/constants to src, then up to root to find bin/generated
// Actually, let's keep it relative to the package root.
// If this file is in src/constants/defaults.ts, then root is ../../
const ROOT_DIR = join(__dirname, isBuilt ? "../" : "../../");

export const SYSTEM = {
  VERSION: pkg.version,
  ROOT_DIR,
  FILENAME: __filename,
  get OUT_DIR(): string {
    return join(process.cwd(), "generated");
  },
  getOutDir(customRoot?: string): string {
    return join(customRoot || process.cwd(), "generated");
  },
  BIN_DIR: join(ROOT_DIR, "bin"),
  AUTH_FILE: join(ROOT_DIR, "bin", "auth.config.json"), // Global auth storage in bin
  CONCURRENCY: 64,
  CHUNK_SIZE: 64 * 1024,
};

import type { AppConfig } from "../types/index.js";

export const DEFAULT_CONFIG: AppConfig = {
  ignoredPatterns: new Set([
    "node_modules",
    ".git",
    ".next",
    "dist",
    "build",
    "out",
    "target",
    "bin",
    "obj",
    ".output",
    "coverage",
    ".vercel",
    ".vscode",
    ".idea",
    "__pycache__",
    ".env",
    "pnpm-lock.yaml",
    "yarn.lock",
    "bun.lockb",
    "bun.lock",
    "package-lock.json",
    "assets",
    "public",
    "jspm_packages",
    "vendor",
    ".contentlayer",
    "prompter.config.json",
    "auth.config.json",
  ]),
  ignoredExts: new Set([
    ".png",
    ".jpg",
    ".jpeg",
    ".svg",
    ".ico",
    ".webp",
    ".gif",
    ".mp4",
    ".mp3",
    ".pdf",
    ".zip",
    ".tar",
    ".gz",
    ".rar",
    ".exe",
    ".dll",
    ".bin",
    ".so",
    ".dylib",
    ".sys",
    ".sqlite",
    ".db",
    ".otf",
    ".ttf",
    ".woff",
    ".woff2",
    ".eot",
    ".o",
    ".obj",
    ".rmeta",
    ".rlib",
    ".d",
    ".pdb",
    ".lock",
    ".tsbuildinfo",
  ]),
  maxFileSize: 500,
  forceInclude: new Set(), // ← BARU
  prePushScripts: [],
};
