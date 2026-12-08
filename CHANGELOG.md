# Changelog

## [17.18.0-ai] - 2026-12-08

- 🌐 **Universal Web-Standard Core (`@rilaptra/digester/core`)**: Extracted zero-dependency `ScannerCore`, `DependencyTracerCore`, `DigestBuilder` (`ReadableStream<string>` / `toString` / `toBytes`), `MemoryFSAdapter`, `DEFAULT_CONFIG`, pure POSIX path helpers, and `.gitignore` parser (zero `node:*`, `Bun.*`, DOM, or CLI UI dependencies).
- 🖥️ **Browser & DevTools Console (`@rilaptra/digester/browser`)**: Added `BrowserFSAccessAdapter`, `BrowserFileListAdapter` (`<input webkitdirectory>` fallback), `GitHubFetchAdapter` (`digestGitHub`), `digestPicker` (with Shadow DOM user-gesture overlay on `SecurityError`), `digestFiles`, `digestMemory`, `copyToClipboard`, and `downloadMarkdown`, plus IIFE bundle (`dist/browser/digester.iife.js`).
- 🔌 **Node.js Fallback Launcher (`bin/digest.mjs`)**: Pure-Node entry launcher (`#!/usr/bin/env node`) that prefers Bun when installed, offers interactive auto-Bun setup or Node.js fallback (`--node` / `DIGESTER_RUNTIME=node`), and polyfills `Bun.*` APIs via `src/utils/runtime.ts` (`dist/index.node.js`).
- 🌉 **Local Bridge (`digest serve`)**: Added `BridgeServer` (`127.0.0.1`, one-time Bearer token, CORS allowlist, `GET /health`, `POST /api/scan`, `POST /api/digest`) and `serve` command.

## [17.17.0-ai] - 2026-12-08

- 📦 Upgrade dependencies: boxen 8→9, ora 9→10; replace `@biomejs/biome` & `typescript` with Bun v1.4+ native `bun check` (typecheck) and `bun fmt` (formatter); move `@types/bun` to devDependencies, drop redundant `bun-types`
- 🔐 AIManager hardening: API key moved from URL query to `x-goog-api-key` header, request timeouts, non-JSON/HTTP error handling, AI JSON response validation, single default model (`gemini-flash-latest`), dedicated `scanSecrets` for `digest check`
- 🛡️ Scanner: sensitive files (`.env*`, keys, credentials) never enter digests unless explicitly force-included; gitignore parsing handles negation & common glob forms; `listTSFiles` skips junk dirs and caps results
- ⚡ Unify digest writing into `utils/digest.ts` (adaptive fences, CRLF normalization, binary guard, shared stats tables) used by scan/src/git/trace
- 🐛 Fix trace command on Windows paths (basename), duration typing, DependencyTracer root containment via `relative()`, autobuild watcher junk filter now path-segment aware, setup dir check, update command verifies install/build exit codes
- 🧭 CLI: `digest --version`, unknown command/path now errors with hint instead of silent scan fallback; help sorted alphabetically; branding unified to Digester
- 🧹 Remove legacy `BunTUI.ts`, `p.ts`, `.npmignore`; add LICENSE, `.gitattributes` (LF normalization), bun test suite, dependabot config; codegen no longer churns timestamp
- 🚀 CI: checkout v5, setup-bun v2, gh-release v3; frozen lockfile install; tag↔package.json version gate; NPM_TOKEN presence check with clear diagnostics; npm provenance; GitHub Packages publish is best-effort

## [17.16.1-ai] - 2026-11-20

- 📦 Upgrade project dependencies including @types/bun, chalk, @types/node, and bun-types in bun.lock and package.json.
- 📖 Update README.md capability and command tables with improved formatting.
- 🛠️ Update command generation timestamp and format GitManager log statement.

## [17.16.0-ai] - 2026-11-13

