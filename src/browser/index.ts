import { BrowserFileListAdapter } from "../adapters/BrowserFileListAdapter.js";
import {
  GitHubFetchAdapter,
  type GitHubFetchOptions,
} from "../adapters/GitHubFetchAdapter.js";
import { MemoryFSAdapter } from "../adapters/MemoryFSAdapter.js";
import { DigestBuilder } from "../core/DigestBuilder.js";
import { formatSize } from "../core/formatting.js";
import { loadConfigFromFS, mergeConfig } from "../core/gitignore.js";
import { ScannerCore } from "../core/ScannerCore.js";
import type {
  AppConfig,
  DigestResult,
  FileSystemAdapter,
  ScanStats,
} from "../core/types.js";
import { copyToClipboard, downloadMarkdown } from "./io.js";
import { pickDirectoryAdapter } from "./picker.js";

export * from "../core/index.js";
export { BrowserFileListAdapter } from "../adapters/BrowserFileListAdapter.js";
export {
  BrowserFSAccessAdapter,
  type BrowserDirHandleLike,
  type BrowserFileHandleLike,
} from "../adapters/BrowserFSAccessAdapter.js";
export {
  GitHubFetchAdapter,
  type GitHubFetchOptions,
  parseGitHubTarget,
} from "../adapters/GitHubFetchAdapter.js";
export { copyToClipboard, downloadMarkdown } from "./io.js";
export { pickDirectoryAdapter } from "./picker.js";

export interface BrowserDigestOptions {
  projectName?: string;
  config?: Partial<AppConfig>;
  copy?: boolean;
  download?: boolean;
  fileName?: string;
  concurrency?: number;
  onProgress?: (done: number, total: number, currentPath?: string) => void;
}

function buildHeader(projectName: string, stats: ScanStats): string {
  return [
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
}

/** Runs `ScannerCore` + `DigestBuilder` over any `FileSystemAdapter` and returns a `DigestResult`. */
export async function digestAdapter(
  fs: FileSystemAdapter,
  options: BrowserDigestOptions = {},
): Promise<DigestResult> {
  const baseConfig = options.config
    ? mergeConfig({
        ignoredPatterns: options.config.ignoredPatterns
          ? [...options.config.ignoredPatterns]
          : undefined,
        ignoredExts: options.config.ignoredExts
          ? [...options.config.ignoredExts]
          : undefined,
        maxFileSize: options.config.maxFileSize,
        forceInclude: options.config.forceInclude
          ? [...options.config.forceInclude]
          : undefined,
      })
    : await loadConfigFromFS(fs);

  const stats = await ScannerCore.run(fs, baseConfig);
  const projectName = options.projectName || fs.name || "project";
  const header = buildHeader(projectName, stats);
  const markdown = await DigestBuilder.toString({
    fs,
    files: stats.files,
    header,
    concurrency: options.concurrency ?? 32,
    onProgress: options.onProgress,
  });

  const defaultFileName = options.fileName || `digest-${projectName}.md`;
  if (options.copy) await copyToClipboard(markdown);
  if (options.download) downloadMarkdown(markdown, defaultFileName);

  return {
    markdown,
    stats,
    copy: () => copyToClipboard(markdown),
    download: (name?: string) =>
      downloadMarkdown(markdown, name || defaultFileName),
  };
}

/** Prompts the user to pick a local directory and digests it in the browser. */
export async function digestPicker(
  options: BrowserDigestOptions = {},
): Promise<DigestResult> {
  const adapter = await pickDirectoryAdapter();
  return digestAdapter(adapter, {
    projectName: options.projectName || "local-folder",
    ...options,
  });
}

/** Digests a `FileList` or `File[]` (e.g. from `<input type="file" webkitdirectory>`). */
export async function digestFiles(
  files: FileList | File[],
  options: BrowserDigestOptions = {},
): Promise<DigestResult> {
  const adapter = new BrowserFileListAdapter(files);
  return digestAdapter(adapter, {
    projectName: options.projectName || "uploaded-files",
    ...options,
  });
}

/** Digests an in-memory map of `{ relPath: content }`. */
export async function digestMemory(
  files: Record<string, string | Uint8Array>,
  options: BrowserDigestOptions = {},
): Promise<DigestResult> {
  const adapter = new MemoryFSAdapter(files);
  return digestAdapter(adapter, {
    projectName: options.projectName || "memory",
    ...options,
  });
}

/** Digests a public (or token-authenticated) GitHub repository directly from the browser. */
export async function digestGitHub(
  repoOrUrl: string,
  options: BrowserDigestOptions & GitHubFetchOptions = {},
): Promise<DigestResult> {
  const adapter = new GitHubFetchAdapter(repoOrUrl, {
    branch: options.branch,
    subpath: options.subpath,
    token: options.token,
  });
  await adapter.init();
  return digestAdapter(adapter, {
    projectName: options.projectName || `${adapter.owner}-${adapter.repo}`,
    concurrency: options.concurrency ?? 12,
    ...options,
  });
}
