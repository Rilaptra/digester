# digester

![Version](https://img.shields.io/badge/Version-17.18.0--ai-blue?style=for-the-badge)

> AI-powered CLI toolkit for automated commits, code scanning, dependency tracing, and developer workflow automation. Built with [Bun](https://bun.sh) ⚡

[![npm version](https://img.shields.io/npm/v/@rilaptra/digester.svg)](https://www.npmjs.com/package/@rilaptra/digester)
[![license](https://img.shields.io/npm/l/@rilaptra/digester)](https://github.com/rilaptra/digester/blob/main/LICENSE)

---

## ✨ Features

| Category                  | Capabilities                                                                                        |
| ------------------------- | --------------------------------------------------------------------------------------------------- |
| 🤖 **AI Auto-Commit**     | Conventional commit messages, changelogs, version bumps, tags & push — all powered by Google Gemini |
| 🛡️ **Secret Scanner**     | Detect potential secret leaks in staged changes _before_ they reach the remote                      |
| 📂 **Code Scanner**       | Digest & analyze codebases with token estimation, file statistics & extension distribution          |
| 🔗 **Dependency Tracer**  | Resolve and visualize file import/require dependency graphs                                         |
| 🌳 **Project Tree**       | Beautiful file tree with smart folder icons, colors, and folder summaries                           |
| 🔄 **Auto-Build Watcher** | File watcher with native OS audio/visual feedback for instant rebuilds                              |
| 🎨 **ANSI Art Generator** | Create gradient ANSI text art from strings or files with custom colors                              |
| 🖥️ **Interactive TUI**    | Select, MultiSelect, Confirm, AutoComplete, TreeSelect, Editor, SpinNumber, TextPrompt              |
| 📦 **Cross-Platform**     | Pre-compiled binaries for Windows, Linux, and macOS (ARM + Intel)                                   |
| 🚀 **CI/CD**              | Automated GitHub Releases & NPM publishing on tag push                                              |

---

## 📦 Installation

### Via NPM

```bash
bun add -g @rilaptra/digester
# or
npm install -g @rilaptra/digester
```

### Via Binary (GitHub Releases)

Download the latest binary for your platform from [Releases](https://github.com/rilaptra/digester/releases):

| Platform   | Architecture | File                   |
| ---------- | ------------ | ---------------------- |
| 🏠 Windows | x64          | `digester-win-x64.exe` |
| 🐧 Linux   | x64          | `digester-linux-x64`   |
| 🍎 macOS   | ARM (M1+)    | `digester-macos-arm64` |
| 🍎 macOS   | Intel        | `digester-macos-x64`   |

```bash
# Linux/macOS — make executable and move to PATH
chmod +x digester-linux-x64
sudo mv digester-linux-x64 /usr/local/bin/digest
```

---

## 🚀 Quick Start

```bash
# 1. Set your Google Gemini API key
digest set-key

# 2. Choose your AI model
digest set-model

# 3. AI auto-commit (message + changelog + version bump + tag + push)
digest commit

# 4. Scan your project
digest scan

# 5. Visualize project structure
digest tree

# 6. Watch and auto-rebuild
digest autobuild
```

> **Note:** The CLI can be invoked as `digest` or `prompter` (backward-compatible alias).

---

## 🌐 Universal, Browser & Node.js Modes

### Node.js Fallback & Auto-Bun Setup

`bin/digest.mjs` works out of the box with `npx @rilaptra/digester` or `npm i -g @rilaptra/digester`:

- Automatically delegates to **Bun** when available for maximum speed.
- If Bun is missing in an interactive terminal, prompts to either auto-install Bun or run directly on **Node.js**.
- Pass `--node` or set `DIGESTER_RUNTIME=node` to skip the prompt and run on Node.js immediately.

### Browser DevTools Console One-Liner

```js
const d = await import("https://esm.sh/@rilaptra/digester/browser");

// Pick a local folder (File System Access API + webkitdirectory fallback)
const res = await d.digestPicker({ copy: true });

// Or digest any public GitHub repo directly from a browser tab
const gh = await d.digestGitHub("https://github.com/Rilaptra/digester", {
  branch: "main",
  copy: true,
});
```

### Universal Core (`@rilaptra/digester/core`)

Zero-dependency Web-standard engine for **Browser, Cloudflare Workers, Deno, Node, and Bun**:

```ts
import {
  ScannerCore,
  DigestBuilder,
  MemoryFSAdapter,
  DEFAULT_CONFIG,
} from "@rilaptra/digester/core";

const fs = new MemoryFSAdapter({ "src/index.ts": "export const hi = 1;\n" });
const stats = await ScannerCore.run(fs, DEFAULT_CONFIG);
const markdown = await DigestBuilder.toString({
  fs,
  files: stats.files,
  header: "# Digest\n",
});
```

### Local Bridge (`digest serve`)

Expose local scanning/digesting to a browser UI or DevTools over `127.0.0.1` with one-time Bearer token auth:

```bash
digest serve --port 4789 --origin http://localhost:3000
```

---

## 🎮 Commands Reference

<!-- Table ini auto-update oleh `digest commit self` (GitManager.updateReadmeCommands) -->

| Command        | Alias                                              | Description                                               |
| -------------- | -------------------------------------------------- | --------------------------------------------------------- |
| `ansi`         | `art`, `gradient`                                  | Generate raw ANSI gradient art files from text or files   |
| `autobuild`    | `dev`, `watch`, `live`                             | Watch files & rebuild with audio/visual feedback          |
| `check`        | `ck`                                               | Scan staged changes for secret leaks                      |
| `commit`       | `ci`                                               | AI auto-commit with changelog, version bump & tag         |
| `config`       | `init`                                             | Generate or interactively edit configuration file         |
| `demo`         | `test-notify`, `tui`                               | Stress test for advanced OS native notifications          |
| `gen`          | `create`, `scaffold`, `new`                        | Scaffold new commands & managers                          |
| `git`          | `clone`, `remote`                                  | Clone, scan & digest remote Git repositories              |
| `hard-restart` | `restart`, `res`, `hr`, `r`, `rebuild`, `rb`, `f5` | Force complete rebuild & restart                          |
| `help`         | `h`, `-h`, `--help`                                | Show help                                                 |
| `open`         | `o`                                                | Open project in VS Code, Explorer, or system editor       |
| `scan`         | `.`, `run`                                         | Scan and digest codebase (AI Copilot: direct file select) |
| `set`          | `config-set`, `settings`, `s`                      | Manage global settings (model, API key, etc.)             |
| `set-key`      | `auth`                                             | Set Google Gemini API key                                 |
| `set-model`    | `model`                                            | Set AI model                                              |
| `setup`        | —                                                  | Install `digest` shim to system PATH (Windows only)       |
| `source`       | `srccode`, `self`                                  | Scan digester's own source code                           |
| `trace`        | `deps`, `graph`                                    | Trace and visualize file dependency graph                 |
| `tree`         | `t`                                                | Display project structure with smart icons & colors       |
| `update`       | `upgrade`, `self-update`                           | Self-update digester via Git                              |

---

## ⚙️ Configuration

Digester stores global auth configuration in `bin/auth.config.json` (API key & model) and per-project settings in `prompter.config.json`.

```bash
# Interactive config editor (with autocomplete support)
digest config

# Quick setup
digest set-key            # Interactive prompt for Gemini API key
digest set-model          # Choose your preferred AI model
digest set                # Centralized settings menu
```

**Default AI Model:** `gemini-flash-latest`

---

## 🏗️ Architecture

```
src/
├── commands/          # 20 CLI commands (auto-registered via codegen)
│   └── index.ts       # ⚠️ Auto-generated registry — do not edit manually
├── core/
│   ├── AppController  # Application lifecycle controller
│   ├── BaseCommand    # Base class with prompt utilities, spinners, TUI helpers
│   ├── CommandLoader  # Static command loading from generated registry
│   ├── Scanner        # File scanning engine with ignore/force-include + sensitive-file guard
│   └── DependencyTracer # Import/require graph resolver (root-contained)
├── managers/
│   ├── AIManager      # Google Gemini API integration (header auth, timeouts, JSON validation)
│   ├── ConfigManager  # Configuration read/write with persistence
│   ├── GitManager     # Git operations (diff, init, remote, tag, push)
│   └── SystemManager  # System health checks & metadata caching
├── constants/         # Default configurations
├── types/             # TypeScript type definitions
└── utils/
    ├── logger         # Zero-allocation centralized logger
    ├── digest         # Shared digest writer (adaptive fences, binary guard, stats tables)
    ├── filesystem     # File system utilities
    ├── formatting     # Token estimation & ANSI-aware text formatting
    ├── hashing        # Native Bun rapidhash/crc32 helpers
    ├── table          # Zero-dependency CLI table renderer
    └── explorer       # File explorer (TreeSelect-based)
```

> 🎨 Interactive TUI components (Select, MultiSelect, Confirm, AutoComplete, TreeSelect, Editor, SpinNumber, TextPrompt, CommandPalette, ProgressBar, Notification) live in the companion package [@rilaptra/tui](https://github.com/Rilaptra/tui).

### Design Principles

- **Static Registry** — Commands are registered via `bun run codegen` (not dynamic FS scan), ensuring bundle compatibility
- **Zero-Allocation Logger** — Centralized `generateLog()` replaces all `console.*` calls for performance
- **Native Feedback** — Audio/visual build feedback using OS-native commands (no external deps)
- **Force-Include Logic** — Scanner's `forceInclude` bypasses ignore patterns for specific files/folders
- **Sensitive-File Guard** — `.env*`, keys, and credential files never enter digests unless explicitly force-included

---

## 🛠️ Development

```bash
# Install dependencies
bun install

# Generate command registry (required after adding/removing commands)
bun run codegen

# Build
bun run build

# Development mode (watch + auto-rebuild with sound feedback)
bun run dev
# or
digest autobuild

# Typecheck, format & tests (Bun native)
bun run typecheck     # bun check --no-script
bun run fmt:check     # bun fmt --check (read-only)
bun run fmt           # bun fmt (autofix)
bun test              # bun test suite
bun run check         # all of the above
```

### Adding a New Command

```bash
# Scaffold a new command
digest gen

# Then regenerate the registry
bun run codegen
```

---

## 🚀 Release

Pushing a version tag triggers the full CI/CD pipeline:

```bash
git tag v17.8.0-ai
git push origin v17.8.0-ai
```

The workflow (`.github/workflows/release.yml`) automatically:

1. 🔨 Builds the package & publishes to **NPM**
2. 🪟🐧🍎 Cross-compiles binaries for all platforms
3. 🎉 Creates a **GitHub Release** with attached binaries & auto-generated release notes

---

## 📜 Changelog

See [CHANGELOG.md](./CHANGELOG.md) for full release history.

---

## 📄 License

MIT © [Rilaptra](https://github.com/rilaptra)
