# rdigest (`@rilaptra/digester`)

![Version](https://img.shields.io/badge/Version-17.18.0--ai-blue?style=for-the-badge)

> High-performance codebase context generator for AI workflows (**Rilaptra Dev Suite**). Built with [Bun](https://bun.sh) ⚡

[![npm version](https://img.shields.io/npm/v/@rilaptra/digester.svg)](https://www.npmjs.com/package/@rilaptra/digester)
[![license](https://img.shields.io/npm/l/@rilaptra/digester)](https://github.com/rilaptra/digester/blob/main/LICENSE)

> **Rilaptra Dev Suite:** `rdigest` focuses purely on codebase context packing, dependency tracing, and local/browser digesting. For git auto-commit, secret scanning, changelog generation, SemVer tagging, and releases, use **`rship`**. For atomic patching and surgical MCP exploration, use **`rpatch`**.

---

## ✨ Features

| Category                 | Capabilities                                                                                  |
| ------------------------ | --------------------------------------------------------------------------------------------- |
| 📂 **Code Scanner**      | Digest & analyze codebases with token estimation, file statistics & extension distribution    |
| 🤖 **AI Copilot Select** | Optional Gemini-powered file selection for targeted digests without modifying config          |
| 🔗 **Dependency Tracer** | Resolve and visualize JS/TS file import/require dependency graphs (root-contained)            |
| 🌳 **Project Tree**      | Clean file tree with smart folder icons, colors, and folder summaries                         |
| 🛡️ **Sensitive Guard**   | Automatically blocks `.env*`, keys, certificates, and credential files from entering digests  |
| 🌐 **Universal Core**    | Zero-dependency Web-standard engine (`@rilaptra/digester/core`) for Bun, Node, Deno & Browser |
| 🌉 **Local Bridge**      | Local `127.0.0.1` HTTP bridge (`rdigest serve`) with one-time Bearer token auth               |
| 📦 **Cross-Platform**    | Pre-compiled binaries for Windows, Linux, and macOS (ARM + Intel)                             |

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
sudo mv digester-linux-x64 /usr/local/bin/rdigest
```

---

## 🚀 Quick Start

```bash
# 1. Scan & digest the current project
rdigest scan

# 2. Visualize project structure
rdigest tree

# 3. Trace JS/TS dependency graph from an entry point
rdigest trace src/index.ts

# 4. Generate or edit rdigest.config.json interactively
rdigest config

# 5. (Optional) Configure Gemini API key & model for AI Copilot selection
rdigest set-key
rdigest set-model
```

> **CLI Alias:** The primary command is `rdigest`, with `digest` kept as a backward-compatible alias.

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

### Local Bridge (`rdigest serve`)

Expose local scanning/digesting to a browser UI or DevTools over `127.0.0.1` with one-time Bearer token auth:

```bash
rdigest serve --port 4789 --origin http://localhost:3000
```

---

## 🎮 Commands Reference

| Command     | Alias                         | Description                                              |
| ----------- | ----------------------------- | -------------------------------------------------------- |
| `config`    | `init`                        | Generate or interactively edit `rdigest.config.json`     |
| `help`      | `h`, `-h`, `--help`           | Show help                                                |
| `scan`      | `.`, `run`                    | Scan and digest codebase (AI Copilot: direct file pick)  |
| `serve`     | —                             | Run local `127.0.0.1` HTTP bridge for browser/UI clients |
| `set`       | `config-set`, `settings`, `s` | Manage global settings (model, API key, etc.)            |
| `set-key`   | `auth`                        | Set Google Gemini API key                                |
| `set-model` | `model`                       | Set AI model                                             |
| `setup`     | —                             | Install `rdigest` shim to system PATH (Windows only)     |
| `trace`     | `deps`, `graph`               | Trace and visualize JS/TS file dependency graph          |
| `tree`      | `t`                           | Display project structure with smart icons & colors      |
| `update`    | `upgrade`, `self-update`      | Self-update via Git                                      |

> Commands overlapping with `rship` (`commit`, `check`, `git`, `prePushScripts`) and unrelated utilities (`ansi`, `autobuild`, `gen`, `hard-restart`, `open`, `src`, `test`) were removed to keep `rdigest` focused.

---

## ⚙️ Configuration

`rdigest` stores global AI auth configuration in `bin/auth.config.json` (API key & model) and per-project settings in **`rdigest.config.json`** (automatically falling back to legacy `prompter.config.json` when present).

```bash
# Interactive config editor (writes rdigest.config.json)
rdigest config

# Generate default config directly
rdigest config --default

# Quick AI setup (optional)
rdigest set-key            # Interactive prompt for Gemini API key
rdigest set-model          # Choose your preferred AI model
rdigest set                # Centralized settings menu
```

**Default AI Model:** `gemini-flash-latest`

---

## 🛠️ Development

```bash
# Install dependencies
bun install

# Generate command registry (required after adding/removing commands)
bun run codegen

# Build
bun run build

# Typecheck, format & tests (Bun native)
bun run typecheck     # bun check --no-script
bun run fmt:check     # bun fmt --check (read-only)
bun run fmt           # bun fmt (autofix)
bun test              # bun test suite
bun run check         # all of the above
```

---

## 📜 Changelog

See [CHANGELOG.md](./CHANGELOG.md) for full release history.

---

## 📄 License

MIT © [Rilaptra](https://github.com/rilaptra)
