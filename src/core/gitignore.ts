import type { AppConfig } from "../types/index.js";
import { DEFAULT_CONFIG } from "./defaults.js";
import type { FileSystemAdapter } from "./types.js";

export const CONFIG_FILE_NAME = "rdigest.config.json";
export const LEGACY_CONFIG_FILE_NAME = "prompter.config.json";

export interface RawDigestConfig {
  ignoredPatterns?: string[];
  ignoredExts?: string[];
  maxFileSize?: number;
  forceInclude?: string[];
}

/** @deprecated Use `RawDigestConfig` instead. */
export type RawPrompterConfig = RawDigestConfig;

/** Parses `.gitignore` content into literal path/dir patterns supported by ScannerCore. */
export function parseGitignore(text: string): string[] {
  const patterns: string[] = [];
  for (const line of text.split("\n")) {
    const l = line.trim();
    if (!l || l.startsWith("#") || l.startsWith("!")) continue;
    let p = l.replace(/^\*\*\//, "").replace(/\/\*\*?$/, "");
    p = p.replace(/^\/|\/$/g, "");
    if (p && p !== "*" && !p.includes("*")) {
      patterns.push(p);
    }
  }
  return patterns;
}

/** Returns a fresh copy of DEFAULT_CONFIG merged with optional overrides and `.gitignore` patterns. */
export function mergeConfig(
  override?: RawDigestConfig | null,
  gitignorePatterns?: string[],
): AppConfig {
  const config: AppConfig = {
    ignoredPatterns: new Set(DEFAULT_CONFIG.ignoredPatterns),
    ignoredExts: new Set(DEFAULT_CONFIG.ignoredExts),
    maxFileSize: DEFAULT_CONFIG.maxFileSize,
    forceInclude: new Set(DEFAULT_CONFIG.forceInclude),
  };

  if (override) {
    if (override.ignoredPatterns) {
      config.ignoredPatterns = new Set(override.ignoredPatterns);
    }
    if (override.ignoredExts) {
      config.ignoredExts = new Set(override.ignoredExts);
    }
    if (override.maxFileSize) {
      config.maxFileSize = override.maxFileSize;
    }
    if (override.forceInclude) {
      config.forceInclude = new Set(override.forceInclude);
    }
  }

  if (gitignorePatterns) {
    for (const p of gitignorePatterns) {
      config.ignoredPatterns.add(p);
    }
  }

  return config;
}

/** Loads `rdigest.config.json` (fallback: `prompter.config.json`) + `.gitignore` via any `FileSystemAdapter`. */
export async function loadConfigFromFS(
  fs: FileSystemAdapter,
): Promise<AppConfig> {
  let override: RawDigestConfig | null = null;
  try {
    const cfgName = (await fs.exists(CONFIG_FILE_NAME))
      ? CONFIG_FILE_NAME
      : (await fs.exists(LEGACY_CONFIG_FILE_NAME))
        ? LEGACY_CONFIG_FILE_NAME
        : null;
    if (cfgName) {
      const text = fs.readText
        ? await fs.readText(cfgName)
        : new TextDecoder().decode(await fs.readBytes(cfgName));
      override = JSON.parse(text) as RawDigestConfig;
    }
  } catch {
    override = null;
  }

  let gitignorePatterns: string[] = [];
  try {
    if (await fs.exists(".gitignore")) {
      const text = fs.readText
        ? await fs.readText(".gitignore")
        : new TextDecoder().decode(await fs.readBytes(".gitignore"));
      gitignorePatterns = parseGitignore(text);
    }
  } catch {
    gitignorePatterns = [];
  }

  return mergeConfig(override, gitignorePatterns);
}
