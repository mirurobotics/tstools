import { beforeEach, describe, expect, it, vi } from "vitest";

import { runEslint, runPrettier, runTsc } from "./external.js";
import { LintError, type LintOptions, runLint } from "./lint.js";

vi.mock("./external.js", () => ({
  runEslint: vi.fn(() => true),
  runPrettier: vi.fn(() => true),
  runTsc: vi.fn(() => true),
}));

const OPTS: LintOptions = { paths: ["src", "tests"], fix: false };

describe("runLint", () => {
  beforeEach(() => {
    vi.mocked(runEslint).mockReset().mockReturnValue(true);
    vi.mocked(runPrettier).mockReset().mockReturnValue(true);
    vi.mocked(runTsc).mockReset().mockReturnValue(true);
    vi.spyOn(process.stdout, "write").mockReturnValue(true);
  });

  it("should run every step in order and report success", () => {
    runLint(OPTS);
    expect(vi.mocked(runEslint).mock.calls).toEqual([[OPTS]]);
    expect(vi.mocked(runPrettier).mock.calls).toEqual([[OPTS]]);
    expect(vi.mocked(runTsc).mock.calls).toEqual([[]]);
    expect(vi.mocked(process.stdout.write).mock.calls).toEqual([
      ["Running eslint...\n"],
      ["Running prettier...\n"],
      ["Running tsc...\n"],
      ["Lint complete\n"],
    ]);
  });

  it("should run the remaining steps after one fails and then throw", () => {
    vi.mocked(runEslint).mockReturnValue(false);
    vi.mocked(runTsc).mockReturnValue(false);
    expect(() => runLint(OPTS)).toThrow(LintError);
    expect(runPrettier).toHaveBeenCalledOnce();
    expect(runTsc).toHaveBeenCalledOnce();
  });
});