- 🚀 Replace heavy external `cli-table3` dependency with a lightweight, native zero-dependency table utility (`src/utils/table.ts`) using Bun string-width for accurate ANSI/emoji alignment
- ⚡ Optimize file scanning and binary checks in `Scanner.ts` by leveraging native Bun zero-copy buffer methods (`Bun.file().bytes()`, `Bun.stripANSI`, and fast rapidhash/crc32 utilities)
- 🛠️ Refactor filesystem helpers to include robust `findProjectRoot` and `getProjectName` logic with Windows path normalizations
- 📦 Update project build configurations in `package.json` and setup scripts to properly handle Windows `digest.ps1` and `digest.bat` shims

## [17.15.1-ai] - 2026-09-06

- 📦 Update `bun.lock` and `package.json` with latest dependency versions.
- ⚡️ Upgrade `@biomejs/biome` from `2.5.2` to `2.5.12` for tooling improvements.
- ⚡️ Upgrade `bun-types` and `@types/bun` to align with recent runtime updates.
- 🛠️ Update auxiliary packages including `@types/node`, `ansi-regex`, `cli-spinners`, `get-east-asian-width`, `strip-ansi`, `undici-types`, and `yoctocolors`.

## [17.15.0-ai] - 2026-09-06

- ✨ [AI Copilot v2] Transitioned AI copilot from generating config files to direct file selection based on keywords
- 🛠️ [Scanner] Added ignore rules for `.git` and `node_modules` to prevent token waste and blind spots
- 📦 [Scanner] Implemented `digestFiles` method for one-off explicit file digestion without modifying configurations
- 🎨 [Commands] Enhanced scan interactive UI with manual file browsing, path typing, selection preview, and direct digest options
- ⚡️ [Performance] Converted scan duration metrics from strings to numerical values and optimized file writing processes

## [17.14.0-ai] - 2026-08-15

- 🚀 Integrate native TreeSelect component into the scan command for directory selection
- ✨ Add comprehensive test suite script for validating all TUI components
- 🛠️ Update prompter configuration rules and ignore lists
- 📦 Refactor test command to focus on native OS notification stress testing

## [17.13.0-ai] - 2026-08-15

- 🤖 Implement AI Copilot flow to suggest digest configurations based on keyword search
- 🛠️ Add Scanner.getCleanTree helper to generate clean relative file paths for AI analysis
- 🧠 Add AIManager.suggestDigestConfig method to query Gemini and parse structured suggestions
- 📦 Update types and configuration profiles to support tree ignore modes and digest suggestions
- 🎨 Improve string width calculation for TUI text prompts using Bun.stringWidth

## [17.12.0-ai] - 2026-08-12

- ✨ Implement `CommandPalette` component for interactive CLI navigation and filtering
- 🚀 Optimize string handling and terminal sizing using native `Bun.stringWidth` and `Bun.stripANSI`
- 🛠️ Refactor `Scanner` and `ConfigManager` to utilize high-performance native `Bun.Glob` scanning
- 📦 Replace external table-rendering library with an internal native Bun table layout renderer
- 🎨 Update `SystemManager` and TUI selection utilities for improved visual padding and alignment

## [17.11.2-ai] - 2026-08-12

- ⚡️ [Scanner] Optimize directory traversal and sorting to ensure consistent tree structure generation
- 🎨 [SystemManager] Enhance CLI table styling with vibrant colors, borders, and sorted dependency updates

## [17.11.1-ai] - 2026-08-09

- 📝 Update README.md to reflect project rebranding from Digester CLI to digester
- ✨ Add comprehensive feature capabilities list including AI auto-commit, secret scanner, and dependency tracer
- 📦 Update installation instructions for NPM and cross-platform binary downloads
- 🚀 Revise quick start guide, command tables, architecture layout, and development workflow

## [17.11.0-ai] - 2026-08-09

- 🚀 Add GitHub Packages publishing step alongside npm publish
- ⚙️ Add packages: write permissions to the release workflow
- 🔑 Configure authentication for GitHub Packages using GITHUB_TOKEN
- 🛠️ Clean up comments and formatting in release.yml

## [17.10.3-ai] - 2026-08-09

