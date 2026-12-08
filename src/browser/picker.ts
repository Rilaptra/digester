import { BrowserFileListAdapter } from "../adapters/BrowserFileListAdapter.js";
import {
  type BrowserDirHandleLike,
  BrowserFSAccessAdapter,
} from "../adapters/BrowserFSAccessAdapter.js";
import type { FileSystemAdapter } from "../core/types.js";

type WindowWithPicker = typeof globalThis & {
  showDirectoryPicker?: (options?: {
    mode?: "read" | "readwrite";
  }) => Promise<BrowserDirHandleLike>;
};

function pickViaFileInput(): Promise<BrowserFileListAdapter> {
  return new Promise((resolve, reject) => {
    if (typeof document === "undefined" || !document.body) {
      reject(new Error("Directory picker requires a browser DOM."));
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.setAttribute("webkitdirectory", "");
    input.style.display = "none";

    input.addEventListener("change", () => {
      const files = input.files;
      input.remove();
      if (!files || files.length === 0) {
        reject(new Error("No directory selected."));
        return;
      }
      resolve(new BrowserFileListAdapter(files));
    });

    input.addEventListener("cancel", () => {
      input.remove();
      reject(new Error("Directory selection cancelled."));
    });

    document.body.appendChild(input);
    input.click();
  });
}

function promptWithGestureButton(): Promise<FileSystemAdapter> {
  return new Promise((resolve, reject) => {
    if (typeof document === "undefined" || !document.body) {
      reject(
        new Error(
          "User gesture required to open directory picker, and no DOM body is available.",
        ),
      );
      return;
    }
    const host = document.createElement("div");
    host.style.cssText =
      "position:fixed;bottom:20px;right:20px;z-index:2147483647;";
    const shadow = host.attachShadow({ mode: "open" });
    const btn = document.createElement("button");
    btn.textContent = "📂 Select Folder to Digest";
    btn.style.cssText =
      "padding:12px 18px;border-radius:10px;border:1px solid #38bdf8;background:#0f172a;color:#f8fafc;font:600 14px/1.2 system-ui,sans-serif;cursor:pointer;box-shadow:0 10px 28px rgba(0,0,0,0.4);";

    btn.addEventListener("click", async () => {
      host.remove();
      try {
        resolve(await pickDirectoryAdapter(false));
      } catch (err) {
        reject(err);
      }
    });

    shadow.appendChild(btn);
    document.body.appendChild(host);
  });
}

/**
 * Prompts the user to select a local folder using File System Access API,
 * falling back to `<input webkitdirectory>` or a Shadow DOM gesture button on `SecurityError`.
 */
export async function pickDirectoryAdapter(
  allowGestureOverlay = true,
): Promise<FileSystemAdapter> {
  const win = globalThis as WindowWithPicker;
  if (typeof win.showDirectoryPicker === "function") {
    try {
      const handle = await win.showDirectoryPicker({ mode: "read" });
      return new BrowserFSAccessAdapter(handle);
    } catch (err) {
      if (
        allowGestureOverlay &&
        err instanceof Error &&
        err.name === "SecurityError"
      ) {
        return promptWithGestureButton();
      }
      throw err;
    }
  }
  return pickViaFileInput();
}
