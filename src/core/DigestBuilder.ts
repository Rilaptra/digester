import {
  BINARY_SNIFF_BYTES,
  formatFileSection,
  isBinaryHead,
} from "./formatting.js";
import type { DigestStreamOptions } from "./types.js";

/** Pure Web-standard streaming digest generator. */
export const DigestBuilder = {
  stream(options: DigestStreamOptions): ReadableStream<string> {
    const { fs, files, header, onProgress } = options;
    const concurrency = options.concurrency ?? 32;
    const decoder = new TextDecoder("utf-8", { fatal: false });

    return new ReadableStream<string>({
      async start(controller) {
        try {
          if (header) controller.enqueue(header);

          let done = 0;
          for (let i = 0; i < files.length; i += concurrency) {
            const chunk = files.slice(i, i + concurrency);
            const sections = await Promise.all(
              chunk.map(async (f) => {
                const target = f.relPath || f.path;
                try {
                  const head = await fs.readBytes(
                    target,
                    0,
                    BINARY_SNIFF_BYTES,
                  );
                  if (isBinaryHead(head)) {
                    return `\n// --- ${f.relPath} (Skipped: binary file) ---\n`;
                  }
                  const text = fs.readText
                    ? await fs.readText(target)
                    : decoder.decode(await fs.readBytes(target));
                  return formatFileSection(f.relPath, f.ext, text);
                } catch {
                  return `\n// --- ${f.relPath} (Error Reading File) ---\n`;
                }
              }),
            );

            for (const section of sections) {
              controller.enqueue(section);
            }

            done += chunk.length;
            onProgress?.(done, files.length, chunk[chunk.length - 1]?.relPath);
          }

          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });
  },

  async toString(options: DigestStreamOptions): Promise<string> {
    const reader = DigestBuilder.stream(options).getReader();
    const chunks: string[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
    }
    return chunks.join("");
  },

  async toBytes(options: DigestStreamOptions): Promise<Uint8Array> {
    const text = await DigestBuilder.toString(options);
    return new TextEncoder().encode(text);
  },
};