- 🛠️ Refactor commit command logic to simplify target directory handling and remove redundant interactive release workflow generation
- 📦 Upgrade Biome schema to version 2.5.2 and adjust dependency resolutions in `bun.lock`
- 🧹 Clean up `prompter.config.json` by restructuring ignored patterns and file extensions
- 📝 Update documentation and version numbers in `README.md` and `package.json`

## [17.10.2-ai] - 2026-08-09

- 🛠️ Refactor commit workflow logic and streamline error handling
- 📦 Update Biome schema configuration and dependency versions
- 🚀 Optimize execution flow for AI commit agent and target directory handling
- 📝 Update documentation and feature breakdown in README.md

## [17.10.1-ai] - 2026-08-09

- 🛠️ Refactor configuration logic and update default prompter ignore patterns
- 📦 Update Biome schema and lockfile dependencies for improved stability
- 🚀 Optimize AI commit agent script execution flow and target handling
- 🎨 Refresh documentation and feature breakdown in README.md

## [17.10.0-ai] - 2026-08-09

- ✨ Add interactive configuration editor in `src/commands/config.ts` with autocomplete support and custom path management
- 🔓 Implement `forceInclude` logic in `Scanner` to allow bypassing ignored patterns and extensions for specific files or folders
- 🛠️ Update `BaseCommand` with a robust `promptAutoComplete` method utilizing fuzzy and prefix matching
- 📦 Upgrade Biome schema to `2.5.2` and update project dependency versions in `bun.lock`
- 🎨 Refresh documentation, feature tables, and configuration guidelines in `README.md`

## [17.9.0-ai] - 2026-08-09

- ✨ Add interactive configuration editor in `src/commands/config.ts` with autocomplete support and custom path management
- 🔓 Implement `forceInclude` logic in `Scanner` to allow bypassing ignored patterns and extensions for specific files or folders
- 🛠️ Update `BaseCommand` with a robust `promptAutoComplete` method utilizing fuzzy and prefix matching
- 📦 Upgrade Biome schema to `2.5.2` and update project dependency versions in `bun.lock`
- 🎨 Refresh documentation, feature tables, and configuration guidelines in `README.md`

## [17.8.0-ai] - 2026-08-09

- ✨ Add interactive configuration editor in `src/commands/config.ts` with autocomplete support
- 🔓 Implement `forceInclude` logic in `Scanner` to allow bypassing ignored patterns/extensions for specific files or folders
- 🛠️ Update `BaseCommand` with a robust `promptAutoComplete` method utilizing fuzzy and prefix matching
- 📦 Upgrade Biome schema to `2.5.2` and update project dependency versions in `bun.lock`
- 🎨 Refresh documentation and feature tables in `README.md`

## [17.7.3-ai] - 2026-07-20

- ⚙️ Update build timestamp in src/commands/index.ts to reflect current runtime
- 📦 Increment internal version string to 17.7.5-ai in src/index.ts

### [2026-07-20]

- 🏷️ Revert package.json version to 17.7.2-ai to maintain release consistency
- ⚙️ Update generated timestamp in src/commands/index.ts

### [2026-07-20]

- 🧹 Revert accidental version increment to maintain consistency with previous release cycle.

### [2026-07-20]

- 🕒 Update generation timestamp in src/commands/index.ts to reflect the most recent build sequence.

### [2026-07-20]

- ⚙️ Updated command index metadata timestamp to reflect latest generation.

## [17.7.4-ai] - 2026-07-20

- 🏷️ Bump package version from 17.7.2-ai to 17.7.3-ai
- 🧹 Clean up description formatting in package.json
- ⚡️ Refresh generation timestamp in src/commands/index.ts to reflect current build state

### [2026-07-20]

- 🕒 Update command file generation timestamp to 2026-07-20.

## [17.7.2-ai] - 2026-07-20

- ⚙️ Added `.github/workflows/release.yml` to automate binary compilation for Windows, Linux, and macOS.
- 🚀 Integrated cross-platform build steps using `bun build --compile`.
- 📦 Configured GitHub Release automation with `softprops/action-gh-release` to attach binaries automatically upon tagging.
- 🔒 Implemented secure NPM authentication within the CI/CD pipeline using repository secrets.
- 🧹 Updated `.gitignore` and `.npmignore` to ensure clean artifact management and proper distribution packaging.

