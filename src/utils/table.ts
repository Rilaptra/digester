import { visibleWidth } from "./formatting.js";

export interface TableOptions {
  head?: string[];
  colWidths?: number[];
  style?: { head?: string[]; border?: string[] };
}

/**
 * ⚡ Native Bun Table Formatter
 * Zero external dependencies (replaces cli-table3).
 * Uses Bun.stringWidth() for SIMD visual alignment with ANSI, Unicode, and Emoji.
 */
export class Table {
  private head: string[];
  private colWidths?: number[];
  private rows: (string | number)[][];

  constructor(options: TableOptions = {}) {
    this.head = options.head || [];
    this.colWidths = options.colWidths;
    this.rows = [];
  }

  push(...rows: (string | number)[][]): number {
    this.rows.push(...rows);
    return this.rows.length;
  }

  toString(): string {
    const cols = Math.max(
      this.head.length,
      ...this.rows.map((r) => r.length),
      0,
    );
    if (cols === 0) return "";

    const widths: number[] = [];
    for (let c = 0; c < cols; c++) {
      let maxW = this.head[c] ? visibleWidth(String(this.head[c])) : 0;
      for (const row of this.rows) {
        if (row[c] !== undefined) {
          maxW = Math.max(maxW, visibleWidth(String(row[c])));
        }
      }
      const explicit = this.colWidths?.[c];
      widths.push(explicit ? Math.max(explicit - 2, maxW) : maxW);
    }

    const pad = (text: string, width: number) => {
      const vLen = visibleWidth(text);
      const diff = width - vLen;
      return diff > 0 ? text + " ".repeat(diff) : text;
    };

    const top = `┌${widths.map((w) => "─".repeat(w + 2)).join("┬")}┐`;
    const mid = `├${widths.map((w) => "─".repeat(w + 2)).join("┼")}┤`;
    const bot = `└${widths.map((w) => "─".repeat(w + 2)).join("┴")}┘`;

    const lines: string[] = [];
    lines.push(top);

    if (this.head.length > 0) {
      const hRow = `│${this.head
        .map((h, i) => ` ${pad(String(h), widths[i])} `)
        .join("│")}│`;
      lines.push(hRow);
      lines.push(mid);
    }

    for (const row of this.rows) {
      const rStr = `│${widths
        .map(
          (w, c) => ` ${pad(row[c] !== undefined ? String(row[c]) : "", w)} `,
        )
        .join("│")}│`;
      lines.push(rStr);
    }

    lines.push(bot);
    return lines.join("\n");
  }
}

export default Table;
