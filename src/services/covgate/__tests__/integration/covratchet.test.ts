import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runCovgate } from "../../covgate.js";
import { runCovratchet } from "../../covratchet.js";
import { trackFiles, writeFiles } from "./repository.js";

const START_DIR = process.cwd();

function savedMinimum(folder: string): string | undefined {
  const path = join(folder, ".covgate");
  return existsSync(path) ? readFileSync(path, "utf8") : undefined;
}

describe("runCovratchet", () => {
  let repo: string;

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), "covratchet-"));
    process.chdir(repo);
    vi.spyOn(process.stdout, "write").mockReturnValue(true);
  });

  afterEach(() => {
    process.chdir(START_DIR);
    rmSync(repo, { recursive: true, force: true });
  });

  it.each([
    ["create a file above the minimum", 95, undefined, "95\n"],
    ["create no file at the minimum", 80, undefined, undefined],
    ["create no file below the minimum", 79, undefined, undefined],
    ["raise a lower file", 95, "90\n", "95\n"],
    ["keep an equal file", 95, "95\n", "95\n"],
    ["keep a higher file", 90, "95\n", "95\n"],
    ["keep an invalid file", 95, "70\n", "70\n"],
  ])("should %s", (_, percent, before, after) => {
    const covgate: Record<string, string> =
      before === undefined ? {} : { "a/.covgate": before };
    trackFiles({ "a/a.ts": percent }, covgate);
    runCovratchet();
    expect(savedMinimum("a")).toBe(after);
  });

  it.each([
    { coverage_exempt: { a: "generated code" } },
    { coverage_below_min: ["a"] },
  ])("should create no file for %j", (entries) => {
    const config = JSON.stringify({ min_coverage: 80, ...entries });
    trackFiles({ "a/a.ts": 95 }, { "tstools.json": config });
    runCovratchet();
    expect(savedMinimum("a")).toBeUndefined();
  });

  it("should raise the file of a folder in coverage_below_min", () => {
    const config = { min_coverage: 80, coverage_below_min: ["a"] };
    const text = JSON.stringify(config);
    const files = { "tstools.json": text, "a/.covgate": "50\n" };
    trackFiles({ "a/a.ts": 60 }, files);
    runCovratchet();
    expect(savedMinimum("a")).toBe("60\n");
  });

  it("should create no file when the report misses a source file", () => {
    trackFiles({ "a/a.ts": 95 }, { "a/missing.ts": "" });
    runCovratchet();
    expect(savedMinimum("a")).toBeUndefined();
  });

  it("should write a minimum that covgate accepts", () => {
    const report = "SF:a/a.ts\nLF:3000\nLH:2999\nend_of_record\n";
    trackFiles({ "a/a.ts": 0 });
    writeFiles({ "coverage/lcov.info": report });
    runCovratchet();
    expect(savedMinimum("a")).toBe("99.96\n");
    expect(() => {
      runCovgate();
    }).not.toThrow();
  });
});
