/** Browser clipboard and file-download helpers. */

function showFloatingActionButton(
  label: string,
  onClick: () => Promise<void> | void,
): void {
  if (typeof document === "undefined" || !document.body) return;
  const host = document.createElement("div");
  host.style.cssText =
    "position:fixed;bottom:20px;right:20px;z-index:2147483647;";
  const shadow = host.attachShadow({ mode: "open" });
  const btn = document.createElement("button");
  btn.textContent = label;
  btn.style.cssText =
    "padding:10px 16px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#f8fafc;font:600 13px/1.2 system-ui,sans-serif;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,0.35);";
  btn.addEventListener("click", async () => {
    host.remove();
    await onClick();
  });
  shadow.appendChild(btn);
  document.body.appendChild(host);
}

/** Copies markdown to clipboard; falls back to a floating copy button if document lacks focus. */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      showFloatingActionButton("📋 Copy Digest", async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          // Ignore if clipboard remains blocked
        }
      });
      return false;
    }
  }
  return false;
}

/** Triggers a browser `.md` file download via Blob URL. */
export function downloadMarkdown(
  markdown: string,
  fileName = "digest.md",
): void {
  if (typeof document === "undefined" || typeof URL === "undefined") return;
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
