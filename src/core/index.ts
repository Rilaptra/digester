export { MemoryFSAdapter } from "../adapters/MemoryFSAdapter.js";
export { AIManager } from "../managers/AIManager.js";
export { DEFAULT_CONFIG } from "./defaults.js";
export { DependencyTracerCore } from "./DependencyTracerCore.js";
export { DigestBuilder } from "./DigestBuilder.js";
export {
  BINARY_SNIFF_BYTES,
  estimateTokens,
  fenceFor,
  formatFileSection,
  formatSize,
  isBinaryHead,
  langLabel,
} from "./formatting.js";
export {
  loadConfigFromFS,
  mergeConfig,
  parseGitignore,
  type RawPrompterConfig,
} from "./gitignore.js";
export {
  basename,
  dirname,
  extname,
  joinRel,
  normalizeRelPath,
} from "./path.js";
export { ScannerCore } from "./ScannerCore.js";
export type {
  AICommitResponse,
  AIDigestSuggestion,
  AppConfig,
  AuthConfig,
  DigestResult,
  DigestStreamOptions,
  FileSystemAdapter,
  FSEntry,
  ScanStats,
  SecretCheckResult,
  TreeIgnoreMode,
} from "./types.js";
