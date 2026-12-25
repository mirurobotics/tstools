import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { readBaseFloors } from "../../baseline.js";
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

function baseFloors(...names: string[]): Record<string, number> {
  return Object.fromEntries(readBaseFloors(new Set(names), "HEAD"));
}

function configText(listed: string[]): string {
  return JSON.stringify({ min_coverage: 80, coverage_below_min: listed });
}

function writeFiles(files: Record<string, string>): void {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
}

describe("readBaseFloors", () => {
  let repo: string;

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), "covgate-base-"));
    process.chdir(repo);
  });

  afterEach(() => {
    process.chdir(START_DIR);
    rmSync(repo, { recursive: true, force: true });
  });

  it("should use the lower of the .covgate and the minimum", () => {
    commitBase({
      "tstools.json": configText(["below"]),
      "below/.covgate": "50\n",
      "above/.covgate": "95\n",
    });
    const floors = { below: 50, above: 80, added: 80 };
    expect(baseFloors("below", "above", "added")).toEqual(floors);
  });

  it("should allow any score for a folder the base exempted", () => {
    const exempt = { src: "generated code" };
    const config = { min_coverage: 90, coverage_exempt: exempt };
    commitBase({ "tstools.json": JSON.stringify(config) });
    expect(baseFloors("src", "added")).toEqual({ src: 0, added: 90 });
  });

  it("should have no floors when the base has no config", () => {
    commitBase({});
    expect(baseFloors("src")).toEqual({});
  });

  it("should read a package in a subfolder of the repository", () => {
    commitBase({
      "tstools.json": configText([]),
      "web/tstools.json": configText(["src"]),
      "web/src/.covgate": "50\n",
    });
    process.chdir("web");
    expect(baseFloors("src")).toEqual({ src: 50 });
  });

  it("should name the base commit when its config is invalid", () => {
    commitBase({ "tstools.json": "{}" });
    expect(() => baseFloors("src")).toThrow("base commit HEAD");
  });

  it("should fail for an unknown ref", () => {
    commitBase({});
    expect(() => readBaseFloors(new Set(), "missing")).toThrow(CovgateError);
  });
});