## [17.7.1-ai] - 2026-02-16

- ✨ Refactored token estimation in `formatting.ts`.
- Adjusted the token calculation formula from dividing by 2 to dividing by 2.853283767038414. This change improves the accuracy of token estimations, aligning it with the actual token consumption rate of the underlying model.
- 📝 Updated the generated timestamp in `index.ts` to reflect the current date.

## [17.7.0-ai] - 2026-01-23

- ✨ Updated Biome configuration to include more files for formatting and linting.
- 📝 Improved the trace command output for better readability and clarity.
- 🛠️ Fixed minor inconsistencies in code formatting and imports across various files.
- 🐛 Corrected a potential issue in the trace command where ANSI escape codes were not being stripped correctly.
- 🎨 Enhanced the user experience in the set-key command with clearer prompts.
- ⚡️ Optimized the dependency tracer to handle file paths more efficiently.

## [17.6.0-ai] - 2026-01-23

- ✨ Implement a TreeSelect component for interactive file exploration.
- 🚀 Added a new test case (TEST 10) to demonstrate the TreeSelect functionality.
- 🛠️ Refactored the file explorer logic to utilize the new TreeSelect component.
- ⚙️ Improved the editor component with resize handling and history features.
- 📝 Updated the utils/index.ts to export the TreeSelect component.
- ⚡️ Added support for navigating the file system using arrow keys and Vim-style keybindings (HJKL).
- 🧹 Removed the old file explorer code from explorer.ts.

## [17.5.1-ai] - 2026-01-22

- ✨ Updated generated timestamp in `README.md` and `src/commands/index.ts`.
- ⚙️ This change reflects a recent build process update where the timestamp generation logic was adjusted, resulting in a slightly newer timestamp.

## [17.5.0-ai] - 2026-01-22

- ✨ Enhanced system health checks with background audits and notifications.
- 🚀 Implemented automatic dependency update checks for Digester CLI, Bun runtime, and project dependencies.
- 🛠️ Refactored ConfigManager, GitManager, and SystemManager for improved modularity and maintainability.
- ⚡ Optimized Git diff generation for AI analysis by reducing context lines.
- 📝 Added detailed logging and error handling throughout the system.
- 📦 Updated dependencies and configurations for enhanced performance and security.
- ⚙️ Introduced a persistence layer for caching system metadata to reduce API calls.
- 📖 Improved documentation and comments for better code understanding.

## [17.4.2-ai] - 2026-01-16

- ✨ Corrected the location where the npm token is saved in the release workflow. The token is now saved to `.npmrc` in the root of the project instead of the user's home directory, ensuring it's included in the release artifacts.
- 📝 Updated the timestamp in `src/commands/index.ts` to reflect the latest code generation time. This is a minor update to keep the generated file metadata current.

## [17.4.1-ai] - 2026-01-16

- ✨ Added NPM authentication step to the release workflow.
- This change introduces an authentication step using the `NPM_TOKEN` secret before publishing to NPM.
- This ensures secure publishing of packages to the NPM registry.
- 📝 Updated timestamp in src/commands/index.ts to reflect the latest generation time.

## [17.4.0-ai] - 2026-01-16

- ✨ Refactored the npm publishing workflow in `.github/workflows/release.yml`.
- 🛠️ Consolidated the build and publish steps for npm, improving clarity and reducing redundancy.
- 🚀 Introduced a dedicated 'Build for NPM' step to prepare the package before publishing.
- 📦 Now publishing to npm _before_ building the full distribution, ensuring a clean publish.
- 📝 Updated the timestamp in `src/commands/index.ts` to reflect the latest code generation time.

## [17.3.1-ai] - 2026-01-16

- ✨ Updated build process to utilize `bun run build` for faster and more efficient builds.
- 📝 Updated timestamp in `src/commands/index.ts` to reflect the latest build generation time.

## [17.3.0-ai] - 2026-01-16

