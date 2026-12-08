import type { AppConfig } from "../types/index.js";
import { DEFAULT_CONFIG } from "./defaults.js";
import type { FileSystemAdapter } from "./types.js";

export interface RawPrompterConfig {
  ignoredPatterns?: string[];
  ignoredExts?: string[];
  maxFileSize?: number;
  forceInclude?: string[];
  prePushScripts?: string[];
}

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
  override?: RawPrompterConfig | null,
  gitignorePatterns?: string[],
): AppConfig {
  const config: AppConfig = {
    ignoredPatterns: new Set(DEFAULT_CONFIG.ignoredPatterns),
    ignoredExts: new Set(DEFAULT_CONFIG.ignoredExts),
    maxFileSize: DEFAULT_CONFIG.maxFileSize,
    forceInclude: new Set(DEFAULT_CONFIG.forceInclude),
    prePushScripts: [...(DEFAULT_CONFIG.prePushScripts || [])],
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
    if (override.prePushScripts) {
      config.prePushScripts = [...override.prePushScripts];
    }
  }

  if (gitignorePatterns) {
    for (const p of gitignorePatterns) {
      config.ignoredPatterns.add(p);
    }
  }

  return config;
}

/** Loads `prompter.config.json` + `.gitignore` via any `FileSystemAdapter`. */
export async function loadConfigFromFS(
  fs: FileSystemAdapter,
): Promise<AppConfig> {
  let override: RawPrompterConfig | null = null;
  try {
    if (await fs.exists("prompter.config.json")) {
      const text = fs.readText
        ? await fs.readText("prompter.config.json")
        : new TextDecoder().decode(await fs.readBytes("prompter.config.json"));
      override = JSON.parse(text) as RawPrompterConfig;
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
