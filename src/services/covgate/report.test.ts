import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { CovgateError } from "./errors.js";
import { parseReport } from "./report.js";

describe("parseReport", () => {
  it("should read the line counts of every record", () => {
    const text = [
      "TN:",
      "SF:src/main.ts",
      "FNF:3",
      "FNH:2",
      "DA:1,1",
      "DA:2,0",
      "LF:2",
      "LH:1",
      "BRF:5",
      "BRH:4",
      "end_of_record",
      "TN:",
      "SF:src/rules/plugin.ts",
      "LF:10",
      "LH:10",
      "end_of_record",
      "",
    ].join("\n");
    expect(parseReport(text)).toEqual([
      { path: "src/main.ts", covered: 1, total: 2 },
      { path: "src/rules/plugin.ts", covered: 10, total: 10 },
    ]);
  });

  it("should make absolute paths relative to the working directory", () => {
    const path = resolve("src/main.ts");
    const text = `SF:${path}\nLF:2\nLH:1\nend_of_record\n`;
    expect(parseReport(text)).toEqual([
      { path: "src/main.ts", covered: 1, total: 2 },
    ]);
  });

  it("should return no files for an empty report", () => {
    expect(parseReport("")).toEqual([]);
  });

  it.each(["LF:2", "LH:1", "LF:2\nLH:some"])("should reject %j", (counts) => {
    const text = `SF:src/main.ts\n${counts}\nend_of_record\n`;
    expect(() => parseReport(text)).toThrow(CovgateError);
  });
});