- ✨ Introduce automated npm release workflow.
- 🚀 Added a new workflow step to automatically publish the package to npm upon tag creation.
- 🔐 Implemented npm login using `actions/setup-node` and `NODE_AUTH_TOKEN`.
- 🔑 The `npm publish` command is now executed with the npm token stored as a secret.
- 📝 Updated the timestamp in `src/commands/index.ts` to reflect the latest code generation time.

## [17.2.1-ai] - 2026-01-16

- ✨ Updated the author name in README.md from to '(Rilaptra)'.
- 📦 Renamed the npm package from `@erzy/digester` to `@rilaptra/digester` in `package.json` to reflect the author's preferred handle.
- ⚙️ Updated the generated timestamp in `src/commands/index.ts` to reflect the latest code generation time.

## [17.2.0-ai] - 2026-01-16

- ✨ Updated package name to `@rilaptra/digester` for proper scoping.
- 📦 Added `files` array to `package.json` to specify which files to include in the published package (only `dist`).
- ⚙️ Modified `module`, `main`, and `types` entries in `package.json` to point to the `dist` directory after build.
- 📝 Updated build scripts to output to `dist` directory.
- 🏷️ Added `publishConfig` to `package.json` to set access to `public`.
- 🧹 Added necessary files and directories to `.npmignore` to prevent unwanted files from being published.
- 📜 Updated timestamp in `src/commands/index.ts` to reflect the latest changes.

## [17.1.0-ai] - 2026-01-16

- ✨ Introduce the `ansi` command for generating ANSI gradient art.
- Supports text input or reading from a file.
- Customizable start and end colors.
- Configurable output filename.
- Interactive prompts for ease of use.
- Includes color parsing and gradient calculation logic.
- Uses Bun's color library for ANSI code generation.
- Handles empty lines and ensures proper formatting.

## [17.0.0-ai] - 2026-01-16

- ✨ Renamed the CLI from `prompter` to `digester` for better clarity and branding.
- 📝 Updated the README with a new logo, description, and overview of the tool's capabilities.
- 🛠️ Modified the `package.json` to reflect the name change, add versioning, description, repository details, keywords, author information, and license.
- ⚙️ Updated the `bin` section in `package.json` to include both `digest` and `prompter` aliases for backward compatibility.
- 📖 Revised the documentation to reflect the new name and features, including installation instructions, usage examples, and configuration options.
- 🚀 Improved the overall developer experience with a more polished and informative README.

## [16.9.0-ai] - 2026-01-16

- ✨ Implemented recursive file system navigation for the 'cd' command.
- Users can now tab-complete directory paths, providing a more intuitive experience.
- The autocomplete functionality now dynamically suggests files and folders based on the current path.
- ⚙️ Added a context-aware config setter demo.
- The 'set' command now provides suggestions based on the previous words entered.
- A mock config schema is used to demonstrate the dynamic suggestion functionality.
- 🛠️ Refactored autocomplete component for better flexibility and maintainability.
- Introduced `AutoCompleteSuggester` type for dynamic suggestion functions.
- Added `separator` and `initialValue` options to the `AutoComplete` component.
- 🧹 Improved code clarity and removed unnecessary comments.
- 🐛 Fixed a bug where the autocomplete suggestions were not being filtered correctly.

## [16.8.1-ai] - 2026-01-16

- ✨ Improved the commit workflow by adding commas to prompts for better readability.
- 🚀 Added functionality to update the README file with the new version number and command list after a release.
- 🛠️ Enhanced error handling and messaging in various parts of the commit process.
- 📝 Updated the generated timestamp in index.ts to reflect the latest changes.
- ⚙️ Refactored code for better consistency and maintainability.

## [16.8.0-ai] - 2026-01-16

- ✨ Added audio and visual feedback to the autobuild command for a better developer experience.
- 📝 Updated the README.md file to include a version badge and automatically generated commands table.
- 🛠️ Implemented a mechanism to update the version badge in the README.md file.
- ⚡️ Automated the generation of the commands table in the README.md file by scanning the `src/commands` directory.
- ⚙️ Added utility functions for setting the terminal title and playing system sounds.
- 🧹 Refactored code for better readability and maintainability.

