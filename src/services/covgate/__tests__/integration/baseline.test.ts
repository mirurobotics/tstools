import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { judgeAgainstBase } from "../../baseline.js";
import { parseConfig } from "../../config.js";
import { CovgateError } from "../../errors.js";

const START_DIR = process.cwd();
const AUTHOR = ["-c", "user.name=test", "-c", "user.email=test@example.com"];

function commitBase(files: Record<string, string>): void {
  execFileSync("git", ["init", "--quiet"]);
  writeFiles(files);
  execFileSync("git", ["add", "--all"]);
  const commit = ["commit", "--quiet", "--allow-empty", "--message=base"];
  execFileSync("git", [...AUTHOR, ...commit]);
}

function loweredFolders(
  scores: Record<string, number>,
  minimum = 80,
): string[] {
  writeFiles(covgateFiles(scores));
  const config = parseConfig(configText(Object.keys(scores), minimum));
  return judgeAgainstBase(config, "HEAD").map(({ name }) => name);
}

function covgateFiles(scores: Record<string, number>): Record<string, string> {
  const files: Record<string, string> = {};
  for (const [name, score] of Object.entries(scores)) {
    files[`${name}/.covgate`] = `${score}\n`;
  }
  return files;
}

function configText(listed: string[], minimum = 80): string {
  return JSON.stringify({ min_coverage: minimum, coverage_below_min: listed });
}

function writeFiles(files: Record<string, string>): void {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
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
    commitBase({
      "tstools.json": configText(["src"]),
      ...covgateFiles({ src: 50 }),
    });
    expect(loweredFolders(listed)).toEqual(expected);
  });

  it("should allow folders that only miss a raised minimum", () => {
    commitBase({
      "tstools.json": configText([]),
      ...covgateFiles({ above: 95 }),
    });
    const scores = { above: 80, met: 80, missed: 79.9 };
    expect(loweredFolders(scores, 90)).toEqual(["missed"]);
  });

  it("should allow any score for a folder the base exempted", () => {
    const exempt = { src: "generated code" };
    const config = { min_coverage: 80, coverage_exempt: exempt };
    commitBase({ "tstools.json": JSON.stringify(config) });
    expect(loweredFolders({ src: 1 })).toEqual([]);
  });

  it("should allow any score when the base has no config", () => {
    commitBase({});
    expect(loweredFolders({ src: 1 })).toEqual([]);
  });

  it("should fail for an unknown ref", () => {
    commitBase({});
    const config = parseConfig(configText([]));
    expect(() => judgeAgainstBase(config, "missing")).toThrow(CovgateError);
  });
});
