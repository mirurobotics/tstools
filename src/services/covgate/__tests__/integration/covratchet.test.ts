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

function printedLines(): unknown[] {
  return vi.mocked(process.stdout.write).mock.calls.map(([text]) => text);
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

  it("should say when a folder can leave coverage_below_min", () => {
    const config = { min_coverage: 80, coverage_below_min: ["a"] };
    const text = JSON.stringify(config);
    const files = { "tstools.json": text, "a/.covgate": "50\n" };
    trackFiles({ "a/a.ts": 85 }, files);
    runCovratchet();
    expect(printedLines()).toContain(
      "⬆️ a: 85%; remove it from coverage_below_min\n",
    );
  });

  it("should not lower a file that git does not track yet", () => {
    trackFiles({ "a/a.ts": 90 });
    writeFiles({ "a/.covgate": "95\n" });
    runCovratchet();
    expect(savedMinimum("a")).toBe("95\n");
  });

  it("should print what it did with each folder", () => {
    const percents = { "a/a.ts": 95, "b/b.ts": 95, "c/c.ts": 80 };
    trackFiles(percents, { "b/.covgate": "90\n" });
    runCovratchet();
    expect(printedLines()).toEqual([
      "Updating .covgate files (ratchet up only)...\n",
      "🆕 a: 95%\n",
      "⬆️ b: 95%\n",
      "─ c: 80% (requires 80%)\n",
      "Done. Updated: 2, Unchanged: 1\n",
    ]);
  });

  it("should create no file when the report misses a source file", () => {
    trackFiles({ "a/a.ts": 95 }, { "a/missing.ts": "" });
    runCovratchet();
    expect(savedMinimum("a")).toBeUndefined();
  });

  it("should write a minimum that covgate accepts", () => {
    const report = "SF:a/a.ts\nLF:3000\nLH:2999\nend_of_record\n";
    const files = { "coverage/lcov.info": report, "a/.covgate": "80\n" };
    trackFiles({ "a/a.ts": 0 }, files);
    runCovratchet();
    expect(savedMinimum("a")).toBe("99.96\n");
    expect(() => {
      runCovgate();
    }).not.toThrow();
  });
});