## [16.7.0-ai] - 2026-01-16

- ✨ Implement auto-build command for automatic recompilation on file changes.
- 🛠️ Refactor commands to use a consistent prompt interface with TUI components.
- ⚡️ Add interactive tests for TUI components (Select, MultiSelect, Confirm, Editor, SpinNumber).
- 📝 Update commands to use the new prompt utilities for a more consistent user experience.
- 🧹 Clean up and refactor various utility functions for improved readability and maintainability.
- 🐛 Fix minor issues in existing commands related to prompt handling and error messages.

## [16.6.0-ai] - 2026-01-16

- ✨ Added interactive TUI elements for enhanced user experience.
- 📝 Implemented a `Confirm` class for boolean prompts, allowing users to confirm actions.
- ⌨️ Introduced a `TextPrompt` class for text input with validation and password support.
- 🔍 Integrated an `AutoComplete` class for providing suggestions during input, improving usability.
- ⚙️ Refactored `src/utils/index.ts` to export the new TUI components.
- 📜 Added example usage of the new components in `src/commands/test.ts` to demonstrate their functionality.

## [16.5.0-ai] - 2026-01-15

- ✨ Implemented a stress test for TUI Pagination & Grid system to evaluate performance with large datasets.
- 📝 Updated the `test.ts` command to include tests for vertical pagination (100 items, 7 visible), grid pagination (60 items, 4 columns, 5 rows), and a new multi-select grid feature.
- 📦 Added a new `MultiSelect` component for selecting multiple options in a grid layout with pagination.
- ⚙️ Introduced dynamic column width calculation for better grid alignment.
- 🎨 Improved visual presentation with icons, colors, and clear indicators.
- ⚡️ Added scrollbar indicators for pagination.
- 🧹 Refactored code for better readability and maintainability.
- 🐛 Fixed potential issues with empty slots in grid rendering.

## [16.4.0-ai] - 2026-01-15

- ✨ Introduced a new `Select` component for interactive menu creation.
- 📝 Added builder methods (`title`, `columns`, `add`, `separator`) for configuring the `Select` component.
- 🚀 Implemented a runner engine (`run`) to handle user input and selection.
- 🎨 Enhanced rendering with icons, colors, and descriptions for improved visual clarity.
- 🛠️ Added support for grid layouts with configurable column counts.
- ⚙️ Implemented disabled states for options with visual indicators.
- 🐛 Fixed logic for icon display, prioritizing user-defined icons over disabled indicators.
- 📦 Exported the `Select` component from `src/utils/index.ts` for easy access.

## [16.3.0-ai] - 2026-01-15

- ✨ Introduce `smartOpenFolder` function for improved folder opening experience.
- 🍎🐧 On macOS and Linux, the function utilizes the standard `open` or `xdg-open` commands.
- 🪟 On Windows, the function now intelligently checks if the folder is already open.
- If open, it brings the existing window to the front.
- If not open, it opens a new instance of the folder.
- 🛠️ This enhancement provides a smoother user experience by avoiding redundant folder openings on Windows.
- 📝 Added logging to warn if the path to open does not exist.

## [16.2.1-ai] - 2026-01-15

- ✨ Refactor: Updated prompts to use `promptSelectV2` for consistent column handling.
- 📝 Refactor: Enhanced error messages during release workflow creation for better clarity.
- 🧹 Refactor: Removed deprecated `promptSelect` function and associated code.
- ⚙️ Refactor: Updated date in the generated file header.
- ⚡️ Refactor: Minor code cleanup and consistency improvements across files.

## [16.2.0-ai] - 2026-01-15

- ✨ Add `hard-restart` command to force a complete rebuild and restart of the CLI.
- 🛠️ Improve the `open` command to support opening in VS Code, Explorer, or the system default editor.
- 📝 Enhance the `scan` command with improved prompts and output formatting.
- 🔑 Add interactive prompt for Google Gemini API key in `set-key` command.
- ⚙️ Implement a `set` command to manage global settings like AI models and API keys, providing a centralized configuration menu.
- 🎨 Refactor command prompts to use `promptSelectV2` for consistent styling and behavior.

