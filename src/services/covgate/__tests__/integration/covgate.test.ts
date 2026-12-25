import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runCovgate } from "../../covgate.js";
import { CovgateError } from "../../errors.js";
import { commitTracked, CONFIG, trackFiles, writeFiles } from "./repository.js";

const START_DIR = process.cwd();

function printedFolders(): string[] {
  const { calls } = vi.mocked(process.stdout.write).mock;
  const output = calls.map(([text]) => String(text)).join("");
  return output.match(/^(✅|❌) [^:]+/gm) ?? [];
}

describe("runCovgate", () => {
  let repo: string;

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), "covgate-"));
    process.chdir(repo);
    vi.spyOn(process.stdout, "write").mockReturnValue(true);
  });

  afterEach(() => {
    process.chdir(START_DIR);
    rmSync(repo, { recursive: true, force: true });
  });

  it("should pass when every folder meets its minimum", () => {
    trackFiles({ "main.ts": 80, "src/a.ts": 100 });
    runCovgate();
    expect(printedFolders()).toEqual(["✅ .", "✅ src"]);
  });

  it("should print every folder before failing", () => {
    trackFiles({ "a/a.ts": 79, "b/b.ts": 80, "c/c.ts": 0 });
    expect(runCovgate).toThrow(CovgateError);
    expect(printedFolders()).toEqual(["❌ a", "✅ b", "❌ c"]);
  });

  it.each([
    { coverage_exempt: { gone: "generated code" } },
    { coverage_below_min: ["gone"] },
  ])("should fail for %j without source files", (entries) => {
    const config = JSON.stringify({ min_coverage: 80, ...entries });
    trackFiles({ "a/a.ts": 80 }, { "tstools.json": config });
    expect(runCovgate).toThrow(CovgateError);
    expect(printedFolders()).toEqual(["✅ a", "❌ gone"]);
  });

  it("should fail for a .covgate without source files", () => {
    trackFiles({ "a/b/b.ts": 80 }, { "a/.covgate": "95\n" });
    expect(runCovgate).toThrow(CovgateError);
    expect(printedFolders()).toEqual(["✅ a/b", "❌ a"]);
  });

  it("should apply a folder's .covgate", () => {
    trackFiles({ "a/a.ts": 90, "b/b.ts": 90 }, { "a/.covgate": "95\n" });
    expect(runCovgate).toThrow(CovgateError);
    expect(printedFolders()).toEqual(["❌ a", "✅ b"]);
  });

  it("should ignore a .covgate that git doesn't track", () => {
    trackFiles({ "a/a.ts": 90 });
    writeFiles({ "a/.covgate": "95\n" });
    runCovgate();
    expect(printedFolders()).toEqual(["✅ a"]);
  });

  it.each(["tstools.json", "coverage/lcov.info"])("should need %s", (path) => {
    trackFiles({ "a/a.ts": 80 });
    rmSync(path);
    expect(runCovgate).toThrow(CovgateError);
    expect(process.stdout.write).not.toHaveBeenCalled();
  });

  it("should fail for a .covgate lowered since the base commit", () => {
    const config = { min_coverage: 80, coverage_below_min: ["a"] };
    const files = { "tstools.json": JSON.stringify(config) };
    trackFiles({ "a/a.ts": 50 }, { ...files, "a/.covgate": "50\n" });
    commitTracked();
    runCovgate("HEAD");
    writeFiles({ "a/.covgate": "49.9\n" });
    expect(() => {
      runCovgate("HEAD");
    }).toThrow(CovgateError);
    expect(printedFolders()).toEqual(["✅ a", "❌ a"]);
  });

  it("should skip the comparison for an empty base", () => {
    trackFiles({ "a/a.ts": 80 });
    runCovgate("");
    expect(printedFolders()).toEqual(["✅ a"]);
  });

  it("should fail for a base commit that doesn't exist", () => {
    trackFiles({ "a/a.ts": 80 });
    expect(() => runCovgate("missing")).toThrow(CovgateError);
  });

  it("should fail outside a git repository", () => {
    writeFiles({ "tstools.json": CONFIG, "coverage/lcov.info": "" });
    expect(runCovgate).toThrow(CovgateError);
  });
});
