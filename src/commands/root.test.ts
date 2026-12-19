import { beforeEach, describe, expect, it, vi } from "vitest";

import { runLintCommand } from "./lint.js";
import { run } from "./root.js";

vi.mock("./lint.js", () => ({ runLintCommand: vi.fn(() => 0) }));

describe("run", () => {
  beforeEach(() => {
    vi.mocked(runLintCommand).mockClear();
    vi.spyOn(process.stderr, "write").mockReturnValue(true);
  });

  it("should pass the remaining arguments to the lint command", () => {
    expect(run(["lint", "--no-fix"])).toBe(0);
    expect(vi.mocked(runLintCommand).mock.calls).toEqual([[["--no-fix"]]]);
  });

  it.each([[[]], [["format"]]])("should print usage for %j", (argv) => {
    expect(run(argv)).toBe(2);
    expect(process.stderr.write).toHaveBeenCalledOnce();
    expect(runLintCommand).not.toHaveBeenCalled();
  });
});