## [16.1.0-ai] - 2026-01-14

- ✨ Added a `gen` command to scaffold new commands and managers quickly.
- 📝 Implemented a `update` command for self-updating Digester to the latest version via Git.
- 🛠️ Refactored the command registry generation script for improved reliability and clarity.
- ⚙️ Enhanced the command generation process with better naming conventions and file structure.
- 📦 Updated dependencies and build process for improved performance and stability.

## [16.0.0-ai] - 2026-01-14

- ✨ Added `git` command to clone, scan, and digest remote Git repositories.
- 🚀 Implemented shallow cloning for faster repository processing.
- 🛠️ Added dependency tracing functionality with the `trace` command.
- 📝 Improved error handling and cleanup procedures for temporary directories.
- 📦 Refactored file explorer and dependency tracer for better usability.
- ⚙️ Enhanced path resolution and security checks to prevent accidental access to sensitive files.
- 🐛 Fixed potential issues with resolving .js files when source is .ts.

## [15.4.0-ai] - 2026-01-14

- ✨ Introduced `promptSelectV2` for interactive grid-based selection menus.
- 📝 Added support for configurable column layouts (1, 2, or 3 columns) in `promptSelectV2`.
- 🎮 Implemented a demo command (`test`) showcasing the grid menu with TypeScript, JavaScript, Rust, Go, Python, C++, Zig, and Odin options.
- ⚡️ Enhanced navigation within the grid using arrow keys.
- 🛠️ Improved rendering logic for the grid menu, including clearing previous lines and handling cursor visibility.
- 🧹 Refactored logger context styling for better readability.

## [15.3.0-ai] - 2026-01-11

- ✨ Introduce a new `check` command to scan staged changes for potential secret leaks.
- 🚀 Implement a secret check during the commit process to warn users before committing sensitive data.
- 🛠️ Integrate with an AI manager to analyze diffs and identify potential secrets.
- 📝 Add a `SecretCheckResult` interface to define the structure of the secret check result.
- ⚙️ Enhance the commit process to prompt users for confirmation if secrets are detected, preventing accidental commits of sensitive information.

## [15.2.0-ai] - 2026-01-11

- ✨ Introduce pre-push scripts to run checks/builds before pushing.
- 🚀 Added functionality to load and execute pre-push scripts defined in the project's configuration.
- 📝 If no scripts are configured, the user is prompted to select scripts or TypeScript files to run.
- ⚙️ Implemented retry logic for failed scripts, allowing the user to retry, continue, or abort the process.
- 📦 Added `prePushScripts` to the project configuration (defaults to an empty array).
- 🛠️ Added helper functions to list available scripts from `package.json` and TypeScript files in common directories.

## [15.1.0-ai] - 2026-01-11

- ✨ Introduce the `source` command (aliases: `src`, `srccode`, `self`) to scan and digest the tool's own source code.
- 🛠️ Implemented source code scanning logic using `Scanner` and `ConfigManager`.
- 📝 Added functionality to generate a detailed report including file statistics, token estimates, and skipped files.
- 📦 Implemented the ability to write the digest report to a markdown file in the `out` directory.
- ⚡️ Improved error handling and user feedback with informative messages and spinners.
- ⚙️ Added support for resolving paths and handling invalid paths gracefully.
- 📖 Enhanced report display with a CLI table and distribution of file extensions.

## [15.0.0-ai] - 2026-01-10

- ✨ Introducing interactive workflow selection for release generation!
- 🚀 Added support for cross-platform binary builds (Windows, Linux, macOS) using Bun.
- 🛠️ Refactored release workflow to allow choosing between a standard source code release and a binary build release.
- 📝 Updated release workflow file name and description for clarity.

## [14.8.0-ai] - 2026-01-10

