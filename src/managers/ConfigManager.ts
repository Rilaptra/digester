/** biome-ignore-all lint/complexity/noStaticOnlyClass: <explanation: Static class> */

import { join } from "node:path";
import { DEFAULT_CONFIG, SYSTEM } from "../constants/defaults.js";
import type { AppConfig, AuthConfig } from "../types/index.js";

export const CONFIG_FILE_NAME = "rdigest.config.json";
export const LEGACY_CONFIG_FILE_NAME = "prompter.config.json";

/**
 * Manages application and authentication configuration.
 * Handles loading configuration from files and environment.
 */
export class ConfigManager {
  static async load(targetDir: string): Promise<AppConfig> {
    const primaryPath = join(targetDir, CONFIG_FILE_NAME);
    const legacyPath = join(targetDir, LEGACY_CONFIG_FILE_NAME);
    const cfgPath = (await Bun.file(primaryPath).exists())
      ? primaryPath
      : legacyPath;

    const getDefault = (): AppConfig => ({
      ignoredPatterns: new Set(DEFAULT_CONFIG.ignoredPatterns),
      ignoredExts: new Set(DEFAULT_CONFIG.ignoredExts),
      maxFileSize: DEFAULT_CONFIG.maxFileSize,
      forceInclude: new Set(DEFAULT_CONFIG.forceInclude),
    });

    const finalConfig = getDefault();

    // 1. Load rdigest.config.json (fallback: prompter.config.json)
    if (await Bun.file(cfgPath).exists()) {
      try {
        const raw = await Bun.file(cfgPath).json();

        // OVERRIDE: Timpa default HANYA jika key-nya didefine di file JSON
        if (raw.ignoredPatterns)
          finalConfig.ignoredPatterns = new Set(raw.ignoredPatterns);
        if (raw.ignoredExts) finalConfig.ignoredExts = new Set(raw.ignoredExts);
        if (raw.maxFileSize) finalConfig.maxFileSize = raw.maxFileSize;
        if (raw.forceInclude)
          finalConfig.forceInclude = new Set(raw.forceInclude);
      } catch {
        // Abaikan jika JSON corrupt, pakai default
      }
    }

    // 2. Append isi .gitignore biar tetep aman
    try {
      const gitPath = join(targetDir, ".gitignore");
      if (await Bun.file(gitPath).exists()) {
        const txt = await Bun.file(gitPath).text();
        txt.split("\n").forEach((line) => {
          const l = line.trim();
          // Skip komentar, baris kosong, dan negasi (!pattern = jangan ignore)
          if (!l || l.startsWith("#") || l.startsWith("!")) return;
          // Normalisasi pola gitignore umum: **/x → x, x/** atau x/* → x
          let p = l.replace(/^\*\*\//, "").replace(/\/\*\*?$/, "");
          p = p.replace(/^\/|\/$/g, "");
          // Matcher kita literal, jadi pola glob murni (*.log, **) tidak berguna
          if (p && p !== "*" && !p.includes("*")) {
            finalConfig.ignoredPatterns.add(p);
          }
        });
      }
    } catch {}

    return finalConfig;
  }

  // --- AUTH CONFIG (Global) ---
  /**
   * Retrieves the global authentication configuration.
   */
  static async getAuth(): Promise<AuthConfig> {
    const file = Bun.file(SYSTEM.AUTH_FILE);
    if (await file.exists()) {
      try {
        return await file.json();
      } catch {
        return {};
      }
    }
    return {};
  }

  /**
   * Saves or updates the global authentication configuration.
   */
  static async saveAuth(cfg: AuthConfig) {
    const current = await ConfigManager.getAuth();
    const final = { ...current, ...cfg };
    await Bun.write(SYSTEM.AUTH_FILE, JSON.stringify(final, null, 2));
  }
}
