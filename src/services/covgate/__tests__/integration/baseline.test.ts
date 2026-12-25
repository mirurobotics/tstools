import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { judgeAgainstBase } from "../../baseline.js";
import { parseConfig } from "../../config.js";
import { CovgateError } from "../../errors.js";

const START_DIR = process.cwd();
const AUTHOR = ["-c", "user.name=test", "-c", "user.email=test@example.com"];

function commitBase(files: Record<string, string>): void {
  execFileSync("git", ["init", "--quiet"]);
  for (const [path, text] of Object.entries(files)) {
    writeFileSync(path, text);
  }
  execFileSync("git", ["add", "--all"]);
  const commit = ["commit", "--quiet", "--allow-empty", "--message=base"];
  execFileSync("git", [...AUTHOR, ...commit]);
}

function loweredFolders(listed: Record<string, number>, minimum = 80) {
  const text = configText(listed, minimum);
  return judgeAgainstBase(parseConfig(text), "HEAD").map(({ name }) => name);
}

function configText(listed: Record<string, number>, minimum = 80): string {
  return JSON.stringify({
    min_coverage: minimum,
    coverage_exempt: { generated: "generated code" },
    coverage_below_min: listed,
  });
}

describe("judgeAgainstBase", () => {
  let repo: string;

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), "covgate-base-"));
    process.chdir(repo);
  });

  afterEach(() => {
    process.chdir(START_DIR);
    rmSync(repo, { recursive: true, force: true });
  });

  it.each([
    ["an unchanged score", { src: 50 }, []],
    ["a raised score", { src: 60 }, []],
    ["a lowered score", { src: 49.9 }, ["src"]],
    ["a new folder", { src: 50, added: 79 }, ["added"]],
  ])("should judge %s", (_, listed, expected) => {
    commitBase({ "tstools.json": configText({ src: 50 }) });
    expect(loweredFolders(listed)).toEqual(expected);
  });

  it("should allow folders that only miss a raised minimum", () => {
    commitBase({ "tstools.json": configText({}) });
    expect(loweredFolders({ met: 80, missed: 79.9 }, 90)).toEqual(["missed"]);
  });

  it("should allow any score for a folder the base exempted", () => {
    commitBase({ "tstools.json": configText({}) });
    const config = parseConfig(
      JSON.stringify({ min_coverage: 80, coverage_below_min: { generated: 1 } }),
    );
    expect(judgeAgainstBase(config, "HEAD")).toEqual([]);
  });

  it("should allow any score when the base has no config", () => {
    commitBase({});
    expect(loweredFolders({ src: 1 })).toEqual([]);
  });

  it("should fail for an unknown ref", () => {
    commitBase({});
    const config = parseConfig(configText({}));
    expect(() => judgeAgainstBase(config, "missing")).toThrow(CovgateError);
  });
});