- ✨ Enhanced the file tree command with more detailed file type icons and colors.
- 🛠️ Added a folder summary displaying the number of files and top file extensions within each directory (up to 5 extensions).
- 🎨 Improved color consistency and added support for more languages and file types (e.g., Rust, PowerShell, WASM, TOML).
- 📦 Added support for archive file types (tar, gz).
- 📝 Updated documentation and added specialized icons for Civil Engineering/Technical files (DWG, DXF, XLSX, CSV).

## [14.7.0-ai] - 2026-01-10

- ✨ Add `tree` command to display project structure with smart folder icons and media support.
- Displays a visual tree of the project directory.
- Uses icons for different folder types (src, core, utils, etc.).
- Highlights files with appropriate icons and colors based on their extensions.
- Supports limiting the depth of the tree.
- Includes auto-depth detection and prompting for depth input.
- Ignores files and folders based on configuration.
- Includes a build step before commit to ensure the latest version is committed.

## [14.6.0-ai] - 2026-01-10

- ✨ **Feature**: Improved changelog formatting to support multiline entries with bullet points. Updated AI prompt to allow more flexible changelog formats and provide clearer instructions.

## [14.5.0-ai] - 2026-01-10

- ✨ **Feature**: Enhanced project name detection from git config and improved scan output with relative paths and project names.

## [14.4.0-ai] - 2026-01-10

- ✨ **Feature**: Enhanced the scan command to include interactive mode selection and support for scanning multiple target paths simultaneously.
  ⚡️ **Performance**: Optimized Git diff generation by enabling zero context lines (`-U0`) and filtering metadata, significantly reducing token consumption for AI analysis.

## [14.3.1-ai] - 2026-01-09

- ⚙️ **Refactor**: Load system version dynamically from `package.json` instead of using a hardcoded constant in system defaults.

### [2026-01-09]

- 📖 **Docs**: Updated documentation to recommend `gemini-flash-latest` model.

## [14.3.0-ai] - 2026-01-09

- ✨ **Enhancement**: Transitioned from dynamic command discovery (file system scanning) to static command loading via an auto-generated registry, significantly improving build compatibility and application reliability when bundled.

## [14.2.0-ai] - 2026-01-09

- ✨ **Enhancement**: Massively improved the `digest commit` command to include automatic checks for Git initialization and remote configuration, offering interactive setup and generating a GitHub Release workflow if needed. Introduced interactive push strategies (direct push or new PR branch creation).

## [14.1.0-ai] - 2026-01-09

- ✨ **Enhancement**: Added support for running the auto-commit process against the current working directory using the `commit this` command, improving flexibility.

## [14.0.0-ai] - 2026-01-09

- 🛠️ **Refactor**: Completed architectural migration, implementing a centralized, zero-allocation logger for improved performance, integrating Biome for unified code quality, and updating documentation.

## [13.0.0-ai] - 2026-01-09

- 🚀 **Major Logging Overhaul**: Implemented `generateLog` with zero-allocation patterns and aesthetic terminal formatting.
- 🛠️ **Refactored Architecture**: Migrated all console calls to the new centralized logger for better DX.
- ⚡ **Performance Optimization**: Optimized for low-end hardware (3GB-8GB RAM).
- 📜 **Changelog Prepending**: AI now automatically prepends updates to the top of `CHANGELOG.md`.
- 📖 **Documentation Revamp**: Completely redesigned `README.md` with new command references and performance badges.
- 🔧 **New Commands**: Added `config` and `open` commands for better workflow integration.
- 🏷️ **Version Sync**: Synchronized version across `package.json` and `Defaults.ts`.

## [12.0.0-ai] - 2026-01-09

- ✨ **AI Operations Launch**: Added `commit`, `set-key`, and `set-model`.
- ✍️ **Auto-Commit**: Integrated Gemini API for automated conventional commit messages.
- 📈 **Auto-Versioning**: Automatic bumping of package versions based on diff analysis.
- 🚀 **Auto-Push**: Seamless integration of Committing, Tagging, and Pushing.
- 🧹 **Changelog Maintenance**: Initial implementation of automated `CHANGELOG.md` updates.
- 🛡️ **Improved Scanning**: Enhanced `.gitignore` support and default ignore patterns.
