import { beforeEach, describe, expect, it, vi } from "vitest";

import { LintError, runLint } from "../services/lint/lint.js";
import { runLintCommand } from "./lint.js";

vi.mock("../services/lint/lint.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/lint/lint.js")>()),
  runLint: vi.fn(),
}));

function lintCalls(): unknown[][] {
  return vi.mocked(runLint).mock.calls;
}

describe("runLintCommand", () => {
  beforeEach(() => {
    vi.mocked(runLint).mockReset();
    vi.spyOn(process.stderr, "write").mockReturnValue(true);
  });

  it("should lint the working directory in fix mode by default", () => {
    expect(runLintCommand([])).toBe(0);
    expect(lintCalls()).toEqual([[{ paths: ["."], fix: true }]]);
  });

  it("should run in check-only mode with --no-fix", () => {
    expect(runLintCommand(["--no-fix"])).toBe(0);
    expect(lintCalls()).toEqual([[{ paths: ["."], fix: false }]]);
  });

  it.each([
    ["src", ["src"]],
    ["src,tests", ["src", "tests"]],
    [" src , ,tests, ", ["src", "tests"]],
  ])("should parse --paths %j", (raw, expected) => {
    expect(runLintCommand(["--paths", raw])).toBe(0);
    expect(lintCalls()).toEqual([[{ paths: expected, fix: true }]]);
  });

  it.each([
    [["--paths", ""]],
    [["--paths", " , "]],
    [["--unknown"]],
    [["extra"]],
  ])("should return 2 without linting for %j", (argv) => {
    expect(runLintCommand(argv)).toBe(2);
    expect(runLint).not.toHaveBeenCalled();
  });

  it("should return 1 when a lint step fails", () => {
    vi.mocked(runLint).mockImplementation(() => {
      throw new LintError("lint failed: tsc");
    });
    expect(runLintCommand([])).toBe(1);
    expect(process.stderr.write).toHaveBeenCalledOnce();
  });

  it("should rethrow unexpected errors", () => {
    vi.mocked(runLint).mockImplementation(() => {
      throw new RangeError("boom");
    });
    expect(() => runLintCommand([])).toThrow(RangeError);
  });
});
