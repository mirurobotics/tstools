import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { join } from "node:path";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { runEslint, runPrettier, runTsc } from "./external.js";

vi.mock("node:child_process", () => ({ spawnSync: vi.fn() }));

const PATHS = ["src", "tests"];

function exitWith(status: number, error?: Error): SpawnSyncReturns<Buffer> {
  const empty = Buffer.alloc(0);
  return {
    pid: 1,
    output: [],
    stdout: empty,
    stderr: empty,
    status,
    signal: null,
    error,
  };
}

function lastArgs(): string[] {
  const call = vi.mocked(spawnSync).mock.lastCall;
  return call?.[1] ? [...call[1]] : [];
}

describe("runEslint", () => {
  beforeEach(() => {
    vi.mocked(spawnSync).mockReset().mockReturnValue(exitWith(0));
  });

  it("should run eslint with the shared config in fix mode", () => {
    expect(runEslint({ paths: PATHS, fix: true })).toBe(true);
    expect(vi.mocked(spawnSync).mock.lastCall?.[0]).toBe(process.execPath);
    expect(lastArgs()).toEqual([
      expect.stringMatching(/eslint[\\/]bin[\\/]eslint\.js$/),
      "--config",
      expect.stringMatching(/eslint\.config\.js$/),
      "--max-warnings=0",
      "--fix",
      ...PATHS,
    ]);
  });

  it("should only check without fix", () => {
    runEslint({ paths: PATHS, fix: false });
    expect(lastArgs()).not.toContain("--fix");
  });
});

describe("runPrettier", () => {
  beforeEach(() => {
    vi.mocked(spawnSync).mockReset().mockReturnValue(exitWith(0));
  });

  it.each([
    [true, "--write"],
    [false, "--check"],
  ])("should run prettier with fix=%s as %s", (fix, mode) => {
    expect(runPrettier({ paths: ["vitest.config.ts"], fix })).toBe(true);
    expect(lastArgs()).toEqual([
      expect.stringMatching(/prettier[\\/]bin[\\/]prettier\.cjs$/),
      mode,
      "--no-config",
      "vitest.config.ts",
    ]);
  });

  it("should format only code files in directories", () => {
    runPrettier({ paths: ["src", "vitest.config.ts", "missing"], fix: true });
    expect(lastArgs().slice(3)).toEqual([
      "src/**/*.{cjs,cts,js,jsx,mjs,mts,ts,tsx}",
      "vitest.config.ts",
      "missing",
    ]);
  });
});

describe("runTsc", () => {
  beforeEach(() => {
    vi.mocked(spawnSync).mockReset().mockReturnValue(exitWith(0));
  });

  it("should type-check with the working directory's tsc", () => {
    expect(runTsc()).toBe(true);
    expect(vi.mocked(spawnSync).mock.lastCall?.slice(0, 2)).toEqual([
      join(process.cwd(), "node_modules", ".bin", "tsc"),
      ["--noEmit"],
    ]);
  });

  it("should return false when the tool exits non-zero", () => {
    vi.mocked(spawnSync).mockReturnValue(exitWith(1));
    expect(runTsc()).toBe(false);
  });

  it("should throw when the tool cannot start", () => {
    const error = new RangeError("spawn failed");
    vi.mocked(spawnSync).mockReturnValue(exitWith(0, error));
    expect(() => runTsc()).toThrow(RangeError);
  });
});
