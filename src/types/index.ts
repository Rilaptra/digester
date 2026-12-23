export interface AppConfig {
  ignoredPatterns: Set<string>;
  ignoredExts: Set<string>;
  maxFileSize: number;
  forceInclude: Set<string>;
}

export interface ScanStats {
  files: { path: string; relPath: string; size: number; ext: string }[];
  tree: string[];
  skippedCount: number;
  skippedSize: number;
  totalSize: number;
  forceIncludedCount?: number;
  extStats: Record<string, { count: number; size: number }>;
  duration: number;
}

export interface AuthConfig {
  apiKey?: string;
  model?: string;
}

// ─── AI COPILOT TYPES ───
export type TreeIgnoreMode = "gitignore" | "config" | "both" | "none";

export interface AIDigestSuggestion {
  reasoning: string;
  matchedPaths: string[];
}
