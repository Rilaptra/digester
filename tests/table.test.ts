import { describe, expect, test } from "bun:test";
import { visibleWidth } from "../src/utils/formatting.js";
import { Table } from "../src/utils/table.js";

describe("Table", () => {
  test("renders borders and rows", () => {
    const table = new Table({ head: ["Command", "Value"] });
    table.push(["alpha", 1], ["bb", "22"]);

    const out = table.toString();
    const lines = out.split("\n");

    expect(lines.length).toBe(6); // top + header + mid + 2 rows + bottom
    expect(out).toContain("alpha");
    expect(out).toContain("Command");
    expect(lines[0].startsWith("┌")).toBe(true);
    expect(lines.at(-1)?.startsWith("└")).toBe(true);
  });

  test("all lines share the same visual width (ANSI-safe)", () => {
    const red = "\x1b[31mxyz\x1b[0m";
    const table = new Table({ head: ["A", "B"] });
    table.push([red, "longer-value"], ["x", "y"]);

    const widths = table
      .toString()
      .split("\n")
      .map((l) => visibleWidth(l));
    expect(new Set(widths).size).toBe(1);
  });

  test("empty table renders empty string", () => {
    expect(new Table().toString()).toBe("");
  });
});
